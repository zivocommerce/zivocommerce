-- Shipment changes are silent. Only an explicit request creates a package notification.
ALTER TABLE public.commerce_shipments ADD COLUMN last_notified_at timestamptz;
ALTER TABLE public.customer_notifications ADD COLUMN shipment_id uuid;
ALTER TABLE public.customer_notifications DROP CONSTRAINT customer_notifications_order_id_event_key;
CREATE UNIQUE INDEX customer_notifications_order_event_once
  ON public.customer_notifications(order_id, event) WHERE shipment_id IS NULL;
CREATE INDEX customer_notifications_shipment_idx
  ON public.customer_notifications(shipment_id) WHERE shipment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION commerce_private.notify_customer_order_change() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.owner_id is null and nullif(btrim(new.guest_email),'') is null then return new; end if;
  if new.status is distinct from old.status and new.status in ('PAID', 'CANCELLED', 'EXPIRED') then
    insert into public.customer_notifications (owner_id, order_id, event)
    values (new.owner_id, new.id, new.status) on conflict (order_id, event) where shipment_id is null do nothing;
  end if;
  if new.fulfillment_status is distinct from old.fulfillment_status
    and new.fulfillment_status in ('READY_FOR_PICKUP', 'FULFILLED') then
    insert into public.customer_notifications (owner_id, order_id, event)
    values (new.owner_id, new.id, new.fulfillment_status) on conflict (order_id, event) where shipment_id is null do nothing;
  end if;
  return new;
end;
$$;

-- Serialize with creation/deletion. The timestamp seen by the operator is
-- a compare-and-swap token: retries and concurrent clicks cannot resend.
CREATE FUNCTION public.notify_commerce_shipment(
  target_id uuid, target_shipment uuid, expected_notified_at timestamptz
) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  customer_order public.commerce_orders;
  requested_at timestamptz;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;
  select * into customer_order from public.commerce_orders where id = target_id for update;
  if not found or customer_order.archived_at is not null
    or customer_order.status not in ('PAID', 'PENDING_PAYMENT')
    or customer_order.delivery_method <> 'SHIPPING' then
    raise exception 'Shipment notification unavailable' using errcode = 'PT409';
  end if;

  update public.commerce_shipments
    set last_notified_at = clock_timestamp()
    where id = target_shipment and order_id = target_id
      and last_notified_at is not distinct from expected_notified_at
    returning last_notified_at into requested_at;
  if not found then return false; end if;

  insert into public.customer_notifications(owner_id, order_id, shipment_id, event, created_at)
  values (customer_order.owner_id, target_id, target_shipment,
    case when exists (
      select 1 from public.commerce_order_items i where i.order_id = target_id
        and i.fulfillment_type = 'PHYSICAL' and i.shipped_quantity < i.quantity
    ) then 'PARTIALLY_SHIPPED' else 'SHIPPED' end, requested_at);
  return true;
end;
$$;
REVOKE ALL ON FUNCTION public.notify_commerce_shipment(uuid, uuid, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notify_commerce_shipment(uuid, uuid, timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION commerce_private.claim_order_email(paid_order uuid) RETURNS jsonb
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with next_job as (
    select j.notification_id from public.order_email_jobs j
    where j.state = 'QUEUED' and commerce_private.order_mail_enabled(j.email_status)
      and (paid_order is null or (
        j.email_status = 'PROCESSING' and exists (
          select 1 from public.customer_notifications n
          where n.id = j.notification_id and n.order_id = paid_order and n.event = 'PAID'
        )
      ))
    order by j.created_at, j.notification_id limit 1 for update skip locked
  ), claimed as (
    update public.order_email_jobs j set state = 'CLAIMED'
    from next_job q where j.notification_id = q.notification_id
    returning j.notification_id, j.email_status
  )
  select jsonb_build_object(
    'id', c.notification_id, 'status', c.email_status, 'orderId', o.id,
    'orderNumber', o.order_number, 'currency', o.currency,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', i.product_name, 'quantity', coalesce(si.quantity, i.quantity),
        'unitPrice', i.unit_price, 'subtotal', coalesce(si.quantity * i.unit_price, i.subtotal)
      ) order by i.product_slug, i.variant_id)
      from public.commerce_order_items i
      left join public.commerce_shipment_items si on si.shipment_id = n.shipment_id
        and si.order_id = i.order_id and si.variant_id = i.variant_id
      where i.order_id = o.id and (n.shipment_id is null or si.variant_id is not null)
    ), '[]'::jsonb),
    'email', case when n.owner_id is null then o.guest_email else u.email end, 'language', p.preferred_language,
    'trackingNumber', coalesce(s.tracking_number, o.tracking_number), 'carrier', coalesce(s.carrier, o.carrier)
  )
  from claimed c join public.customer_notifications n on n.id = c.notification_id
  join public.commerce_orders o on o.id = n.order_id
  left join public.commerce_shipments s on s.id = n.shipment_id and s.order_id = o.id
  left join auth."user" u on u.id = n.owner_id
  left join public.customer_preferences p on p.owner_id = n.owner_id;
