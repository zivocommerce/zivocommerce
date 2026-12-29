-- Customer addresses, referrals, roles, and account mail limits.

set check_function_bodies = false;

CREATE FUNCTION commerce_private.ensure_invite_code(member_id text) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare result text;
begin
  loop
    select code into result from public.referral_codes where user_id = member_id;
    if found then return result; end if;
    insert into public.referral_codes(user_id,code)
      values (member_id, left(replace(gen_random_uuid()::text,'-',''),8))
      on conflict do nothing returning code into result;
    if found then return result; end if;
  end loop;
end;
$$;

CREATE FUNCTION commerce_private.guest_referral_code(invite text, buyer_email text) RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select c.code from public.referral_codes c
  join auth."user" u on u.id=c.user_id
  where c.code=invite and lower(u.email)<>lower(btrim(buyer_email))
    and c.user_id is distinct from auth.uid()
    and commerce_private.has_affiliate_access(c.user_id);
$$;

CREATE FUNCTION commerce_private.has_affiliate_access(member_id text) RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.catalog_admins where user_id=member_id)
      or exists (select 1 from public.storefront_roles where user_id=member_id and role='affiliate');
$$;

CREATE FUNCTION commerce_private.issue_referral_commission(target_id uuid) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  target public.commerce_orders;
  enabled text;
  global_rate numeric;
  amount numeric;
begin
  select * into target from public.commerce_orders where id = target_id;
  if not found or target.referrer_user_id is null or target.referrer_user_id = target.owner_id then
    return;
  end if;
  if exists (select 1 from public.commission_transactions where order_id = target_id) then
    return;
  end if;
  select value into enabled from public.storefront_config where key = 'referral_commission_enabled';
  if coalesce(enabled, 'false') <> 'true' then return; end if;
  if not commerce_private.has_affiliate_access(target.referrer_user_id) then return; end if;
  select coalesce(nullif(value, '')::numeric, 0.05) into global_rate
  from public.storefront_config where key = 'referral_commission_rate';
  global_rate := coalesce(global_rate, 0.05);
  if global_rate < 0 or global_rate > 1 then return; end if;

  select coalesce(sum(round(i.subtotal * coalesce(s.referral_commission_rate, global_rate), 2)), 0)
  into amount
  from public.commerce_order_items i
  left join public.catalog_product_settings s on s.product_slug = i.product_slug
  where i.order_id = target_id
    and coalesce(s.referral_commission_excluded, false) = false
    and coalesce(s.referral_commission_rate, global_rate) between 0 and 1;
  if amount <= 0 then return; end if;

  insert into public.commission_transactions (
    order_id, referrer_id, buyer_id, amount, order_total, currency
  ) values (target_id, target.referrer_user_id, target.owner_id, amount, target.total, target.currency);
  insert into public.referrer_balances (user_id, currency, available, lifetime)
  values (target.referrer_user_id, target.currency, amount, amount)
  on conflict (user_id) do update set
    available = public.referrer_balances.available + excluded.available,
    lifetime = public.referrer_balances.lifetime + excluded.lifetime
  where public.referrer_balances.currency = excluded.currency;
end;
$$;

CREATE FUNCTION commerce_private.notify_customer_order_change() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if new.owner_id is null and nullif(btrim(new.guest_email),'') is null then return new; end if;
  if new.status is distinct from old.status and new.status in ('PAID', 'CANCELLED', 'EXPIRED') then
    insert into public.customer_notifications (owner_id, order_id, event)
    values (new.owner_id, new.id, new.status) on conflict (order_id, event) do nothing;
  end if;
  if new.fulfillment_status is distinct from old.fulfillment_status
    and new.fulfillment_status in ('PARTIALLY_SHIPPED', 'SHIPPED', 'READY_FOR_PICKUP', 'FULFILLED') then
    insert into public.customer_notifications (owner_id, order_id, event)
    values (new.owner_id, new.id, new.fulfillment_status) on conflict (order_id, event) do nothing;
  end if;
  return new;
end;
$$;

