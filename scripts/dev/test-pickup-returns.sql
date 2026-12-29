-- Local Zivo Devices sample store only. Run with psql -v ON_ERROR_STOP=1.
begin;
do $test$
declare
  buyer text := (select owner_id from commerce_orders where owner_id is not null and owner_id not in (select user_id from catalog_admins) limit 1);
  admin_id text := (select user_id from catalog_admins limit 1);
  buds uuid := (select id from catalog_variants where sku='VC-BUDS-GRAPHITE');
  lamp uuid := (select id from catalog_variants where sku='OT-LAMP');
  point uuid := (select id from pickup_points where is_active limit 1);
  contact jsonb := '{"firstName":"Test","lastName":"Pickup","phone":"2025550123"}';
  code1 text := upper(gen_random_uuid()::text);
  lines jsonb := jsonb_build_object(buds::text,2,lamp::text,1);
  oid uuid;
  rid uuid;
  paid numeric;
  part numeric;
  returned numeric := 0;
  item uuid;
  scenario text;
  expected text;
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  insert into catalog_coupons(code,name,type,value,audience,start_date,end_date,usage_limit,per_user_limit,stackable_with_threshold,min_order_amount)
  values(code1,'{"en":"Regression"}','PERCENTAGE',10,'PUBLIC',now()-interval '1 day',now()+interval '1 day',2,1,true,337);
  insert into cart_items(owner_id,variant_id,quantity) values(buyer,buds,2),(buyer,lamp,1)
  on conflict(owner_id,variant_id) do update set quantity=excluded.quantity;
  -- Every rejected checkout must leave this same cart usable.
  foreach scenario in array array['minimum','expired','limit','inactive'] loop
    update catalog_coupons set
      min_order_amount=case when scenario='minimum' then 337.01 else 337 end,
      end_date=case when scenario='expired' then now()-interval '1 hour' else now()+interval '1 day' end,
      usage_count=case when scenario='limit' then 2 else 0 end,
      is_active=scenario<>'inactive'
    where code=code1;
    expected := case scenario when 'minimum' then 'COUPON_MIN_ORDER'
      when 'expired' then 'COUPON_EXPIRED' when 'limit' then 'COUPON_EXHAUSTED'
      else 'COUPON_INACTIVE' end;
    begin
      perform checkout_cart_with_coupon(gen_random_uuid(),lines,code1,point_id=>point,contact=>contact,pay_method=>'mock');
      raise exception 'Unexpected coupon success %',scenario;
    exception when sqlstate 'PT400' then
      if sqlerrm<>expected then raise; end if;
    end;
  end loop;
  update catalog_coupons set is_active=true where code=code1;
  update catalog_variants set sold_individually=true where id=buds;
  begin
    perform checkout_selected_pickup_cart(gen_random_uuid(),lines,point,contact,'mock',null);
    raise exception 'Individual limit ignored';
  exception when sqlstate '22023' then
    if sqlerrm<>'Cart contains an unavailable item' then raise; end if;
  end;
  update catalog_variants set sold_individually=false where id=buds;
  -- Roll back this successful non-stackable checkout before testing stacking.
  begin
    update catalog_coupons set stackable_with_threshold=false where code=code1;
    oid := checkout_cart_with_coupon(gen_random_uuid(),lines,code1,point_id=>point,contact=>contact,pay_method=>'mock');
    if not exists(select 1 from commerce_orders where id=oid and threshold_discount=0
      and coupon_discount=33.70 and total=303.30) then raise exception 'Non-stackable total incorrect'; end if;
    raise exception 'Reset fixture' using errcode='Z0001';
  exception when sqlstate 'Z0001' then null;
  end;
  oid := checkout_cart_with_coupon(gen_random_uuid(),lines,code1,point_id=>point,contact=>contact,pay_method=>'mock');
  select total into strict paid from commerce_orders where id=oid and delivery_method='PICKUP'
    and shipping_fee=0 and threshold_discount=30 and coupon_discount=30.70;
  if paid<>276.30 then raise exception 'Unexpected total %',paid; end if;
  begin
    perform checkout_cart_with_coupon(gen_random_uuid(),jsonb_build_object('__buy_now',1,buds::text,3),code1,point_id=>point,contact=>contact,pay_method=>'mock');
    raise exception 'Coupon reused';
  exception when sqlstate 'PT400' then
    if sqlerrm<>'COUPON_USER_LIMIT' then raise; end if;
  end;
  perform record_order_payment(oid,'mock',oid::text,oid::text,paid,'USD');
  perform record_order_payment(oid,'mock',oid::text,oid::text,paid,'USD');
  if (select count(*) from payment_receipts where order_id=oid)<>1 then raise exception 'Duplicate payment'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  perform fulfill_commerce_order(oid,'READY_FOR_PICKUP',null,null);
  perform fulfill_commerce_order(oid,'COMPLETE',null,null);
  if exists(select 1 from commerce_order_items where order_id=oid and shipped_quantity<>quantity) then raise exception 'Pickup incomplete'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  foreach item in array array[buds,lamp,buds] loop
    rid := request_commerce_return(oid,gen_random_uuid(),jsonb_build_object(item::text,1),'DEFECTIVE');
    select requested_amount into strict part from commerce_returns where id=rid;
    raise notice 'Partial return %',part;
    returned := returned+part;
  end loop;
  if returned<>paid then raise exception 'Returns % differ from paid %',returned,paid; end if;
  begin
    perform request_commerce_return(oid,gen_random_uuid(),jsonb_build_object(buds::text,1),'DEFECTIVE');
    raise exception 'Excess return accepted';
  exception when sqlstate 'PT409' then
    if sqlerrm not like 'Return quantity exceeds%' then raise; end if;
  end;
end;
$test$;
rollback;
