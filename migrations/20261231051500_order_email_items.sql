CREATE OR REPLACE FUNCTION public.claim_gen3_order_email() RETURNS jsonb
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO ''
    AS $$
  with next_job as (
    select j.notification_id from public.order_email_jobs j
    where j.state = 'QUEUED' and commerce_private.order_mail_enabled(j.email_status)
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
        'name', i.product_name, 'quantity', i.quantity,
        'unitPrice', i.unit_price, 'subtotal', i.subtotal
      ) order by i.product_slug, i.variant_id)
      from public.commerce_order_items i where i.order_id = o.id
    ), '[]'::jsonb),
    'email', case when n.owner_id is null then o.guest_email else u.email end, 'language', p.preferred_language,
    'trackingNumber', o.tracking_number, 'carrier', o.carrier
  )
  from claimed c join public.customer_notifications n on n.id = c.notification_id
  join public.commerce_orders o on o.id = n.order_id
  left join auth."user" u on u.id = n.owner_id
  left join public.customer_preferences p on p.owner_id = n.owner_id;
$$;