CREATE FUNCTION public.begin_verification_return(address text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare handle uuid;
begin
  delete from public.verification_returns where expires_at<=now();
  insert into public.verification_returns(recipient)
  values(sha256(convert_to(lower(btrim(address)), 'UTF8'))) returning receipt into handle;
  return handle;
end;
$$;

CREATE FUNCTION public.check_verification_return(handle uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists(
    select 1 from public.verification_returns r
    join auth."user" u on sha256(convert_to(lower(u.email),'UTF8'))=r.recipient
    where r.receipt=handle and r.expires_at>now() and u."emailVerified"
  );
$$;

CREATE FUNCTION public.ensure_my_referral_code() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if nullif(auth.uid(),'') is null then raise insufficient_privilege; end if;
  return commerce_private.ensure_invite_code(auth.uid());
end;
$$;

CREATE FUNCTION public.get_storefront_admin_user_ids(user_ids text[]) RETURNS TABLE(user_id text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if user_ids is null or cardinality(user_ids) > 100 then raise invalid_parameter_value; end if;

  return query
    select a.user_id from public.catalog_admins a
    where a.user_id = any(user_ids);
end;
$$;

CREATE FUNCTION public.is_storefront_affiliate() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select commerce_private.has_affiliate_access(auth.uid());
$$;

CREATE FUNCTION public.list_referral_admin() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  return jsonb_build_object(
    'balances', coalesce((
      select jsonb_agg(jsonb_build_object(
        'userId', b.user_id, 'currency', b.currency, 'available', b.available,
        'pending', b.pending, 'lifetime', b.lifetime
      ))
      from public.referrer_balances b
    ), '[]'::jsonb),
    'transactions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'orderId', t.order_id, 'referrerId', t.referrer_id, 'buyerId', t.buyer_id,
        'amount', t.amount, 'orderTotal', t.order_total, 'currency', t.currency, 'createdAt', t.created_at
      ) order by t.created_at desc)
      from public.commission_transactions t
    ), '[]'::jsonb),
    'payouts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'ownerId', p.owner_id, 'amount', p.amount, 'currency', p.currency,
        'method', p.method, 'details', p.details, 'status', p.status, 'note', p.note,
        'rejectReason', p.reject_reason, 'createdAt', p.created_at
      ) order by p.created_at desc)
      from public.payout_requests p
    ), '[]'::jsonb)
  );
end;
$$;

CREATE FUNCTION public.mark_customer_notifications_read(target_id uuid DEFAULT NULL::uuid, through timestamp with time zone DEFAULT NULL::timestamp with time zone) RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  customer text := auth.uid();
  marked_at timestamptz := statement_timestamp();
begin
  if customer is null or customer = '' then raise insufficient_privilege; end if;
  if (target_id is null) = (through is null) then raise invalid_parameter_value; end if;

  if target_id is not null then
    update public.customer_notifications
    set read_at = coalesce(read_at, marked_at)
    where owner_id = customer and id = target_id
    returning read_at into marked_at;
    return marked_at;
  end if;

  update public.customer_notifications
  set read_at = marked_at
  where owner_id = customer and read_at is null and created_at <= through;
  return marked_at;
end;
$$;

CREATE FUNCTION public.my_referral_account() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  actor text := auth.uid();
  code text;
  balance public.referrer_balances;
begin
  if not public.is_storefront_affiliate() then raise exception 'Affiliate role required' using errcode = '42501'; end if;
  select c.code into code from public.referral_codes c where c.user_id = actor;
  select * into balance from public.referrer_balances where user_id = actor;
  return jsonb_build_object(
    'code', code,
    'currency', coalesce(balance.currency, 'USD'),
    'available', coalesce(balance.available, 0),
    'pending', coalesce(balance.pending, 0),
    'lifetime', coalesce(balance.lifetime, 0),
    'transactions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', t.id, 'orderId', t.order_id, 'amount', t.amount, 'currency', t.currency, 'createdAt', t.created_at
      ) order by t.created_at desc)
      from public.commission_transactions t where t.referrer_id = actor
    ), '[]'::jsonb),
    'payouts', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'amount', p.amount, 'currency', p.currency, 'method', p.method,
        'details', p.details, 'status', p.status, 'note', p.note, 'rejectReason', p.reject_reason,
        'createdAt', p.created_at
      ) order by p.created_at desc)
      from public.payout_requests p where p.owner_id = actor
    ), '[]'::jsonb)
  );
end;
$$;

