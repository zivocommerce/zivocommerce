-- Local sample store only. Run as postgres via psql -v ON_ERROR_STOP=1.
begin;
set local lock_timeout='4s';
do $test$
declare
  buyer text := gen_random_uuid()::text;
  other text := gen_random_uuid()::text;
  admin_id text := (select user_id from catalog_admins limit 1);
  addr jsonb := '{"firstName":"Test","lastName":"Buyer","country":"US","province":"WA","city":"Seattle","addressLine1":"100 Test St","postalCode":"98101","phoneNumber":"2025550142"}';
  home uuid;
  work uuid;
  ticket uuid := gen_random_uuid();
  reply uuid := gen_random_uuid();
  attachment text;
  send uuid := gen_random_uuid();
  note uuid;
  prefix text := upper(left(gen_random_uuid()::text,8));
  offers jsonb;
  product jsonb := jsonb_build_object('slug',lower(prefix),'name','{"en":"P1"}'::jsonb,'has_variants',true,'is_published',true);
  variants jsonb := jsonb_build_array(jsonb_build_object('sku',prefix||'A','price',99.99,'stock',12),jsonb_build_object('sku',prefix||'B','price',110,'stock',8));
  ids uuid[];
  tpl uuid := gen_random_uuid();
  oid uuid := gen_random_uuid();
  placed uuid;
  currency_code text;
  selected jsonb;
