-- Local integration check. Requires a non-admin member and a catalog variant.
-- All settings, orders, role changes and ledger entries are rolled back.
begin;
do $$
declare
  promoter text;
  invite text;
  promoter_email text;
  variant uuid;
  test_order uuid;
  scenario text;
  earned numeric;
  start_balance numeric;
begin
  select u.id into strict promoter from auth."user" u
  where not exists(select 1 from public.catalog_admins a where a.user_id=u.id)
    and not exists(select 1 from public.referrer_balances b where b.user_id=u.id and b.currency<>'USD')
  limit 1;
  invite := commerce_private.ensure_invite_code(promoter);
  select email into promoter_email from auth."user" where id=promoter;
  select id into strict variant from public.catalog_variants limit 1;
  select coalesce((select available from public.referrer_balances where user_id=promoter),0) into start_balance;
  insert into public.storefront_config(key,value) values
    ('referral_commission_enabled','true'),('referral_commission_rate','0.05')
    on conflict(key) do update set value=excluded.value;
  foreach scenario in array array['customer','affiliate','demoted','self','admin','admin_demoted'] loop
    insert into public.storefront_roles(user_id,role)
    values(promoter,case when scenario='customer' then 'customer' else 'affiliate' end)
    on conflict(user_id) do update set role=excluded.role;
    if scenario in ('admin','admin_demoted') then
      delete from public.storefront_roles where user_id=promoter;
      insert into public.catalog_admins(user_id) values(promoter);
    end if;
    if commerce_private.guest_referral_code(invite,upper(promoter_email)) is not null
      or commerce_private.guest_referral_code(invite,'test-'||gen_random_uuid()||'@example.com')
        is distinct from (case when scenario<>'customer' then invite end) then
      raise exception 'Unexpected guest attribution for %',scenario;
    end if;
    insert into public.commerce_orders(idempotency_key, currency, total, owner_id,referrer_user_id)
      values(gen_random_uuid(),'USD',100,case when scenario='self' then promoter end,promoter)
      returning id into test_order;
    insert into public.commerce_order_items(order_id,variant_id,product_slug,product_name,sku,attributes,quantity,unit_price)
      values(test_order,variant,'referral-check-'||test_order,'{}','test','{}',1,100);
    if scenario='admin_demoted' then
      delete from public.catalog_admins where user_id=promoter;
    elsif scenario='demoted' then
      update public.storefront_roles set role='customer' where user_id=promoter;
    end if;
    for i in 1..2 loop
      if public.record_order_payment(test_order,'mock',test_order::text,test_order::text,100,'USD') <> 'APPLIED' then
        raise exception 'Payment failed for %',scenario;
      end if;
    end loop;
    select coalesce(sum(amount),0) into earned from public.commission_transactions where order_id=test_order;
    if earned <> (case when scenario in ('affiliate','admin') then 5 else 0 end) then
      raise exception 'Unexpected commission for %: %',scenario,earned;
    end if;
    if scenario='admin' then
      delete from public.catalog_admins where user_id=promoter;
    end if;
  end loop;
  if (select available from public.referrer_balances where user_id=promoter) is distinct from start_balance+10 then
    raise exception 'Incorrect commission balance';
  end if;
end;
$$;
rollback;