CREATE FUNCTION public.register_signup_referral(invite_code text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare actor text := auth.uid();
begin
  if nullif(actor,'') is null then raise insufficient_privilege; end if;
  if exists (select 1 from public.signup_referrals where member_id=actor) then return; end if;
  perform commerce_private.ensure_invite_code(actor);
  insert into public.signup_referrals(member_id,parent_id)
    select u.id, p.id from auth."user" u
    left join public.referral_codes c on c.code=invite_code
    left join auth."user" p on p.id=c.user_id and p."createdAt"<u."createdAt"
    where u.id=actor and u."emailVerified"
  on conflict do nothing;
end;
$$;

CREATE FUNCTION public.request_referral_payout(payout_amount numeric, payout_method text, payout_details jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  actor text := auth.uid();
  balance public.referrer_balances;
  enabled text;
  minimum numeric;
  payout_id uuid;
begin
  if not public.is_storefront_affiliate() then raise exception 'Affiliate role required' using errcode = '42501'; end if;
  if payout_method <> 'TRANSFER' or jsonb_typeof(payout_details) is distinct from 'object' then
    raise exception 'Invalid payout request' using errcode = '22023';
  end if;
  select value into enabled from public.storefront_config where key = 'referral_payout_enabled';
  if coalesce(enabled, 'false') <> 'true' then
    raise exception 'Payouts are disabled' using errcode = 'PT409';
  end if;
  select coalesce(nullif(value, '')::numeric, 10) into minimum
  from public.storefront_config where key = 'referral_payout_min_amount';
  select * into balance from public.referrer_balances where user_id = actor for update;
  if not found or payout_amount < coalesce(minimum, 10) or payout_amount > balance.available then
    raise exception 'Payout amount is not available' using errcode = '22023';
  end if;
  update public.referrer_balances
  set available = available - payout_amount, pending = pending + payout_amount
  where user_id = actor;
  insert into public.payout_requests (owner_id, amount, currency, method, details)
  values (actor, payout_amount, balance.currency, payout_method, payout_details)
  returning id into payout_id;
  return payout_id;
end;
$$;

CREATE FUNCTION public.reserve_mail_attempt(bucket text, ip_digest text, recipient_digest text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  ts timestamptz;
  allowed_at timestamptz;
begin
  if bucket not in ('auth','guest') or length(ip_digest) <> 64 or length(recipient_digest) <> 64 then
    raise exception 'Invalid mail scope';
  end if;
  perform pg_advisory_xact_lock(27101,hashtext(bucket||ip_digest));
  perform pg_advisory_xact_lock(27102,hashtext(bucket||recipient_digest));
  ts := clock_timestamp();
  delete from public.mail_attempts where sent_at <= ts - interval '1 hour';
  select greatest(max(sent_at) + interval '1 minute',
    case when count(*) filter(where ip_hash=ip_digest)>=10 then
      min(sent_at) filter(where ip_hash=ip_digest) + interval '1 hour' end,
    case when count(*) filter(where email_hash=recipient_digest)>=5 then
      min(sent_at) filter(where email_hash=recipient_digest) + interval '1 hour' end)
  into allowed_at from public.mail_attempts
  where scope=bucket and (ip_hash=ip_digest or email_hash=recipient_digest);
  if allowed_at>ts then return ceil(extract(epoch from allowed_at-ts))::integer; end if;
  insert into public.mail_attempts (scope, ip_hash, email_hash, sent_at)
  values (bucket, ip_digest, recipient_digest, ts);
  return 0;
end;
$$;

CREATE FUNCTION public.save_customer_address(target_id uuid, address_fields jsonb, default_shipping boolean, default_billing boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  customer text := auth.uid();
  saved_id uuid;
begin
  if customer is null or customer = '' then
    raise insufficient_privilege;
  end if;
  if jsonb_typeof(address_fields) is distinct from 'object'
    or default_shipping is null or default_billing is null then
    raise invalid_parameter_value;
  end if;

  -- Serialize saves for one owner so the address limit and default switches are atomic.
  perform pg_advisory_xact_lock(hashtextextended(customer, 71200));
  update public.customer_addresses
  set is_default_shipping = is_default_shipping and not default_shipping,
      is_default_billing = is_default_billing and not default_billing
  where owner_id = customer and id is distinct from target_id
    and ((is_default_shipping and default_shipping) or (is_default_billing and default_billing));

  if target_id is null then
    insert into public.customer_addresses (fields, is_default_shipping, is_default_billing)
    values (address_fields, default_shipping, default_billing)
    returning id into saved_id;
  else
    update public.customer_addresses
    set fields = address_fields,
        is_default_shipping = default_shipping,
        is_default_billing = default_billing
    where id = target_id and owner_id = customer
    returning id into saved_id;
    if not found then
      raise no_data_found using message = 'Address not found';
    end if;
  end if;
  return saved_id;
end;
$$;

CREATE FUNCTION public.set_storefront_role(target_user text, next_role text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare previous_role text;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  perform pg_catalog.pg_advisory_xact_lock(20261204,1);
  if not commerce_private.is_catalog_admin() or target_user=auth.uid() then raise insufficient_privilege; end if;
  if next_role is null or next_role not in ('admin','customer','affiliate')
    or not exists (select 1 from auth."user" where id=target_user)
    then raise invalid_parameter_value; end if;
  select case when exists(select 1 from public.catalog_admins where user_id=target_user)
    then 'admin' else coalesce((select role from public.storefront_roles where user_id=target_user),'customer') end
    into previous_role;
  if previous_role=next_role then return; end if;
  if next_role='admin' then
    delete from public.storefront_roles where user_id=target_user;
    insert into public.catalog_admins(user_id) values(target_user);
  else
    delete from public.catalog_admins where user_id=target_user;
    insert into public.storefront_roles(user_id,role) values(target_user,next_role)
      on conflict(user_id) do update set role=excluded.role;
  end if;
  perform commerce_private.write_admin_audit('CHANGE_ROLE','ACCOUNT','USER',target_user,null,
    'Changed storefront role',jsonb_build_object('role',previous_role),jsonb_build_object('role',next_role));
end;
$$;

CREATE FUNCTION public.update_referral_payout(target_id uuid, next_status text, payout_note text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  payout public.payout_requests;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if next_status not in ('PAID', 'REJECTED') then
    raise exception 'Invalid payout status' using errcode = '22023';
  end if;
  select * into payout from public.payout_requests where id = target_id for update;
  if not found or payout.status <> 'PENDING' then
    raise exception 'Payout is not pending' using errcode = 'PT409';
  end if;
  update public.referrer_balances
  set pending = pending - payout.amount,
      available = available + case when next_status = 'REJECTED' then payout.amount else 0 end
  where user_id = payout.owner_id;
  update public.payout_requests
  set status = next_status,
      note = case when next_status = 'PAID' then nullif(btrim(payout_note), '') else note end,
      reject_reason = case when next_status = 'REJECTED' then coalesce(nullif(btrim(payout_note), ''), 'Rejected') else reject_reason end
  where id = target_id;
end;
$$;

CREATE FUNCTION public.user_directory_details(user_ids text[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if user_ids is null or cardinality(user_ids)>100 then raise invalid_parameter_value; end if;
  perform commerce_private.ensure_invite_code(u.id) from auth."user" u where u.id=any(user_ids) order by u.id;
  return jsonb_build_object(
    'stats',(select jsonb_build_object('referredSignups',count(*),'activeReferrers',count(distinct s.parent_id),
      'referredToday',count(*) filter(where u."createdAt" >= current_date))
      from public.signup_referrals s join auth."user" u on u.id=s.member_id where s.parent_id is not null),
    'members',coalesce((select jsonb_object_agg(c.user_id,jsonb_build_object(
      'isSelf',c.user_id=auth.uid(), 'referralCode',c.code, 'referredBy',p.email,'referrerCode',pc.code,
      'userGroup',case when a.user_id is not null then 'Admins' when r.role='affiliate' then 'Affiliates' else 'Users' end,
      'referredUsers',coalesce((select jsonb_agg(jsonb_build_object('email',child.email,
        'profileOwner',child.id,'createdAt',child."createdAt") order by child."createdAt" desc)
        from public.signup_referrals d join auth."user" child on child.id=d.member_id
        where d.parent_id=c.user_id),'[]'::jsonb)))
      from public.referral_codes c
      left join public.signup_referrals s on s.member_id=c.user_id
      left join auth."user" p on p.id=s.parent_id
      left join public.referral_codes pc on pc.user_id=s.parent_id
      left join public.catalog_admins a on a.user_id=c.user_id
      left join public.storefront_roles r on r.user_id=c.user_id
      where c.user_id=any(user_ids)),'{}'::jsonb));
end;
$$;

-- Direct table writes must obey the same limit and normalization as the RPC.
CREATE FUNCTION commerce_private.validate_customer_address() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
declare
  normalized_fields jsonb;
  address_label text;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id, 71200));
  if TG_OP = 'INSERT' and (
    select count(*) from public.customer_addresses where owner_id = new.owner_id
  ) >= 18 then
    raise check_violation using message = 'Address limit reached';
  end if;

  normalized_fields := commerce_private.shipping_address_snapshot(new.fields);
  address_label := btrim(coalesce(new.fields ->> 'label', ''));
  if (new.fields ? 'label' and jsonb_typeof(new.fields -> 'label') <> 'string')
    or char_length(address_label) > 40 then
    raise invalid_parameter_value using message = 'Invalid address label';
  end if;
  normalized_fields := normalized_fields || jsonb_build_object('label', address_label);

  new.fields := normalized_fields;
  return new;
end;
$$;
