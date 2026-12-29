-- Run with psql -v ON_ERROR_STOP=1 against the local sample store only.
-- Requires a single-item member mock order with current shipping rates.
begin;
do $test$
declare
  sample public.commerce_orders%rowtype;
  sku_id uuid;
  initial_stock integer;
  request_id uuid := gen_random_uuid();
  selection jsonb;
  placed uuid;
  retried uuid;
begin
  select o.* into strict sample from public.commerce_orders o
  join public.commerce_order_items i on i.order_id = o.id
  where o.owner_id is not null and o.payment_method = 'mock'
    and o.delivery_method = 'SHIPPING' and i.quantity = 1
    and (select count(*) from public.commerce_order_items where order_id = o.id) = 1
  order by o.created_at desc limit 1;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',sample.owner_id)::text,true);
  select variant_id into strict sku_id from public.commerce_order_items where order_id = sample.id;
  select stock into strict initial_stock from public.catalog_variants where id = sku_id for update;
  insert into public.cart_items(owner_id,variant_id,quantity) values(sample.owner_id,sku_id,2)
    on conflict(owner_id,variant_id) do update set quantity = 2;
  selection := jsonb_build_object('__buy_now',1,sku_id::text,1);
  placed := public.checkout_selected_shipping_cart(request_id,selection,sample.shipping_address,'{}',sample.shipping_fee,'mock',sample.billing_address);
  retried := public.checkout_selected_shipping_cart(request_id,selection,sample.shipping_address,'{}',sample.shipping_fee,'mock',sample.billing_address);
  if placed is null or placed is distinct from retried
    or (select stock from public.catalog_variants where id=sku_id) is distinct from initial_stock-1
    or (select quantity from public.cart_items where owner_id=sample.owner_id and variant_id=sku_id) is distinct from 2
    or (select quantity from public.commerce_order_items where order_id=placed) is distinct from 1 then
    raise exception 'Independent checkout or retry changed cart, order or inventory unexpectedly';
  end if;
end;
$test$;
rollback;
