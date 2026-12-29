-- Cart, checkout, payment, fulfillment, and returns.

set check_function_bodies = false;

CREATE FUNCTION commerce_private.assign_commerce_order_number() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.order_number is null or btrim(new.order_number) = '' then
    new.order_number := commerce_private.next_commerce_order_number();
  end if;
  return new;
end;
$$;

CREATE FUNCTION commerce_private.audit_commerce_shipment_delete() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform commerce_private.write_admin_audit(
    'SHIPMENT_DELETE','SHIPMENT','Shipment',old.id::text,old.order_id,'Shipment deleted');
  return old;
end;
$$;

CREATE FUNCTION commerce_private.checkout_cart(request_id uuid, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb) RETURNS uuid
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select commerce_private.checkout_cart(request_id, selected, requested_address,
    selected_options, expected_shipping_fee, requested_pickup_id, requested_pickup_contact, null);
$$;

CREATE FUNCTION commerce_private.checkout_cart(request_id uuid, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb, requested_coupon text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  customer_id text := auth.uid();
  new_order_id uuid;
  line record;
  cart_variant_ids uuid[];
  direct_purchase boolean := coalesce(selected ? '__buy_now', false);
  direct_quantity integer;
  order_currency text;
  has_physical boolean := false;
  address jsonb;
  country text;
  settings public.shipping_settings;
  quote jsonb;
  quoted_fee numeric := 0;
  merchandise_subtotal numeric;
  threshold_amount numeric;
  threshold_snapshot jsonb;
  payable numeric;
  coupon public.catalog_coupons;
  coupon_base numeric;
  coupon_amount numeric := 0;
  coupon_at timestamptz;
  delivery text := 'DIGITAL';
  point public.pickup_points;
  point_snapshot jsonb;
  contact_snapshot jsonb;
begin
  if customer_id is null or customer_id = '' then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if request_id is null then
    raise exception 'Checkout request ID is required' using errcode = '22023';
  end if;

  if selected is not null and (jsonb_typeof(selected) <> 'object' or selected = '{}'::jsonb) then
    raise exception 'Invalid cart selection' using errcode = '22023';
  end if;

  -- Serialize checkout retries and different requests for the same cart.
  perform pg_advisory_xact_lock(hashtextextended('digital-checkout:' || customer_id, 0));

  select o.id into new_order_id from public.commerce_orders o
  where o.owner_id = customer_id and o.idempotency_key = request_id;
  if found then
    return new_order_id;
  end if;

  if direct_purchase then
    selected := selected - '__buy_now';
    if (select count(*) from jsonb_object_keys(selected)) <> 1
       or exists (select 1 from jsonb_each(selected)
                  where jsonb_typeof(value) <> 'number' or value::text !~ '^[1-9][0-9]{0,2}$') then
      raise exception 'Invalid direct purchase' using errcode = '22023';
    end if;
    select array[key::uuid], value::integer into cart_variant_ids, direct_quantity
    from jsonb_each_text(selected);
  else
    select array_agg(c.variant_id) into cart_variant_ids
    from (
      select variant_id from public.cart_items
      where owner_id = customer_id and (selected is null or selected ? variant_id::text)
      order by variant_id
      for update
    ) c;
    if cart_variant_ids is null then
      raise exception 'Cart is empty' using errcode = '22023';
    end if;

    if selected is not null and (
      cardinality(cart_variant_ids) <> (select count(*) from jsonb_object_keys(selected))
      or exists (
        select 1 from public.cart_items c
        where c.owner_id = customer_id and c.variant_id = any(cart_variant_ids)
          and to_jsonb(c.quantity) is distinct from selected -> c.variant_id::text
      )
    ) then
      raise exception 'Selected cart items changed' using errcode = '22023';
    end if;
  end if;

  -- Catalog writes lock the product before touching its variants.
  perform p.slug
  from public.catalog_products p
  where exists (
    select 1 from public.catalog_variants v
    where v.product_slug = p.slug and v.id = any(cart_variant_ids)
  )
  order by p.slug
  for share;

  for line in
    select c.quantity, v.id, v.sku, v.stock, v.is_active, v.sold_individually,
           v.attributes, commerce_private.catalog_item_unit_price(p.slug, v.price, v.id) as unit_price,
           p.slug, p.name, p.fulfillment_type, p.is_published, p.sale_start_at
    from (
      select variant_id, quantity from public.cart_items
      where not direct_purchase and owner_id = customer_id and variant_id = any(cart_variant_ids)
      union all
      select cart_variant_ids[1], direct_quantity where direct_purchase
    ) c
    join public.catalog_variants v on v.id = c.variant_id
    join public.catalog_products p on p.slug = v.product_slug
    order by v.id
    for no key update of v
  loop
    if not line.is_published or not line.is_active
      or line.fulfillment_type not in ('DIGITAL', 'PHYSICAL')
      or (line.fulfillment_type = 'PHYSICAL' and requested_address is null and requested_pickup_id is null)
      or line.sale_start_at > clock_timestamp()
      or line.stock < line.quantity
      or (line.sold_individually and line.quantity > 1) then
      raise exception 'Cart contains an unavailable item' using errcode = '22023';
    end if;

    has_physical := has_physical or line.fulfillment_type = 'PHYSICAL';
    if order_currency is null then
      -- The storefront has one currency. Existing orders retain their original currency.
      order_currency := upper(btrim(commerce_private.storefront_value('store.currency')));
      if order_currency is null or order_currency not in ('USD', 'EUR', 'HKD') then
        order_currency := 'USD';
      end if;
      insert into public.commerce_orders (owner_id, idempotency_key, currency)
      values (customer_id, request_id, order_currency) returning id into new_order_id;
    end if;

    insert into public.commerce_order_items (
      order_id, variant_id, product_slug, product_name, sku, attributes, quantity, unit_price, fulfillment_type
    ) values (
      new_order_id, line.id, line.slug, line.name, line.sku, line.attributes, line.quantity, line.unit_price, line.fulfillment_type
    );

    update public.catalog_variants set stock = stock - line.quantity where id = line.id;
  end loop;

  if new_order_id is null then
    raise exception 'Cart contains an unavailable item' using errcode = '22023';
  end if;

  if requested_pickup_id is not null then
    if not has_physical or requested_address is not null then
      raise exception 'Pickup is unavailable for this selection' using errcode = '22023';
    end if;
    select * into settings from public.shipping_settings where id for share;
    if not found or not settings.pickup_enabled then
      raise exception 'Pickup is disabled' using errcode = '22023';
    end if;
    select * into point from public.pickup_points where id = requested_pickup_id and is_active for share;
    if not found then raise exception 'Pickup point is unavailable' using errcode = '22023'; end if;
    contact_snapshot := commerce_private.pickup_contact_snapshot(requested_pickup_contact);
    point_snapshot := jsonb_build_object(
      'id', point.id, 'name', point.name, 'code', point.code, 'phone', point.phone,
      'country', point.country, 'province', point.province, 'city', point.city,
      'district', point.district, 'addressLine1', point.address_line1, 'addressLine2', point.address_line2,
      'postalCode', point.postal_code, 'businessHours', point.business_hours, 'instructions', point.instructions
    );
    delivery := 'PICKUP';
  elsif has_physical then
    delivery := 'SHIPPING';
    address := commerce_private.shipping_address_snapshot(requested_address);
    country := address ->> 'country';
    select * into settings from public.shipping_settings where id for share;
    if not found or not settings.shipping_enabled
      or not (country = any(coalesce(settings.allowed_countries, array['AR','AU','AT','BD','BE','BR','BN','KH','CA','CL','CN','CO','CZ','DK','EG','FI','FR','DE','GR','HK','HU','IN','ID','IE','IL','IT','JP','KZ','LA','MO','MY','MX','MN','MM','NL','NZ','NO','PK','PH','PL','PT','QA','RO','RU','SA','SG','ZA','KR','ES','LK','SE','CH','TW','TH','TR','AE','GB','US','VN']))) then
      raise exception 'Shipping is unavailable for this country' using errcode = '22023';
    end if;

    if jsonb_typeof(selected_options) is distinct from 'object'
      or expected_shipping_fee is null then
      raise exception 'Shipping quote is required' using errcode = '22023';
    end if;
    quote := commerce_private.quote_order_shipping(new_order_id, country, selected_options);
    quoted_fee := (quote ->> 'total')::numeric;
    if quoted_fee <> expected_shipping_fee then
      raise exception 'Shipping quote changed' using errcode = 'PT409';
    end if;
  end if;

  select sum(i.subtotal) into merchandise_subtotal
  from public.commerce_order_items i where i.order_id = new_order_id;
  select d.amount, d.promotion into threshold_amount, threshold_snapshot
  from commerce_private.order_threshold_discount(new_order_id, merchandise_subtotal) d;
  threshold_amount := coalesce(threshold_amount, 0);
  if nullif(btrim(requested_coupon), '') is not null then
    select * into coupon from public.catalog_coupons
    where code = upper(btrim(requested_coupon)) for update;
    if not found then raise exception 'INVALID_COUPON' using errcode = 'PT400'; end if;
    coupon_at := clock_timestamp();
    if not coupon.is_active then raise exception 'COUPON_INACTIVE' using errcode = 'PT400'; end if;
    if coupon_at not between coupon.start_date and coupon.end_date then
      raise exception 'COUPON_EXPIRED' using errcode = 'PT400';
    end if;
    if coupon.usage_limit is not null and coupon.usage_count >= coupon.usage_limit then
      raise exception 'COUPON_EXHAUSTED' using errcode = 'PT400';
    end if;
    if (select count(*) from public.coupon_redemptions r
        where r.coupon_id = coupon.id and r.owner_id = customer_id) >= coupon.per_user_limit then
      raise exception 'COUPON_USER_LIMIT' using errcode = 'PT400';
    end if;
    if coupon.audience = 'FIRST_ORDER' and (
      exists (select 1 from public.commerce_orders o where o.owner_id = customer_id and o.status = 'PAID')
      or exists (select 1 from public.coupon_redemptions r where r.owner_id = customer_id and r.first_order)
    ) then raise exception 'COUPON_FIRST_ORDER_ONLY' using errcode = 'PT400'; end if;
    if coupon.audience = 'ASSIGNED' and not (customer_id = any(coupon.allowed_owners)) then
      raise exception 'COUPON_NOT_ASSIGNED' using errcode = 'PT400';
    end if;
    if merchandise_subtotal < coalesce(coupon.min_order_amount, 0) then
      raise exception 'COUPON_MIN_ORDER' using errcode = 'PT400';
    end if;

    coupon_base := merchandise_subtotal - case when coupon.stackable_with_threshold then threshold_amount else 0 end;
    coupon_amount := least(coupon_base, case coupon.type
      when 'FIXED_AMOUNT' then round(coupon.value, 2)
      else least(round(coupon_base * coupon.value / 100, 2), round(coupon.max_discount_amount, 2))
    end);
    if coupon_amount <= 0 then raise exception 'COUPON_NO_DISCOUNT' using errcode = 'PT400'; end if;
    if not coupon.stackable_with_threshold then
      threshold_amount := 0;
      threshold_snapshot := null;
    end if;
    insert into public.coupon_redemptions (order_id, coupon_id, owner_id, first_order)
    values (new_order_id, coupon.id, customer_id, coupon.audience = 'FIRST_ORDER');
    update public.catalog_coupons set usage_count = usage_count + 1 where id = coupon.id;
  end if;
  payable := quoted_fee + merchandise_subtotal - threshold_amount - coupon_amount;
  if threshold_amount + coupon_amount > 0 and order_currency = 'USD' and payable > 0 and payable < 0.50 then
    raise exception 'Discounted amount is below the minimum card payment' using errcode = 'PT422';
  end if;

  update public.commerce_orders set
    delivery_method = delivery,
    pickup_point_id = requested_pickup_id,
    pickup_point_snapshot = point_snapshot,
    pickup_contact = contact_snapshot,
    shipping_address = address,
    shipping_fee = quoted_fee,
    shipping_breakdown = case when delivery = 'SHIPPING' then jsonb_build_object('groups', quote -> 'groups') else null end,
    threshold_discount = threshold_amount,
    threshold_promotion = threshold_snapshot,
    coupon_discount = coupon_amount,
    coupon_snapshot = case when coupon.id is not null
      then jsonb_build_object('id', coupon.id, 'code', coupon.code, 'name', coupon.name) end,
    total = payable,
    status = case when threshold_amount + coupon_amount > 0 and payable = 0 then 'PAID' else 'PENDING_PAYMENT' end,
    paid_at = case when threshold_amount + coupon_amount > 0 and payable = 0 then statement_timestamp() end where id = new_order_id;

  delete from public.cart_items where not direct_purchase and owner_id = customer_id and variant_id = any(cart_variant_ids);
  return new_order_id;
end;
$$;

CREATE FUNCTION commerce_private.next_commerce_order_number() RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  alphabet constant text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  raw bytea;
  candidate text;
  i integer;
begin
  loop
    raw := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    candidate := '';
    for i in 0..7 loop
      candidate := candidate || substr(alphabet, (get_byte(raw, i) % 36) + 1, 1);
    end loop;
    exit when not exists (
      select 1
      from public.commerce_orders as orders
      where orders.order_number = candidate
    );
  end loop;
  return candidate;
end;
$$;

CREATE FUNCTION commerce_private.order_item_preview_image(product text, variant uuid) RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select coalesce(nullif(btrim(v.image_keys[1]), ''), nullif(btrim(p.image_keys[1]), ''))
  from public.catalog_products p
  left join public.catalog_variants v on v.product_slug = p.slug and v.id = variant
  where p.slug = product;
$$;

CREATE FUNCTION commerce_private.pickup_contact_snapshot(contact jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
declare
  first_name text := btrim(coalesce(contact ->> 'firstName', ''));
  last_name text := btrim(coalesce(contact ->> 'lastName', ''));
  phone text := btrim(coalesce(contact ->> 'phone', ''));
begin
  if jsonb_typeof(contact) is distinct from 'object'
    or jsonb_typeof(contact -> 'firstName') is distinct from 'string'
    or (contact ? 'lastName' and jsonb_typeof(contact -> 'lastName') <> 'string')
    or jsonb_typeof(contact -> 'phone') is distinct from 'string'
    or char_length(first_name) not between 1 and 50 or char_length(last_name) > 50
    or char_length(phone) > 20 or phone !~ '^\+?[0-9 ().-]+$'
    or length(regexp_replace(phone, '[^0-9]', '', 'g')) not between 7 and 15 then
    raise exception 'Invalid pickup contact' using errcode = '22023';
  end if;
  return jsonb_build_object('firstName', first_name, 'lastName', last_name, 'phone', phone);
end;
$_$;

CREATE FUNCTION commerce_private.quote_order_shipping(target_order uuid, country text, selected_options jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  config_group record;
  region jsonb;
  carrier jsonb;
  option_index integer;
  base_price numeric;
  extra_price numeric;
  free_qty numeric;
  free_amount numeric;
  fee numeric;
  total numeric := 0;
  breakdown jsonb := '[]'::jsonb;
begin
  for config_group in
    select coalesce(t.id::text, 'no-template') as template_id,
      coalesce(t.name, 'Shipping') as template_name, t.type, t.config,
      sum(i.subtotal) as merchandise_total,
      jsonb_agg(jsonb_build_object('quantity', i.quantity)) as items
    from public.commerce_order_items i
    join public.catalog_variants v on v.id = i.variant_id
    left join public.shipping_templates t on t.id = v.shipping_template_id and t.is_active
    where i.order_id = target_order and i.fulfillment_type = 'PHYSICAL'
    group by t.id, t.name, t.type, t.config
    order by 1
  loop
    option_index := coalesce((selected_options ->> config_group.template_id)::integer, 0);
    if config_group.template_id = 'no-template' then
      fee := 10;
      carrier := '{"name":"Shipping"}'::jsonb;
      option_index := 0;
    else
      region := coalesce(config_group.config -> country, config_group.config -> 'default');
      if jsonb_typeof(region) is distinct from 'object' then
        raise exception 'Shipping template does not cover this country' using errcode = '22023';
      end if;
      if jsonb_typeof(region -> 'options') = 'array' then
        if option_index < 0 or option_index >= jsonb_array_length(region -> 'options') then
          raise exception 'Shipping option is unavailable' using errcode = '22023';
        end if;
        carrier := region -> 'options' -> option_index;
      else
        carrier := region;
        option_index := 0;
      end if;

      if jsonb_typeof(carrier) is distinct from 'object' then
        raise exception 'Shipping option is unavailable' using errcode = '22023';
      end if;
      base_price := coalesce((carrier ->> 'basePrice')::numeric, 0);
      extra_price := coalesce((carrier ->> 'perItemPrice')::numeric, 0);
      free_qty := nullif((carrier ->> 'freeShippingQty')::numeric, 0);
      free_amount := nullif((carrier ->> 'freeShippingAmount')::numeric, 0);
      if base_price < 0 or base_price >= 'Infinity'::numeric
        or extra_price < 0 or extra_price >= 'Infinity'::numeric
        or free_qty < 0 or free_amount < 0 then
        raise exception 'Invalid shipping price' using errcode = '22023';
      end if;

      select case
        when config_group.merchandise_total >= free_amount then 0
        when config_group.type = 'fixed' then max(line_fee)
        else sum(line_fee)
      end
      into fee
      from (
        select case
          when quantity >= free_qty then 0
          when config_group.type = 'fixed' then base_price
          else base_price + (quantity - 1) * extra_price
        end as line_fee
        from jsonb_to_recordset(config_group.items) as line(quantity integer)
      ) charges;
    end if;

    fee := round(fee, 2);
    total := total + fee;
    breakdown := breakdown || jsonb_build_array(jsonb_build_object(
      'templateId', config_group.template_id, 'templateName', config_group.template_name,
      'optionName', coalesce(carrier ->> 'name', ''), 'optionIndex', option_index, 'fee', fee
    ));
  end loop;
  return jsonb_build_object('total', total, 'groups', breakdown);
end;
$$;

CREATE FUNCTION commerce_private.restore_order_stock(target_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  line record;
begin
  for line in select i.variant_id, i.quantity from public.commerce_order_items i
    where i.order_id = target_id order by i.variant_id
  loop
    update public.catalog_variants set stock = stock + line.quantity where id = line.variant_id;
  end loop;
end;
$$;

CREATE FUNCTION commerce_private.shipping_address_snapshot(address jsonb) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
declare
  field record;
  value text;
  fields jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(address) is distinct from 'object' then
    raise exception 'Shipping address required' using errcode = '22023';
  end if;
  for field in select * from (values
    ('firstName', 50, true), ('lastName', 50, true), ('phoneNumber', 20, true),
    ('country', 2, true), ('province', 80, false), ('city', 80, true),
    ('district', 80, false), ('addressLine1', 120, true),
    ('addressLine2', 120, false), ('postalCode', 16, false)
  ) as required_fields(name, max_length, is_required)
  loop
    if address ? field.name and jsonb_typeof(address -> field.name) <> 'string' then
      raise exception 'Invalid shipping address' using errcode = '22023';
    end if;
    value := btrim(coalesce(address ->> field.name, ''));
    if (field.is_required and value = '') or char_length(value) > field.max_length then
      raise exception 'Invalid shipping address' using errcode = '22023';
    end if;
    fields := fields || jsonb_build_object(field.name, value);
  end loop;

  if (fields ->> 'country') !~ '^[A-Z]{2}$'
    or (fields ->> 'phoneNumber') !~ '^\+?[0-9 ().-]+$'
    or length(regexp_replace(fields ->> 'phoneNumber', '[^0-9]', '', 'g')) not between 7 and 15
    or ((fields ->> 'postalCode') <> '' and (fields ->> 'postalCode') !~ '^[A-Za-z0-9][A-Za-z0-9 -]{1,15}$') then
    raise exception 'Invalid shipping address' using errcode = '22023';
  end if;
  return fields;
end;
$_$;

CREATE FUNCTION commerce_private.snapshot_order_item_preview_image() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.image_key := commerce_private.order_item_preview_image(new.product_slug, new.variant_id);
  return new;
end;
$$;

CREATE FUNCTION commerce_private.snapshot_order_item_return_policy() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  select coalesce(c.return_policy, 'STANDARD') into new.return_policy
  from public.catalog_products p left join public.catalog_categories c on c.slug = p.category_slug
  where p.slug = new.product_slug;
  new.return_policy := coalesce(new.return_policy, 'STANDARD');
  return new;
end;
$$;

CREATE FUNCTION commerce_private.stamp_checkout_choice(order_id uuid, pay_method text, billing jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  billing_snapshot jsonb;
begin
  if order_id is null then
    return;
  end if;
  if pay_method is not null
    and pay_method not in ('mock', 'stripe', 'paypal') then
    raise exception 'INVALID_METHOD' using errcode = '22023';
  end if;
  if billing is not null then
    billing_snapshot := commerce_private.shipping_address_snapshot(billing);
  end if;

  update public.commerce_orders
  set payment_method = coalesce(pay_method, payment_method),
      billing_address = coalesce(billing_snapshot, billing_address)
  where id = order_id
    and status = 'PENDING_PAYMENT';
end;
$$;

CREATE FUNCTION commerce_private.threshold_return_amount(target_order uuid, target_variant uuid, discount numeric, returned_quantity integer, returned_amount numeric) RETURNS numeric
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  with lines as (
    select i.variant_id, i.unit_price, i.quantity,
      sum(i.subtotal) over () as merchandise_total,
      sum(i.subtotal) over (order by i.variant_id) - i.subtotal as previous_subtotal
    from public.commerce_order_items i where i.order_id = target_order
  )
  select greatest(0, unit_price * returned_quantity
    - (round(discount * (previous_subtotal + unit_price * returned_quantity) / nullif(merchandise_total, 0), 2)
       - round(discount * previous_subtotal / nullif(merchandise_total, 0), 2)) - returned_amount)
  from lines where variant_id = target_variant;
$$;

CREATE FUNCTION commerce_private.touch_shopper_item() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.added_at := old.added_at;
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

CREATE FUNCTION public.add_cart_quantity(target_variant uuid, added integer, guest_merge boolean DEFAULT false) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  customer text := auth.uid();
  available integer;
  limited boolean;
  result integer;
begin
  if customer is null or customer = '' then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if added is null or added not between 1 and 999 or guest_merge is null then
    raise exception 'Invalid cart quantity' using errcode = '22023';
  end if;

  select v.stock, v.sold_individually into available, limited
  from public.catalog_variants v join public.catalog_products p on p.slug = v.product_slug
  where v.id = target_variant and p.is_published and v.is_active
    and p.fulfillment_type <> 'EXTERNAL'
    and (p.sale_start_at is null or p.sale_start_at <= statement_timestamp());
  if not found then return 'VARIANT_UNAVAILABLE'; end if;
  if available < 1 then return 'OUT_OF_STOCK'; end if;

  insert into public.cart_items as c (variant_id, quantity)
  select target_variant,
    case when guest_merge then least(added, available, case when limited then 1 else 999 end)
         when limited then 1 else added end
  where guest_merge or limited or added <= available
  on conflict (owner_id, variant_id) do update set quantity =
    case when guest_merge then greatest(c.quantity, excluded.quantity)
         else c.quantity + excluded.quantity end
  where guest_merge or (not limited and c.quantity + excluded.quantity <= least(available, 999))
  returning quantity into result;

  if found then return 'OK'; end if;
  if limited then return 'SOLD_INDIVIDUALLY'; end if;
  return 'OUT_OF_STOCK';
end;
$$;

CREATE FUNCTION public.attach_checkout_referrer(target_id uuid, referral_code text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  actor text := auth.uid();
  referrer text;
begin
  if actor is null or actor = '' or referral_code is null or referral_code !~ '^[A-Za-z0-9]{8}$' then
    return false;
  end if;
  select user_id into referrer from public.referral_codes
  where code = referral_code
    and commerce_private.has_affiliate_access(referral_codes.user_id);
  if referrer is null or referrer = actor then return false; end if;
  update public.commerce_orders
  set referrer_user_id = referrer
  where id = target_id and owner_id = actor and status = 'PENDING_PAYMENT' and referrer_user_id is null;
  return found;
end;
$_$;

CREATE FUNCTION public.cancel_pending_order(order_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  customer_id text := auth.uid();
  target_order public.commerce_orders;
begin
  if customer_id is null or customer_id = '' then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  select * into target_order from public.commerce_orders o
  where o.id = cancel_pending_order.order_id and o.owner_id = customer_id for update;
  if not found then
    return false;
  end if;
  if target_order.status = 'CANCELLED' then
    return true;
  end if;
  if target_order.status <> 'PENDING_PAYMENT' then
    return false;
  end if;

  perform commerce_private.restore_order_stock(target_order.id);
  update public.commerce_orders set status = 'CANCELLED', cancelled_at = now()
  where id = target_order.id;
  return true;
end;
$$;

CREATE FUNCTION public.checkout_cart_with_coupon(request_id uuid, selected jsonb, coupon_code text, address jsonb DEFAULT NULL::jsonb, selected_options jsonb DEFAULT NULL::jsonb, expected_shipping_fee numeric DEFAULT NULL::numeric, point_id uuid DEFAULT NULL::uuid, contact jsonb DEFAULT NULL::jsonb, pay_method text DEFAULT NULL::text, billing_address jsonb DEFAULT NULL::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  order_id uuid;
begin
  order_id := commerce_private.checkout_cart(
    request_id, selected, address, selected_options, expected_shipping_fee,
    point_id, contact, coupon_code
  );
  perform commerce_private.stamp_checkout_choice(
    order_id, pay_method, billing_address
  );
  return order_id;
end;
$$;

CREATE FUNCTION public.checkout_guest_cart(request_id uuid, guest text, selected jsonb, requested_address jsonb DEFAULT NULL::jsonb, selected_options jsonb DEFAULT NULL::jsonb, expected_shipping_fee numeric DEFAULT NULL::numeric, requested_pickup_id uuid DEFAULT NULL::uuid, requested_pickup_contact jsonb DEFAULT NULL::jsonb, requested_coupon text DEFAULT NULL::text, referral_code text DEFAULT NULL::text, pay_method text DEFAULT NULL::text, billing_address jsonb DEFAULT NULL::jsonb) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  created jsonb;
begin
  created := commerce_private.checkout_guest_cart_core(
    request_id, guest, selected, requested_address, selected_options,
    expected_shipping_fee, requested_pickup_id, requested_pickup_contact,
    requested_coupon, commerce_private.guest_referral_code(referral_code, guest)
  );
  perform commerce_private.stamp_checkout_choice(
    (created ->> 'orderId')::uuid, pay_method, billing_address
  );
  return created;
end;
$$;

CREATE FUNCTION commerce_private.checkout_guest_cart_core(request_id uuid, guest text, selected jsonb, requested_address jsonb DEFAULT NULL::jsonb, selected_options jsonb DEFAULT NULL::jsonb, expected_shipping_fee numeric DEFAULT NULL::numeric, requested_pickup_id uuid DEFAULT NULL::uuid, requested_pickup_contact jsonb DEFAULT NULL::jsonb, requested_coupon text DEFAULT NULL::text, referral_code text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  guest_enabled text;
  new_order_id uuid;
  access_token text;
  line record;
  order_currency text;
  has_physical boolean := false;
  address jsonb;
  country text;
  settings public.shipping_settings;
  quote jsonb;
  quoted_fee numeric := 0;
  merchandise_subtotal numeric;
  threshold_amount numeric;
  threshold_snapshot jsonb;
  payable numeric;
  coupon public.catalog_coupons;
  coupon_base numeric;
  coupon_amount numeric := 0;
  delivery text := 'DIGITAL';
  point public.pickup_points;
  point_snapshot jsonb;
  contact_snapshot jsonb;
  referrer text;
  clean_email text := lower(btrim(guest));
begin
  select value into guest_enabled from public.storefront_config where key = 'checkout.guest.enabled';
  if coalesce(guest_enabled, 'false') <> 'true' then
    raise exception 'Guest checkout is disabled' using errcode = '42501';
  end if;
  if request_id is null or clean_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    or jsonb_typeof(selected) is distinct from 'object' or selected = '{}'::jsonb then
    raise exception 'Invalid guest checkout' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('guest-checkout:' || clean_email, 0));
  select o.id, o.guest_access_token into new_order_id, access_token
  from public.commerce_orders o
  where o.guest_email = clean_email and o.idempotency_key = request_id;
  if found then
    return jsonb_build_object('orderId', new_order_id, 'accessToken', access_token);
  end if;

  for line in
    select (selected ->> v.id::text)::integer as quantity, v.id, v.sku, v.stock, v.is_active,
           v.sold_individually, v.attributes,
           commerce_private.catalog_item_unit_price(p.slug, v.price, v.id) as unit_price,
           p.slug, p.name, p.fulfillment_type, p.is_published, p.sale_start_at
    from public.catalog_variants v
    join public.catalog_products p on p.slug = v.product_slug
    where selected ? v.id::text
    order by v.id
    for no key update of v
  loop
    if line.quantity is null or line.quantity < 1 or line.quantity > 999
      or not line.is_published or not line.is_active
      or line.fulfillment_type not in ('DIGITAL', 'PHYSICAL')
      or (line.fulfillment_type = 'PHYSICAL' and requested_address is null and requested_pickup_id is null)
      or line.sale_start_at > clock_timestamp()
      or line.stock < line.quantity
      or (line.sold_individually and line.quantity > 1) then
      raise exception 'Cart contains an unavailable item' using errcode = '22023';
    end if;
    has_physical := has_physical or line.fulfillment_type = 'PHYSICAL';
    if order_currency is null then
      -- The storefront has one currency. Existing orders retain their original currency.
      order_currency := upper(btrim(commerce_private.storefront_value('store.currency')));
      if order_currency is null or order_currency not in ('USD', 'EUR', 'HKD') then
        order_currency := 'USD';
      end if;
      access_token := gen_random_uuid()::text;
      insert into public.commerce_orders (owner_id, idempotency_key, currency, guest_email, guest_access_token)
      values (null, request_id, order_currency, clean_email, access_token)
      returning id into new_order_id;
    end if;
    insert into public.commerce_order_items (
      order_id, variant_id, product_slug, product_name, sku, attributes, quantity, unit_price, fulfillment_type
    ) values (
      new_order_id, line.id, line.slug, line.name, line.sku, line.attributes, line.quantity, line.unit_price, line.fulfillment_type
    );
    update public.catalog_variants set stock = stock - line.quantity where id = line.id;
  end loop;
  if new_order_id is null then raise exception 'Cart is empty' using errcode = '22023'; end if;

  if requested_pickup_id is not null then
    if not has_physical or requested_address is not null then
      raise exception 'Pickup is unavailable for this selection' using errcode = '22023';
    end if;
    select * into settings from public.shipping_settings where id for share;
    if not found or not settings.pickup_enabled then
      raise exception 'Pickup is disabled' using errcode = '22023';
    end if;
    select * into point from public.pickup_points where id = requested_pickup_id and is_active for share;
    if not found then raise exception 'Pickup point is unavailable' using errcode = '22023'; end if;
    contact_snapshot := commerce_private.pickup_contact_snapshot(requested_pickup_contact);
    point_snapshot := jsonb_build_object(
      'id', point.id, 'name', point.name, 'code', point.code, 'phone', point.phone,
      'country', point.country, 'province', point.province, 'city', point.city,
      'district', point.district, 'addressLine1', point.address_line1, 'addressLine2', point.address_line2,
      'postalCode', point.postal_code, 'businessHours', point.business_hours, 'instructions', point.instructions
    );
    delivery := 'PICKUP';
  elsif has_physical then
    delivery := 'SHIPPING';
    address := commerce_private.shipping_address_snapshot(requested_address);
    country := address ->> 'country';
    select * into settings from public.shipping_settings where id for share;
    if not found or not settings.shipping_enabled
      or not (country = any(coalesce(settings.allowed_countries, array['AR','AU','AT','BD','BE','BR','BN','KH','CA','CL','CN','CO','CZ','DK','EG','FI','FR','DE','GR','HK','HU','IN','ID','IE','IL','IT','JP','KZ','LA','MO','MY','MX','MN','MM','NL','NZ','NO','PK','PH','PL','PT','QA','RO','RU','SA','SG','ZA','KR','ES','LK','SE','CH','TW','TH','TR','AE','GB','US','VN']))) then
      raise exception 'Shipping is unavailable for this country' using errcode = '22023';
    end if;
    if jsonb_typeof(selected_options) is distinct from 'object' or expected_shipping_fee is null then
      raise exception 'Shipping quote is required' using errcode = '22023';
    end if;
    quote := commerce_private.quote_order_shipping(new_order_id, country, selected_options);
    quoted_fee := (quote ->> 'total')::numeric;
    if quoted_fee <> expected_shipping_fee then
      raise exception 'Shipping quote changed' using errcode = 'PT409';
    end if;
  end if;

  select sum(i.subtotal) into merchandise_subtotal
  from public.commerce_order_items i where i.order_id = new_order_id;
  select d.amount, d.promotion into threshold_amount, threshold_snapshot
  from commerce_private.order_threshold_discount(new_order_id, merchandise_subtotal) d;
  threshold_amount := coalesce(threshold_amount, 0);
  if nullif(btrim(requested_coupon), '') is not null then
    select * into coupon from public.catalog_coupons where code = upper(btrim(requested_coupon)) for update;
    if not found or coupon.audience <> 'ALL' then raise exception 'INVALID_COUPON' using errcode = 'PT400'; end if;
    if not coupon.is_active or clock_timestamp() not between coupon.start_date and coupon.end_date then
      raise exception 'COUPON_INACTIVE' using errcode = 'PT400';
    end if;
    if merchandise_subtotal < coalesce(coupon.min_order_amount, 0) then
      raise exception 'COUPON_MIN_ORDER' using errcode = 'PT400';
    end if;
    coupon_base := merchandise_subtotal - case when coupon.stackable_with_threshold then threshold_amount else 0 end;
    coupon_amount := least(coupon_base, case coupon.type
      when 'FIXED_AMOUNT' then round(coupon.value, 2)
      else least(round(coupon_base * coupon.value / 100, 2), round(coupon.max_discount_amount, 2))
    end);
    if not coupon.stackable_with_threshold then
      threshold_amount := 0;
      threshold_snapshot := null;
    end if;
    update public.catalog_coupons set usage_count = usage_count + 1 where id = coupon.id;
  end if;
  payable := quoted_fee + merchandise_subtotal - threshold_amount - coupon_amount;

  if referral_code ~ '^[A-Za-z0-9]{8}$' then
    select user_id into referrer from public.referral_codes
    where code = referral_code;
  end if;

  update public.commerce_orders set
    referrer_user_id = referrer,
    delivery_method = delivery,
    pickup_point_id = requested_pickup_id,
    pickup_point_snapshot = point_snapshot,
    pickup_contact = contact_snapshot,
    shipping_address = address,
    shipping_fee = quoted_fee,
    shipping_breakdown = case when delivery = 'SHIPPING' then jsonb_build_object('groups', quote -> 'groups') else null end,
    threshold_discount = threshold_amount,
    threshold_promotion = threshold_snapshot,
    coupon_discount = coupon_amount,
    coupon_snapshot = case when coupon.id is not null
      then jsonb_build_object('id', coupon.id, 'code', coupon.code, 'name', coupon.name) end,
    total = payable,
    status = case when threshold_amount + coupon_amount > 0 and payable = 0 then 'PAID' else 'PENDING_PAYMENT' end,
    paid_at = case when threshold_amount + coupon_amount > 0 and payable = 0 then statement_timestamp() end
  where id = new_order_id;

  return jsonb_build_object('orderId', new_order_id, 'accessToken', access_token);
end;
$_$;

CREATE FUNCTION public.checkout_selected_cart(request_id uuid, selected jsonb, pay_method text DEFAULT NULL::text, billing_address jsonb DEFAULT NULL::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  order_id uuid;
begin
  order_id := commerce_private.checkout_cart(
    request_id, selected, null, null, null, null, null
  );
  perform commerce_private.stamp_checkout_choice(
    order_id, pay_method, billing_address
  );
  return order_id;
end;
$$;

CREATE FUNCTION public.checkout_selected_pickup_cart(request_id uuid, selected jsonb, point_id uuid, contact jsonb, pay_method text DEFAULT NULL::text, billing_address jsonb DEFAULT NULL::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  order_id uuid;
begin
  if point_id is null then
    raise exception 'Pickup point required' using errcode = '22023';
  end if;
  order_id := commerce_private.checkout_cart(
    request_id, selected, null, null, null, point_id, contact
  );
  perform commerce_private.stamp_checkout_choice(
    order_id, pay_method, billing_address
  );
  return order_id;
end;
$$;

CREATE FUNCTION public.checkout_selected_shipping_cart(request_id uuid, selected jsonb, address jsonb, selected_options jsonb, expected_shipping_fee numeric, pay_method text DEFAULT NULL::text, billing_address jsonb DEFAULT NULL::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  order_id uuid;
begin
  order_id := commerce_private.checkout_cart(
    request_id, selected, address, selected_options, expected_shipping_fee, null, null
  );
  perform commerce_private.stamp_checkout_choice(
    order_id, pay_method, billing_address
  );
  return order_id;
end;
$$;

CREATE FUNCTION public.create_commerce_shipment(target_id uuid, carrier_name text, tracking text, selected jsonb) RETURNS uuid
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
    return shipment;
  end if;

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

  update public.commerce_orders set
    shipped_at = coalesce(shipped_at, statement_timestamp()),
    carrier = coalesce(carrier, clean_carrier),
    tracking_number = coalesce(tracking_number, clean_tracking)
  where id = target_id;
  return shipment;
end;
$_$;

CREATE FUNCTION public.delete_archived_commerce_order(target_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_order public.commerce_orders;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;

  select * into current_order
  from public.commerce_orders where id = target_id for update;
  if not found then return false; end if;
  if current_order.archived_at is null then
    raise exception 'ARCHIVE_REQUIRED' using errcode = 'PT409';
  end if;

  delete from public.commerce_return_events
  where return_id in (
    select id from public.commerce_returns where order_id = target_id
  );
  delete from public.commerce_return_items where order_id = target_id;
  delete from public.commerce_returns where order_id = target_id;
  delete from public.commerce_shipment_items where order_id = target_id;
  delete from public.commerce_shipments where order_id = target_id;
  delete from public.payment_events
  where (provider, provider_payment_id) in (
    select provider, provider_payment_id
    from public.payment_receipts
    where order_id = target_id
  );
  delete from public.payment_receipts where order_id = target_id;
  delete from public.coupon_redemptions where order_id = target_id;
  delete from public.commission_transactions where order_id = target_id;
  delete from public.commerce_order_items where order_id = target_id;
  delete from public.commerce_orders where id = target_id;
  return true;
end;
$$;

CREATE FUNCTION public.delete_commerce_shipment(target_id uuid, target_shipment uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_order public.commerce_orders;
  line record;
  latest_carrier text;
  latest_tracking text;
  latest_shipped_at timestamptz;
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

  update public.commerce_orders set
    carrier = latest_carrier,
    tracking_number = latest_tracking,
    shipped_at = case
      when current_order.fulfillment_status in ('SHIPPED', 'PARTIALLY_SHIPPED')
        then coalesce(latest_shipped_at, current_order.shipped_at, now())
      else latest_shipped_at
    end
  where id = target_id;

  return current_order.fulfillment_status;
end;
$$;

CREATE FUNCTION public.expire_pending_order(target_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  target_order public.commerce_orders;
begin
  select * into target_order from public.commerce_orders where id = target_id for update;
  if not found then
    return false;
  end if;
  if target_order.status <> 'PENDING_PAYMENT'
    or target_order.payment_due_at > clock_timestamp() then
    return false;
  end if;

  perform commerce_private.restore_order_stock(target_order.id);
  update public.commerce_orders set status = 'EXPIRED', expired_at = clock_timestamp()
  where id = target_order.id;
  return true;
end;
$$;

CREATE FUNCTION public.fulfill_commerce_order(target_id uuid, action text, carrier_name text DEFAULT NULL::text, tracking text DEFAULT NULL::text) RETURNS text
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

CREATE FUNCTION public.guest_turnstile_settings() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object('enabled',commerce_private.storefront_value('auth.turnstile.enabled'));
$$;

CREATE FUNCTION public.list_gen3_admin_order_payments(target_order uuid) RETURNS TABLE(provider text, "paymentReference" text, amount text, currency text, disposition text, "receivedAt" timestamp with time zone, "reviewedAt" timestamp with time zone, "reviewedBy" text, "reviewNote" text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  return query
  select r.provider, r.provider_payment_id, r.amount::text, r.currency, r.disposition, r.received_at, r.reviewed_at, r.reviewed_by, r.review_note
  from public.payment_receipts r
  where r.order_id = target_order
  order by r.received_at desc, r.provider, r.provider_payment_id;
end;
$$;

CREATE FUNCTION public.admin_pending_review_order_ids() RETURNS SETOF uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select distinct r.order_id
  from public.payment_receipts r
  where (select commerce_private.is_catalog_admin())
    and r.disposition <> 'APPLIED'
    and r.reviewed_at is null;
$$;

CREATE FUNCTION public.admin_order_list_metadata(order_ids uuid[]) RETURNS TABLE(order_id uuid, review_count integer, email text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select commerce_private.is_catalog_admin()) then
    raise insufficient_privilege;
  end if;
  if order_ids is null or cardinality(order_ids) < 1 or cardinality(order_ids) > 100 then
    raise invalid_parameter_value;
  end if;
  return query
  select o.id,
    (select count(*)::integer from public.payment_receipts r
     where r.order_id = o.id and r.disposition <> 'APPLIED' and r.reviewed_at is null),
    case when o.guest_email is null then u.email::text end
  from public.commerce_orders o
  left join auth."user" u on u.id = o.owner_id
  where o.id = any(order_ids);
end;
$$;

CREATE FUNCTION public.read_guest_order(target_id uuid, access_token text) RETURNS jsonb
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
    'paymentMethod', target.payment_method
  );
end;
$$;

CREATE FUNCTION public.read_guest_order_for_payment(target_id uuid, access_token text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  target public.commerce_orders;
begin
  select * into target from public.commerce_orders
  where id = target_id and guest_access_token = access_token and guest_email is not null;
  if not found then return null; end if;
  return jsonb_build_object(
    'id', target.id, 'status', target.status, 'currency', target.currency,
    'total', target.total, 'paymentDueAt', target.payment_due_at
  );
end;
$$;

CREATE FUNCTION public.read_owned_order_for_payment(target_id uuid) RETURNS TABLE(id uuid, status text, currency text, total_text text, payment_due_at timestamp with time zone)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select o.id, o.status, o.currency, o.total::text, o.payment_due_at
  from public.commerce_orders o
  where o.id = target_id and o.owner_id = auth.uid();
$$;

CREATE FUNCTION public.read_payment_runtime(provider text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  mode text;
begin
  if provider = 'mock' then
    return jsonb_build_object('enabled', commerce_private.storefront_value('payment.mock.enabled') = 'true');
  elsif provider = 'stripe' then
    mode := coalesce(commerce_private.storefront_value('payment.stripe.mode'), 'test');
    return jsonb_build_object(
      'enabled', commerce_private.storefront_value('payment.stripe.enabled') = 'true',
      'mode', mode
    );
  elsif provider = 'paypal' then
    mode := coalesce(commerce_private.storefront_value('payment.paypal.mode'), 'test');
    return jsonb_build_object(
      'enabled', commerce_private.storefront_value('payment.paypal.enabled') = 'true',
      'mode', mode,
      'clientId', commerce_private.storefront_value('payment.paypal.' || mode || '.client_id')
    );
  end if;
  raise exception 'Unknown payment provider' using errcode = '22023';
end;
$$;

CREATE FUNCTION public.record_commerce_pickup(target_id uuid, selected jsonb) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  current_order public.commerce_orders;
  line record;
  remaining boolean;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;
  if jsonb_typeof(selected) is distinct from 'object' or selected = '{}'::jsonb then
    raise exception 'Selected pickup items required' using errcode = '22023';
  end if;

  select * into current_order from public.commerce_orders where id = target_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.delivery_method <> 'PICKUP'
    or current_order.archived_at is not null
    or current_order.status not in ('PENDING_PAYMENT', 'PAID')
    or current_order.fulfillment_status = 'FULFILLED' then
    raise exception 'Order has no remaining items to collect' using errcode = 'PT409';
  end if;

  for line in select key, value from jsonb_each(selected)
  loop
    if jsonb_typeof(line.value) <> 'number' or line.value::text !~ '^[1-9][0-9]{0,2}$' then
      raise exception 'Pickup quantity must be between 1 and 999' using errcode = '22023';
    end if;

    update public.commerce_order_items
    set shipped_quantity = shipped_quantity + (line.value::text)::integer
    where order_id = target_id and variant_id = line.key::uuid and fulfillment_type = 'PHYSICAL'
      and quantity - shipped_quantity >= (line.value::text)::integer;
    if not found then
      raise exception 'Pickup quantity exceeds the remaining quantity' using errcode = 'PT409';
    end if;
  end loop;

  select exists (
    select 1 from public.commerce_order_items i
    where i.order_id = target_id and i.fulfillment_type = 'PHYSICAL' and i.shipped_quantity < i.quantity
  ) into remaining;

  update public.commerce_orders set
    fulfillment_status = case when remaining then 'READY_FOR_PICKUP' else 'FULFILLED' end,
    pickup_ready_at = coalesce(pickup_ready_at, statement_timestamp()),
    fulfilled_at = case when remaining then fulfilled_at else coalesce(fulfilled_at, statement_timestamp()) end
  where id = target_id;

  return case when remaining then 'READY_FOR_PICKUP' else 'FULFILLED' end;
end;
$_$;

CREATE FUNCTION public.record_order_payment(target_id uuid, payment_provider text, event_ref text, payment_ref text, captured_amount numeric, captured_currency text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  target_order public.commerce_orders;
  receipt public.payment_receipts;
  previous_payment_ref text;
  outcome text;
begin
  if payment_provider is null or payment_provider not in ('mock', 'stripe', 'paypal')
    or event_ref is null or char_length(btrim(event_ref)) not between 1 and 255
    or payment_ref is null or char_length(btrim(payment_ref)) not between 1 and 255
    or captured_amount is null or captured_amount < 0 or captured_amount >= 'Infinity'::numeric
    or captured_currency is null or captured_currency !~ '^[A-Z]{3}$' then
    raise exception 'Invalid payment details' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(41001, hashtext(payment_provider || ':' || event_ref));
  perform pg_advisory_xact_lock(41002, hashtext(payment_provider || ':' || payment_ref));

  select e.provider_payment_id into previous_payment_ref from public.payment_events e
  where e.provider = payment_provider and e.provider_event_id = event_ref;
  if found and previous_payment_ref <> payment_ref then
    raise exception 'Payment event reference conflict' using errcode = '22023';
  end if;

  select * into receipt from public.payment_receipts r
  where r.provider = payment_provider and r.provider_payment_id = payment_ref;

  if found then
    if receipt.order_id is distinct from target_id
      or receipt.amount <> captured_amount or receipt.currency <> captured_currency then
      raise exception 'Payment reference conflict' using errcode = '22023';
    end if;
    outcome := receipt.disposition;
  else
    select * into target_order from public.commerce_orders where id = target_id for update;
    if not found then
      raise exception 'Order not found' using errcode = 'P0002';
    end if;

    if target_order.status = 'PAID' then
      outcome := 'REVIEW_ALREADY_PAID';
    elsif target_order.status <> 'PENDING_PAYMENT'
      or target_order.payment_due_at <= clock_timestamp() then
      outcome := 'REVIEW_ORDER_CLOSED';
    elsif target_order.total <> captured_amount or target_order.currency <> captured_currency then
      outcome := 'REVIEW_AMOUNT_MISMATCH';
    else
      update public.commerce_orders set status = 'PAID', paid_at = clock_timestamp()
      where id = target_id;
      perform commerce_private.issue_referral_commission(target_id);
      outcome := 'APPLIED';
    end if;

    insert into public.payment_receipts (
      provider, provider_payment_id, order_id, amount, currency, disposition
    ) values (payment_provider, payment_ref, target_id, captured_amount, captured_currency, outcome);
  end if;

  insert into public.payment_events (provider, provider_event_id, provider_payment_id)
  values (payment_provider, event_ref, payment_ref)
  on conflict (provider, provider_event_id) do nothing;

  return outcome;
end;
$_$;

CREATE FUNCTION public.reprice_unpaid_commerce_order(target_id uuid, lines jsonb, next_shipping_fee numeric, shipping_reason text) RETURNS numeric
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  current_order public.commerce_orders;
  line record;
  entry jsonb;
  new_price numeric;
  clean_reason text;
  merchandise numeric;
  payable numeric;
  changed boolean := false;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;
  if next_shipping_fee is null or next_shipping_fee < 0 or next_shipping_fee >= 1000000
    or next_shipping_fee <> round(next_shipping_fee, 2)
    or jsonb_typeof(lines) is distinct from 'object' then
    raise exception 'INVALID_AMOUNT' using errcode = '22023';
  end if;

  select * into current_order
  from public.commerce_orders where id = target_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.status <> 'PENDING_PAYMENT' or current_order.archived_at is not null then
    raise exception 'NOT_UNPAID' using errcode = 'PT409';
  end if;
  if exists (
    select 1 from public.payment_receipts receipt
    where receipt.order_id = target_id and receipt.disposition like 'REVIEW_%'
  ) then
    raise exception 'PAYMENT_IN_REVIEW' using errcode = 'PT409';
  end if;
  if current_order.delivery_method <> 'SHIPPING'
    and next_shipping_fee is distinct from current_order.shipping_fee then
    raise exception 'SHIPPING_NOT_EDITABLE' using errcode = 'PT409';
  end if;

  for line in
    select variant_id, unit_price
    from public.commerce_order_items
    where order_id = target_id
    order by variant_id
    for update
  loop
    entry := lines -> line.variant_id::text;
    if entry is null or jsonb_typeof(entry) <> 'object' then
      continue;
    end if;
    if coalesce(entry ->> 'unitPrice', '') !~ '^[0-9]+(\.[0-9]{1,2})?$' then
      raise exception 'INVALID_AMOUNT' using errcode = '22023';
    end if;
    new_price := (entry ->> 'unitPrice')::numeric;
    if new_price < 0 or new_price >= 1000000 then
      raise exception 'INVALID_AMOUNT' using errcode = '22023';
    end if;
    if new_price is not distinct from line.unit_price then
      continue;
    end if;
    clean_reason := nullif(btrim(coalesce(entry ->> 'reason', '')), '');
    if clean_reason is null or char_length(clean_reason) > 500 then
      raise exception 'REASON_REQUIRED' using errcode = '22023';
    end if;
    update public.commerce_order_items
    set unit_price = new_price
    where order_id = target_id and variant_id = line.variant_id;
    insert into public.commerce_order_price_adjustments (
      order_id, variant_id, kind, original_amount, next_amount, reason
    ) values (
      target_id, line.variant_id, 'ITEM', line.unit_price, new_price, clean_reason
    );
    changed := true;
  end loop;

  if next_shipping_fee is distinct from current_order.shipping_fee then
    clean_reason := nullif(btrim(coalesce(shipping_reason, '')), '');
    if clean_reason is null or char_length(clean_reason) > 500 then
      raise exception 'REASON_REQUIRED' using errcode = '22023';
    end if;
    insert into public.commerce_order_price_adjustments (
      order_id, variant_id, kind, original_amount, next_amount, reason
    ) values (
      target_id, null, 'SHIPPING', current_order.shipping_fee, next_shipping_fee, clean_reason
    );
    changed := true;
  end if;

  if not changed then
    raise exception 'NO_CHANGES' using errcode = '22023';
  end if;

  select coalesce(sum(subtotal), 0) into merchandise
  from public.commerce_order_items where order_id = target_id;
  payable := round(
    merchandise + next_shipping_fee
      - current_order.threshold_discount - current_order.coupon_discount,
    2
  );
  if merchandise < current_order.threshold_discount + current_order.coupon_discount then
    raise exception 'SUBTOTAL_BELOW_DISCOUNT' using errcode = 'PT409';
  end if;
  if payable <= 0 then
    raise exception 'TOTAL_NOT_POSITIVE' using errcode = 'PT409';
  end if;

  update public.commerce_orders
  set shipping_fee = next_shipping_fee,
      total = payable
  where id = target_id;
  return payable;
end;
$_$;

CREATE FUNCTION public.request_commerce_return(target_order uuid, request uuid, selected jsonb, reason_code text, explanation text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  customer text := auth.uid();
  target public.commerce_orders;
  new_request uuid;
  line record;
  item public.commerce_order_items;
  wanted integer;
  reserved integer;
  return_amount numeric;
  reserved_amount numeric;
  window_start timestamptz;
  window_setting text;
  window_days integer := 7;
  returnable integer;
begin
  if customer is null or customer = '' then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if request is null or jsonb_typeof(selected) is distinct from 'object' or selected = '{}'::jsonb
    or reason_code is null or reason_code not in ('DEFECTIVE', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'CHANGED_MIND', 'DAMAGED_IN_SHIPPING', 'OTHER')
    or char_length(explanation) > 2000 then
    raise exception 'Invalid return request' using errcode = '22023';
  end if;

  select * into target from public.commerce_orders
  where id = target_order and owner_id = customer for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;

  select r.id into new_request from public.commerce_returns r
  where r.order_id = target_order and r.request_id = request;
  if found then return new_request; end if;

  if lower(btrim(coalesce(commerce_private.storefront_value('afterSales.enabled'), ''))) in ('false', '0', 'off') then
    raise exception 'After-sales requests are disabled' using errcode = 'PT409';
  end if;

  window_setting := btrim(coalesce(commerce_private.storefront_value('afterSales.windowDays'), ''));
  if window_setting ~ '^[0-9]{1,3}(\.[0-9]+)?$' then
    if trunc(window_setting::numeric) between 1 and 365 then
      window_days := trunc(window_setting::numeric)::integer;
    end if;
  end if;

  window_start := case target.fulfillment_status
    when 'FULFILLED' then target.fulfilled_at
    when 'SHIPPED' then target.shipped_at
    when 'PARTIALLY_SHIPPED' then target.shipped_at
  end;
  if target.status <> 'PAID' or window_start is null
    or window_start + window_days * interval '24 hours' < clock_timestamp() then
    raise exception 'Order is outside the return window' using errcode = 'PT409';
  end if;

  insert into public.commerce_returns (order_id, request_id, reason, detail, currency)
  values (target_order, request, reason_code, nullif(btrim(explanation), ''), target.currency)
  returning id into new_request;

  for line in select key, value from jsonb_each(selected) loop
    if jsonb_typeof(line.value) <> 'number' or line.value::text !~ '^[1-9][0-9]{0,2}$' then
      raise exception 'Invalid return quantity' using errcode = '22023';
    end if;
    wanted := (line.value::text)::integer;
    select * into item from public.commerce_order_items i
    where i.order_id = target_order and i.variant_id = line.key::uuid
      and i.fulfillment_type = 'PHYSICAL' and i.return_policy = 'STANDARD';
    if not found then raise exception 'Item is not returnable' using errcode = 'PT409'; end if;

    select coalesce(sum(i.quantity), 0), coalesce(round(sum(i.amount), 2), 0) into reserved, reserved_amount from public.commerce_return_items i
    join public.commerce_returns r on r.id = i.return_id
    where i.order_id = target_order and i.variant_id = item.variant_id
      and r.status not in ('CANCELLED', 'REJECTED');
    returnable := case when target.fulfillment_status = 'PARTIALLY_SHIPPED'
      then least(item.quantity, coalesce(item.shipped_quantity, 0))
      else item.quantity end;
    if wanted > returnable - reserved then
      raise exception 'Return quantity exceeds the available quantity' using errcode = 'PT409';
    end if;

    return_amount := case when target.threshold_discount + target.coupon_discount > 0
      then commerce_private.threshold_return_amount(target_order, item.variant_id, target.threshold_discount + target.coupon_discount, reserved + wanted, reserved_amount)
      else item.unit_price * wanted end;
    insert into public.commerce_return_items (return_id, order_id, variant_id, quantity, sku, product_name, unit_price)
    values (new_request, target_order, item.variant_id, wanted, item.sku, item.product_name, return_amount / wanted);
  end loop;

  update public.commerce_returns set requested_amount = (
    select case when target.threshold_discount + target.coupon_discount > 0 then round(sum(i.amount), 2) else sum(i.amount) end
    from public.commerce_return_items i where i.return_id = new_request
  ) where id = new_request;
  insert into public.commerce_return_events (return_id, status) values (new_request, 'PENDING');
  return new_request;
end;
$_$;

CREATE FUNCTION public.resolve_gen3_admin_payment_review(target_order uuid, capture_provider text, capture_reference text, note text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if char_length(btrim(note)) > 1000 then raise invalid_parameter_value; end if;

  update public.payment_receipts r
  set reviewed_at = clock_timestamp(), reviewed_by = auth.uid(), review_note = nullif(btrim(note), '')
  where r.order_id = target_order and r.provider = capture_provider and r.provider_payment_id = capture_reference
    and r.disposition <> 'APPLIED' and r.reviewed_at is null;

  if not found then return false; end if;
  perform commerce_private.write_admin_audit(
    'PAYMENT_REVIEW_RESOLVED','PAYMENT','Order',target_order::text,target_order,
    'Payment exception reviewed');
  return true;
end;
$$;

CREATE FUNCTION public.set_commerce_order_archived(target_id uuid, archive_order boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;
  if archive_order is null then
    raise exception 'Archive state is required' using errcode = '22023';
  end if;

  update public.commerce_orders
  set archived_at = case
    when archive_order then coalesce(archived_at, statement_timestamp())
    else null
  end
  where id = target_id;
  return found;
end;
$$;

CREATE FUNCTION public.set_pending_order_payment_method(target_id uuid, method text, access_token text DEFAULT NULL::text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_order public.commerce_orders;
  customer_id text := auth.uid();
begin
  if method not in ('mock', 'stripe', 'paypal') then
    raise exception 'INVALID_METHOD' using errcode = '22023';
  end if;

  select * into current_order
  from public.commerce_orders where id = target_id for update;
  if not found or current_order.status <> 'PENDING_PAYMENT' then
    return false;
  end if;
  if customer_id is not null and customer_id <> '' and current_order.owner_id = customer_id then
    null;
  elsif access_token is not null
    and char_length(access_token) >= 16
    and current_order.guest_email is not null
    and current_order.guest_access_token = access_token then
    null;
  else
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  update public.commerce_orders
  set payment_method = method
  where id = target_id;
  return true;
end;
$$;

CREATE FUNCTION public.update_commerce_order_status(target_id uuid, next_status text, next_fulfillment text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  current_order public.commerce_orders;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Order administrator required' using errcode = '42501';
  end if;
  if next_status not in ('PENDING_PAYMENT', 'PAID', 'CANCELLED', 'EXPIRED') then
    raise exception 'INVALID_STATUS' using errcode = '22023';
  end if;
  if next_fulfillment not in (
    'UNFULFILLED', 'PARTIALLY_SHIPPED', 'SHIPPED', 'READY_FOR_PICKUP', 'FULFILLED'
  ) then
    raise exception 'INVALID_FULFILLMENT' using errcode = '22023';
  end if;

  select * into current_order
  from public.commerce_orders where id = target_id for update;
  if not found then raise exception 'Order not found' using errcode = 'P0002'; end if;
  if current_order.status = next_status
    and current_order.fulfillment_status = next_fulfillment then
    return true;
  end if;
  if current_order.status in ('CANCELLED', 'EXPIRED')
    and next_status not in ('CANCELLED', 'EXPIRED') then
    raise exception 'ORDER_CLOSED' using errcode = 'PT409';
  end if;

  if current_order.status in ('PENDING_PAYMENT', 'PAID')
    and next_status in ('CANCELLED', 'EXPIRED') then
    perform commerce_private.restore_order_stock(target_id);
  end if;

  update public.commerce_orders
  set status = next_status,
      fulfillment_status = next_fulfillment,
      paid_at = case
        when next_status = 'PAID' then coalesce(paid_at, now())
        else paid_at
      end,
      cancelled_at = case
        when next_status = 'CANCELLED' then coalesce(cancelled_at, now())
        else cancelled_at
      end,
      expired_at = case
        when next_status = 'EXPIRED' then coalesce(expired_at, now())
        else expired_at
      end,
      shipped_at = case
        when next_fulfillment in ('SHIPPED', 'PARTIALLY_SHIPPED') then coalesce(shipped_at, now())
        else shipped_at
      end,
      fulfilled_at = case
        when next_fulfillment = 'FULFILLED' then coalesce(fulfilled_at, now())
        else fulfilled_at
      end,
      pickup_ready_at = case
        when next_fulfillment = 'READY_FOR_PICKUP' then coalesce(pickup_ready_at, now())
        else pickup_ready_at
      end
  where id = target_id;

  if current_order.delivery_method = 'PICKUP' and next_fulfillment = 'FULFILLED' then
    update public.commerce_order_items
    set shipped_quantity = quantity
    where order_id = target_id and fulfillment_type = 'PHYSICAL';
  end if;

  return true;
end;
$$;

CREATE FUNCTION public.update_commerce_return(target_return uuid, action text, response_note text DEFAULT NULL::text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  target public.commerce_returns;
  parent_order uuid;
  new_status text;
  note_value text := nullif(btrim(response_note), '');
begin
  if char_length(note_value) > 2000 then raise exception 'Note is too long' using errcode = '22023'; end if;
  if action = 'CANCEL' then
    select r.order_id into parent_order from public.commerce_returns r
    join public.commerce_orders o on o.id = r.order_id
    where r.id = target_return and o.owner_id = auth.uid();
  else
    if not commerce_private.is_catalog_admin() then
      raise exception 'Return administrator required' using errcode = '42501';
    end if;
    select r.order_id into parent_order from public.commerce_returns r where r.id = target_return;
  end if;
  if parent_order is null then raise exception 'Return not found' using errcode = 'P0002'; end if;

  -- Request creation and status changes use the same order lock before changing quantities.
  perform id from public.commerce_orders where id = parent_order for update;
  select * into target from public.commerce_returns where id = target_return for update;
  new_status := case action
    when 'CANCEL' then 'CANCELLED'
    when 'APPROVE' then 'AWAITING_RETURN'
    when 'REJECT' then 'REJECTED'
    when 'RECEIVE' then 'RETURN_RECEIVED'
  end;
  if new_status is null then raise exception 'Invalid return action' using errcode = '22023'; end if;
  if target.status = new_status then return new_status; end if;
  if not (
    (action in ('APPROVE', 'REJECT') and target.status = 'PENDING')
    or (action = 'CANCEL' and target.status in ('PENDING', 'AWAITING_RETURN'))
    or (action = 'RECEIVE' and target.status = 'AWAITING_RETURN')
  ) then
    raise exception 'Return action is unavailable' using errcode = 'PT409';
  end if;
  if action = 'REJECT' and note_value is null then
    raise exception 'A rejection reason is required' using errcode = '22023';
  end if;
  update public.commerce_returns set status = new_status where id = target_return;
  insert into public.commerce_return_events (return_id, status, note)
  values (target_return, new_status, case when action = 'CANCEL' then null else note_value end);
  return new_status;
end;
$$;

CREATE FUNCTION commerce_private.assign_commerce_return_number() returns trigger
  language plpgsql
  set search_path to ''
as $$
declare
  parent_number text;
  next_seq integer;
begin
  select o.order_number into parent_number
  from public.commerce_orders o
  where o.id = new.order_id
  for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  select coalesce(max(split_part(r.return_number, '-R', 2)::integer), 0) + 1
  into next_seq
  from public.commerce_returns r
  where r.order_id = new.order_id;

  new.return_number := parent_number || '-R' || next_seq;
  return new;
end;
$$;
