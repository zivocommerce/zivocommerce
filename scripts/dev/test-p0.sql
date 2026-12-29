-- Local sample store only. Run with psql -v ON_ERROR_STOP=1 as postgres.
-- Fixtures and simulated checkout effects never commit.
begin;
set local lock_timeout='4s';
do $test$
declare
  buyer text := gen_random_uuid()::text;
  other text := gen_random_uuid()::text;
  admin_id text := (select user_id from catalog_admins limit 1);
  product text := gen_random_uuid()::text;
  variant uuid := gen_random_uuid();
  lines jsonb := jsonb_build_object(variant::text,1);
  pickup uuid := (select id from pickup_points where is_active limit 1);
  contact jsonb := '{"firstName":"Test","lastName":"Buyer","phone":"2025550142"}';
  spare uuid := gen_random_uuid();
  address_id uuid := gen_random_uuid();
  original uuid;
  pending uuid;
  returned uuid;
  receipt text := gen_random_uuid()::text;
begin
  insert into auth."user"(id,name,email,"emailVerified")
    select x,'P0',x||'@example.test',true from unnest(array[buyer,other]) x;
  insert into customer_addresses(id,owner_id,fields) values(address_id,buyer,
    '{"firstName":"Test","lastName":"Buyer","country":"US","province":"WA","city":"Seattle","addressLine1":"100 Test St","postalCode":"98101","phoneNumber":"2025550142"}');
  insert into catalog_products(slug,name,is_published) values(product,'{"en":"Original"}',true);
  insert into catalog_variants(id,product_slug,sku,price,stock) values(variant,product,product,10,5);
  insert into commerce_orders(owner_id,idempotency_key,currency,total,status,paid_at,fulfillment_status,fulfilled_at)
    values(buyer,gen_random_uuid(),'USD',10,'PAID',now(),'FULFILLED',now()) returning id into original;
  insert into commerce_order_items(order_id,variant_id,product_slug,product_name,sku,attributes,quantity,unit_price,fulfillment_type)
    values(original,variant,product,'{"en":"Original"}',product,'{}',1,10,'PHYSICAL');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  set local role authenticated;
  returned := request_commerce_return(original,gen_random_uuid(),lines,'DEFECTIVE');
  insert into cart_items(variant_id,quantity) values(variant,1);
  if not exists(select from customer_addresses where id=address_id)
    or not exists(select from commerce_orders where id=original)
    or not exists(select from commerce_order_items where order_id=original)
    or not exists(select from commerce_returns where id=returned)
    or not exists(select from commerce_return_items where return_id=returned)
    or not exists(select from commerce_return_events where return_id=returned)
    then raise exception 'Owner cannot see own data'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other)::text,true);
  if exists(select from customer_addresses where id=address_id)
    or exists(select from cart_items where variant_id=variant)
    or exists(select from commerce_orders where id=original)
    or exists(select from commerce_order_items where order_id=original)
    or exists(select from commerce_returns where id=returned)
    or exists(select from commerce_return_items where return_id=returned)
    or exists(select from commerce_return_events where return_id=returned)
    or exists(select from read_owned_order_for_payment(original))
    then raise exception 'Cross-account data visible'; end if;
  begin
    perform save_customer_address(address_id,'{}',true,true);
    raise exception 'Cross-account address update';
  exception when no_data_found then null; end;
  delete from customer_addresses where id=address_id;
  if found then raise exception 'Cross-account address deletion'; end if;
  begin
    perform update_commerce_return(returned,'CANCEL');
    raise exception 'Cross-account cancellation';
  exception when no_data_found then null; end;
  begin
    perform request_commerce_return(original,gen_random_uuid(),lines,'DEFECTIVE');
    raise exception 'Cross-account request';
  exception when no_data_found then null; end;
  reset role;
  raise notice 'PASS member isolation';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  update catalog_products set is_published=false where slug=product;
  begin
    perform checkout_selected_pickup_cart(gen_random_uuid(),lines,pickup,contact,'mock',null);
    raise exception 'Unpublished item bought';
  exception when invalid_parameter_value then
    if sqlerrm<>'Cart contains an unavailable item' then raise; end if;
  end;
  update catalog_products set is_published=true,name='{"en":"Updated"}' where slug=product;
  update catalog_variants set price=14 where id=variant;
  pending := checkout_selected_pickup_cart(gen_random_uuid(),lines,(select id from pickup_points where is_active limit 1),
    '{"firstName":"Test","lastName":"Buyer","phone":"2025550142"}','mock',null);
  if not exists(select from commerce_orders where id=pending and total=14) then raise exception 'Stale price'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other)::text,true);
  set local role authenticated;
  if cancel_pending_order(pending) then raise exception 'Cross-account cancellation of pending order'; end if;
  reset role;
  if record_order_payment(pending,'mock',receipt,receipt,10,'USD')<>'REVIEW_AMOUNT_MISMATCH'
    then raise exception 'Stale payment accepted'; end if;
  update commerce_orders set payment_due_at=now()-interval '1 minute' where id=pending;
  receipt := gen_random_uuid()::text;
  if record_order_payment(pending,'mock',receipt,receipt,14,'USD')<>'REVIEW_ORDER_CLOSED'
    then raise exception 'Overdue payment accepted'; end if;
  if not expire_pending_order(pending) then raise exception 'Expiration failed'; end if;
  if expire_pending_order(pending) then raise exception 'Expired twice'; end if;
  receipt := gen_random_uuid()::text;
  if record_order_payment(pending,'mock',receipt,receipt,14,'USD')<>'REVIEW_ORDER_CLOSED'
    or (select stock from catalog_variants where id=variant)<>5 then raise exception 'Late payment or inventory'; end if;
  raise notice 'PASS repricing, payment mismatch, expiry and stock';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  insert into catalog_variants(id,product_slug,sku,price,stock) values(spare,product,spare::text,12,1);
  insert into cart_items(owner_id,variant_id,quantity) values(buyer,spare,1),(buyer,variant,1);
  delete from catalog_variants where id=spare;
  if exists(select from cart_items where variant_id=spare) then raise exception 'Deleted SKU left in cart'; end if;
  perform archive_catalog_product(product);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  begin
    perform checkout_selected_pickup_cart(gen_random_uuid(),lines,pickup,contact,'mock',null);
    raise exception 'Archived item bought';
  exception when invalid_parameter_value then
    if sqlerrm not in ('Cart contains an unavailable item','Cart is empty') then raise; end if;
  end;
  if not exists(select from commerce_order_items where order_id=original and unit_price=10 and product_name->>'en'='Original')
    or exists(select from catalog_variants where id=variant and is_active) then raise exception 'Archive or snapshot'; end if;
  begin
    delete from catalog_variants where id=variant;
    raise exception 'Historical SKU deleted';
  exception when foreign_key_violation then null; end;
  raise notice 'PASS archive and historical order snapshot';
end;
$test$;
rollback;