$$;

CREATE OR REPLACE FUNCTION public.read_guest_order(target_id uuid, access_token text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  target public.commerce_orders;
begin
  if access_token is null or char_length(access_token) < 16 then return null; end if;
  select * into target from public.commerce_orders
  where id = target_id and guest_access_token = access_token;
  if not found then return null; end if;
  return jsonb_build_object(
    'id', target.id, 'orderNumber', target.order_number,
    'status', target.status, 'currency', target.currency, 'total', target.total,
    'guestEmail', target.guest_email, 'deliveryMethod', target.delivery_method,
    'fulfillmentStatus', target.fulfillment_status, 'createdAt', target.created_at,
    'paymentMethod', target.payment_method,
    'shippingFee', target.shipping_fee,
    'thresholdDiscount', target.threshold_discount,
    'couponDiscount', target.coupon_discount,
    'shippingAddress', target.shipping_address,
    'pickupPoint', target.pickup_point_snapshot,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', i.product_name,
        'sku', i.sku,
        'quantity', i.quantity,
        'unitPrice', i.unit_price,
        'subtotal', i.subtotal
      ) order by i.product_slug, i.variant_id)
      from public.commerce_order_items i where i.order_id = target.id
    ), '[]'::jsonb),
    'shipments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'carrier', s.carrier,
        'trackingNumber', s.tracking_number
      ) order by s.shipped_at, s.id)
      from public.commerce_shipments s where s.order_id = target.id
    ), '[]'::jsonb)
  );
end;
$$;