begin
  insert into auth."user"(id,name,email,"emailVerified")
    select x,'P1',x||'@example.test',true from unnest(array[buyer,other]) x;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  set local role authenticated;
  home := save_customer_address(null,addr,true,true);
  work := save_customer_address(null,addr||'{"addressLine1":"200 Test St"}',true,false);
  if not exists(select from customer_addresses where id=home and is_default_billing and not is_default_shipping)
    or not exists(select from customer_addresses where id=work and is_default_shipping and not is_default_billing) then raise exception 'Default address switch'; end if;
  perform save_customer_address(work,addr,false,true);
  perform save_customer_address(home,addr,true,false);
  for i in 1..16 loop perform save_customer_address(null,addr,false,false); end loop;
  begin
    perform save_customer_address(null,addr,true,true);
    raise exception 'Address cap';
  exception when check_violation then
    if sqlerrm <> 'Address limit reached' then raise; end if;
  end;
  if not exists(select from customer_addresses where id=home and is_default_shipping)
    or not exists(select from customer_addresses where id=work and is_default_billing) then raise exception 'Failed save changed defaults'; end if;
  delete from customer_addresses where id=work;
  if (select count(*) from customer_addresses)<>17 then raise exception 'Address deletion'; end if;
  raise notice 'PASS address defaults, 18-address cap and failed-save rollback';
  attachment := prepare_gen3_support_attachment(ticket,'png');
  perform create_gen3_support_ticket(ticket,null,'OTHER','Test subject','Test message',null,array[attachment]);
  perform create_gen3_support_ticket(ticket,null,'OTHER','Test subject','Test message',null,array[attachment]);
  if (select count(*) from support_ticket_messages where ticket_id=ticket)<>1 then raise exception 'Duplicate ticket'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  for i in 1..2 loop
    perform reply_gen3_support_ticket(ticket,reply,'Reply','{}',true);
    perform send_admin_notification(send,buyer,null,'SYSTEM','P1','Test','/orders');
  end loop;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other)::text,true);
  if exists(select from support_tickets where id=ticket) or exists(select from customer_notifications where send_id=send)
    then raise exception 'Wrong recipient'; end if;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  select id into strict note from customer_notifications where send_id=send;
  perform mark_customer_notifications_read(note,null);
  if not exists(select from customer_notifications where id=note and read_at is not null)
    or not exists(select from support_tickets where id=ticket and status='WAITING_USER') then raise exception 'Inbox or ticket state'; end if;
  perform reply_gen3_support_ticket(ticket,gen_random_uuid(),'Thanks','{}',false);
  if (select count(*) from support_ticket_messages where ticket_id=ticket)<>3 then raise exception 'Wrong message count'; end if;
  perform set_gen3_support_ticket_status(ticket,'CLOSED',false);
  begin
    perform reply_gen3_support_ticket(ticket,gen_random_uuid(),'Closed','{}',false);
    raise exception 'Closed ticket accepted reply';
  exception when check_violation then if sqlerrm<>'Ticket is closed' then raise; end if; end;
  raise notice 'PASS support thread, attachment grant, inbox, retries and close';
  reset role;
  insert into catalog_coupons(code,name,type,value,audience,allowed_owners,start_date,end_date)
    select prefix||kind,'{"en":"P1"}','PERCENTAGE',10,kind,
      case when kind='ASSIGNED' then array[buyer] else '{}'::text[] end,now()-interval '2 days',now()+interval '1 day'
    from unnest(array['PUBLIC','ASSIGNED','FIRST_ORDER']) kind;
  offers := list_my_catalog_coupons();
  if not (offers->'personal' @> jsonb_build_array(jsonb_build_object('code',prefix||'ASSIGNED')))
    or not (offers->'shared' @> jsonb_build_array(jsonb_build_object('code',prefix||'FIRST_ORDER'),jsonb_build_object('code',prefix||'PUBLIC'))) then raise exception 'Missing eligible coupons'; end if;
  update catalog_coupons set end_date=now()-interval '1 day' where code=prefix||'PUBLIC';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other)::text,true);
  offers := list_my_catalog_coupons();
  if offers::text like '%'||prefix||'ASSIGNED%' or offers::text like '%'||prefix||'PUBLIC%' then raise exception 'Coupon audience or expiry'; end if;
  insert into commerce_orders(id,owner_id,idempotency_key,currency,total,status,paid_at)
    values(oid,buyer,gen_random_uuid(),'USD',209.99,'PAID',now());
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  if list_my_catalog_coupons()::text like '%'||prefix||'FIRST_ORDER%' then raise exception 'First order coupon still visible'; end if;
  raise notice 'PASS coupon eligibility and expiry';
  perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id)::text,true);
  set local role authenticated;
  ids := save_catalog_product('create',product,variants);
  variants := jsonb_set(variants,'{0,id}',to_jsonb(ids[1]));
  variants := jsonb_set(variants,'{1,id}',to_jsonb(ids[2]));
  variants := jsonb_set(variants,'{0,price}','100');
  if save_catalog_product('update',product,variants)<>ids then raise exception 'SKU identities'; end if;
  insert into shipping_templates(id,name,type,config) values(tpl,prefix,'fixed',
    '{"US":{"options":[{"name":"Basic","basePrice":12,"freeShippingAmount":200},{"name":"Express","basePrice":28}]},"JP":{"basePrice":15}}');
  if assign_shipping_template(ids,tpl)<>2 then raise exception 'Batch assignment'; end if;
  reset role;
  insert into commerce_order_items(order_id,variant_id,product_slug,product_name,sku,attributes,quantity,unit_price,fulfillment_type)
    select oid,id,product_slug,product->'name',sku,'{}',1,price,'PHYSICAL' from catalog_variants where id=any(ids);
  if (select sum(subtotal) from commerce_order_items where order_id=oid)<>210 then raise exception 'SKU pricing'; end if;
  raise notice 'PASS create, edit and assign 2 SKUs';
  if (commerce_private.quote_order_shipping(oid,'JP','{}')->>'total')::numeric<>15
    or (commerce_private.quote_order_shipping(oid,'US',jsonb_build_object(tpl::text,1))->>'total')::numeric<>28 then raise exception 'Regional rates'; end if;
  begin
    perform commerce_private.quote_order_shipping(oid,'CA','{}');
    raise exception 'Uncovered destination accepted';
  exception when invalid_parameter_value then if sqlerrm<>'Shipping template does not cover this country' then raise; end if; end;
  if (commerce_private.quote_order_shipping(oid,'US','{}')->>'total')::numeric<>0 then raise exception 'Combined threshold'; end if;
  update shipping_settings set shipping_enabled=true,allowed_countries=array['US'];
  insert into storefront_config(key,value) values ('checkout.guest.enabled','true')
    on conflict(key) do update set value=excluded.value;
  selected := jsonb_build_object(ids[1]::text,1,ids[2]::text,1);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer)::text,true);
  insert into cart_items(owner_id,variant_id,quantity) select buyer,x,1 from unnest(ids) x;
  begin
    perform checkout_guest_cart(gen_random_uuid(),'p1@example.test',selected,addr||'{"country":"JP"}','{}',15,pay_method=>'mock');
    raise exception 'Guest country restriction missing';
  exception when invalid_parameter_value then if sqlerrm<>'Shipping is unavailable for this country' then raise; end if; end;
  begin
    perform checkout_selected_shipping_cart(gen_random_uuid(),selected,addr||'{"country":"JP"}','{}',15,'mock',null);
    raise exception 'Member country restriction missing';
  exception when invalid_parameter_value then if sqlerrm<>'Shipping is unavailable for this country' then raise; end if; end;
  raise notice 'PASS shipping thresholds, express option and country restrictions';
  foreach currency_code in array array['EUR','HKD','USD'] loop
    insert into storefront_config(key,value) values('store.currency',currency_code)
      on conflict(key) do update set value=excluded.value;
    placed := (checkout_guest_cart(gen_random_uuid(),'p1@example.test',selected,addr,'{}',0,pay_method=>'mock')->>'orderId')::uuid;
    if not exists(select from commerce_orders where id=placed and currency=currency_code and shipping_fee=0 and total=210) then raise exception 'Guest price or currency %',currency_code; end if;
    placed := checkout_selected_shipping_cart(gen_random_uuid(),selected,addr,'{}',0,'mock',null);
    if not exists(select from commerce_orders where id=placed and currency=currency_code and shipping_fee=0 and total=210) then raise exception 'Member price or currency %',currency_code; end if;
    insert into cart_items(owner_id,variant_id,quantity) select buyer,x,1 from unnest(ids) x;
  end loop;
  if not exists(select from commerce_orders where id=oid and currency='USD') then raise exception 'Historical currency changed'; end if;
  raise notice 'PASS guest and member EUR/HKD/USD orders';
end;
$test$;
rollback;