CREATE OR REPLACE FUNCTION public.create_commerce_shipment(target_id uuid, carrier_name text, tracking text, selected jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  current_order public.commerce_orders;
  shipment uuid;
  clean_carrier text := nullif(btrim(carrier_name), '');
  clean_tracking text := nullif(btrim(tracking), '');
  previous_selection jsonb;
  line record;
  next_fulfillment text;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;
  if clean_carrier is null or clean_tracking is null
    or char_length(clean_carrier) > 100 or char_length(clean_tracking) > 120
    or jsonb_typeof(selected) is distinct from 'object' or selected = '{}'::jsonb then
    raise exception 'Carrier, tracking number and selected items required' using errcode = '22023';
  end if;

  select * into current_order from public.commerce_orders where id = target_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.delivery_method <> 'SHIPPING'
    or current_order.status not in ('PENDING_PAYMENT', 'PAID') then
    raise exception 'Order must require shipping' using errcode = 'PT409';
  end if;

  select s.id into shipment from public.commerce_shipments s
  where s.order_id = target_id and s.carrier = clean_carrier and s.tracking_number = clean_tracking;
  if found then
    select jsonb_object_agg(i.variant_id::text, i.quantity) into previous_selection
    from public.commerce_shipment_items i where i.shipment_id = shipment;
    if previous_selection is distinct from selected then
      raise exception 'Tracking number is already assigned to different items' using errcode = 'PT409';
    end if;
  else
    if current_order.archived_at is not null
      or not exists (
        select 1 from public.commerce_order_items i
        where i.order_id = target_id
          and i.fulfillment_type = 'PHYSICAL'
          and i.shipped_quantity < i.quantity
      ) then
      raise exception 'Order has no remaining items to ship' using errcode = 'PT409';
    end if;

    insert into public.commerce_shipments (order_id, carrier, tracking_number)
    values (target_id, clean_carrier, clean_tracking) returning id into shipment;

    for line in select key, value from jsonb_each(selected)
    loop
      if jsonb_typeof(line.value) <> 'number' or line.value::text !~ '^[1-9][0-9]{0,2}$' then
        raise exception 'Shipment quantity must be between 1 and 999' using errcode = '22023';
      end if;

      update public.commerce_order_items
      set shipped_quantity = shipped_quantity + (line.value::text)::integer
      where order_id = target_id and variant_id = line.key::uuid and fulfillment_type = 'PHYSICAL'
        and quantity - shipped_quantity >= (line.value::text)::integer;
      if not found then
        raise exception 'Shipment quantity exceeds the remaining quantity' using errcode = 'PT409';
      end if;

      insert into public.commerce_shipment_items (shipment_id, order_id, variant_id, quantity)
      values (shipment, target_id, line.key::uuid, (line.value::text)::integer);
    end loop;
  end if;

  next_fulfillment := case
    when current_order.fulfillment_status = 'FULFILLED' then 'FULFILLED'
    when exists (
      select 1 from public.commerce_order_items i
      where i.order_id = target_id
        and i.fulfillment_type = 'PHYSICAL'
        and i.shipped_quantity < i.quantity
    ) then 'PARTIALLY_SHIPPED'
    else 'SHIPPED'
  end;

  update public.commerce_orders set
    shipped_at = coalesce(shipped_at, statement_timestamp()),
    carrier = coalesce(carrier, clean_carrier),
    tracking_number = coalesce(tracking_number, clean_tracking),
    fulfillment_status = next_fulfillment
  where id = target_id;
  return shipment;
end;
$_$;

CREATE OR REPLACE FUNCTION public.delete_commerce_shipment(target_id uuid, target_shipment uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_order public.commerce_orders;
  line record;
  latest_carrier text;
  latest_tracking text;
  latest_shipped_at timestamptz;
  next_fulfillment text;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;

  select * into current_order
  from public.commerce_orders where id = target_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.delivery_method <> 'SHIPPING' then
    raise exception 'Order must require shipping' using errcode = 'PT409';
  end if;
  if current_order.archived_at is not null then
    raise exception 'Archived orders cannot delete shipments' using errcode = 'PT409';
  end if;
  if exists (
    select 1 from public.commerce_returns r where r.order_id = target_id
  ) then
    raise exception 'SHIPMENT_HAS_RETURN' using errcode = 'PT409';
  end if;
  if not exists (
    select 1 from public.commerce_shipments s
    where s.id = target_shipment and s.order_id = target_id
  ) then
    raise exception 'Shipment not found' using errcode = 'P0002';
  end if;

  for line in
    select i.variant_id, i.quantity
    from public.commerce_shipment_items i
    where i.shipment_id = target_shipment and i.order_id = target_id
    order by i.variant_id
  loop
    update public.commerce_order_items
    set shipped_quantity = shipped_quantity - line.quantity
    where order_id = target_id
      and variant_id = line.variant_id
      and fulfillment_type = 'PHYSICAL'
      and shipped_quantity >= line.quantity;
    if not found then
      raise exception 'Shipment quantity cannot be restored' using errcode = 'PT409';
    end if;
  end loop;

  -- Keep notification history but cancel mail that has not been claimed yet.
  update public.order_email_jobs j set state = 'SKIPPED'
  from public.customer_notifications n
  where n.id = j.notification_id and n.shipment_id = target_shipment and j.state = 'QUEUED';

  delete from public.commerce_shipment_items
  where shipment_id = target_shipment and order_id = target_id;
  delete from public.commerce_shipments
  where id = target_shipment and order_id = target_id;

  select s.carrier, s.tracking_number, s.shipped_at
  into latest_carrier, latest_tracking, latest_shipped_at
  from public.commerce_shipments s
  where s.order_id = target_id
  order by s.shipped_at desc, s.id desc
  limit 1;

  next_fulfillment := case
    when not exists (
      select 1 from public.commerce_order_items i
      where i.order_id = target_id
        and i.fulfillment_type = 'PHYSICAL'
        and i.shipped_quantity > 0
    ) then 'UNFULFILLED'
    when exists (
      select 1 from public.commerce_order_items i
      where i.order_id = target_id
        and i.fulfillment_type = 'PHYSICAL'
        and i.shipped_quantity < i.quantity
    ) then 'PARTIALLY_SHIPPED'
    else 'SHIPPED'
  end;

  update public.commerce_orders set
    carrier = latest_carrier,
    tracking_number = latest_tracking,
    shipped_at = latest_shipped_at,
    fulfillment_status = next_fulfillment,
    fulfilled_at = case
      when next_fulfillment = 'FULFILLED' then fulfilled_at
      else null
    end
  where id = target_id;

  return next_fulfillment;
end;
$$;

CREATE OR REPLACE FUNCTION public.fulfill_commerce_order(target_id uuid, action text, carrier_name text DEFAULT NULL::text, tracking text DEFAULT NULL::text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_order public.commerce_orders;
  clean_carrier text := nullif(btrim(carrier_name), '');
  clean_tracking text := nullif(btrim(tracking), '');
  selection jsonb;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;

  select * into current_order from public.commerce_orders where id = target_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.status <> 'PAID' or current_order.archived_at is not null then
    raise exception 'Order must be paid and active' using errcode = 'PT409';
  end if;

  if action = 'SHIP' and current_order.delivery_method = 'SHIPPING' then
    if clean_carrier is null or clean_tracking is null
      or char_length(clean_carrier) > 100 or char_length(clean_tracking) > 120 then
      raise exception 'Carrier and tracking number are required' using errcode = '22023';
    end if;
    if current_order.carrier = clean_carrier and current_order.tracking_number = clean_tracking
      and not exists (
        select 1 from public.commerce_order_items i
        where i.order_id = target_id
          and i.fulfillment_type = 'PHYSICAL'
          and i.shipped_quantity < i.quantity
      ) then
      return current_order.fulfillment_status;
    end if;
    if exists (
      select 1 from public.commerce_order_items i
      where i.order_id = target_id
        and i.fulfillment_type = 'PHYSICAL'
        and i.shipped_quantity < i.quantity
    ) then
      select jsonb_object_agg(i.variant_id::text, i.quantity - i.shipped_quantity) into selection
      from public.commerce_order_items i
      where i.order_id = target_id
        and i.fulfillment_type = 'PHYSICAL'
        and i.shipped_quantity < i.quantity;
      perform public.create_commerce_shipment(target_id, clean_carrier, clean_tracking, selection);
      select fulfillment_status into current_order.fulfillment_status
      from public.commerce_orders where id = target_id;
      return current_order.fulfillment_status;
    end if;
  elsif action = 'READY_FOR_PICKUP' and current_order.delivery_method = 'PICKUP' then
    if current_order.fulfillment_status in ('READY_FOR_PICKUP', 'FULFILLED') then
      return current_order.fulfillment_status;
    end if;
    if current_order.fulfillment_status = 'UNFULFILLED' then
      update public.commerce_orders set fulfillment_status = 'READY_FOR_PICKUP',
        pickup_ready_at = statement_timestamp()
      where id = target_id;
      return 'READY_FOR_PICKUP';
    end if;
  elsif action = 'COMPLETE' then
    if current_order.fulfillment_status = 'FULFILLED' then return 'FULFILLED'; end if;
    if (current_order.delivery_method = 'SHIPPING' and current_order.fulfillment_status = 'SHIPPED')
      or (current_order.delivery_method = 'PICKUP' and current_order.fulfillment_status = 'READY_FOR_PICKUP')
      or current_order.delivery_method = 'DIGITAL' then
      if current_order.delivery_method = 'PICKUP' then
        update public.commerce_order_items
        set shipped_quantity = quantity
        where order_id = target_id and fulfillment_type = 'PHYSICAL';
      end if;
      update public.commerce_orders set fulfillment_status = 'FULFILLED', fulfilled_at = statement_timestamp()
      where id = target_id;
      return 'FULFILLED';
    end if;
  end if;

  raise exception 'Fulfillment action is unavailable' using errcode = 'PT409';
end;
$$;

-- Keep the existing four-argument RPC silent for older callers.
CREATE FUNCTION public.create_commerce_shipment_with_notice(
  target_id uuid, carrier_name text, tracking text, selected jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
declare
  shipment uuid;
begin
  shipment := public.create_commerce_shipment(target_id, carrier_name, tracking, selected);
  perform public.notify_commerce_shipment(target_id, shipment, null);
  return shipment;
end;
$$;
REVOKE ALL ON FUNCTION public.create_commerce_shipment_with_notice(uuid, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_commerce_shipment_with_notice(uuid, text, text, jsonb) TO authenticated, service_role;

UPDATE public.commerce_orders o
SET fulfillment_status = CASE
  WHEN EXISTS (
    SELECT 1 FROM public.commerce_order_items i
    WHERE i.order_id = o.id
      AND i.fulfillment_type = 'PHYSICAL'
      AND i.shipped_quantity < i.quantity
  ) THEN 'PARTIALLY_SHIPPED'
  ELSE 'SHIPPED'
END
WHERE o.delivery_method = 'SHIPPING'
  AND o.status IN ('PAID', 'PENDING_PAYMENT')
  AND o.archived_at IS NULL
  AND o.fulfillment_status IN ('UNFULFILLED', 'PARTIALLY_SHIPPED')
  AND EXISTS (
    SELECT 1 FROM public.commerce_order_items i
    WHERE i.order_id = o.id
      AND i.fulfillment_type = 'PHYSICAL'
      AND i.shipped_quantity > 0
  )
  AND o.fulfillment_status IS DISTINCT FROM CASE
    WHEN EXISTS (
      SELECT 1 FROM public.commerce_order_items i
      WHERE i.order_id = o.id
        AND i.fulfillment_type = 'PHYSICAL'
        AND i.shipped_quantity < i.quantity
    ) THEN 'PARTIALLY_SHIPPED'
    ELSE 'SHIPPED'
  END;
