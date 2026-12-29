-- Admin audit, mail, support, visitors, and scheduled jobs.

set check_function_bodies = false;

CREATE FUNCTION commerce_private.admin_shopper_lines(list_kind text, target_owner text DEFAULT NULL::text) RETURNS TABLE(owner_id text, variant_id uuid, quantity integer, note text, added_at timestamp with time zone, last_activity timestamp with time zone)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select c.owner_id, c.variant_id, c.quantity, null::text, c.added_at, c.updated_at
    from public.cart_items c where list_kind = 'cart' and (target_owner is null or c.owner_id = target_owner)
  union all
  select w.owner_id, w.variant_id, 1, w.note, w.added_at, w.updated_at
    from public.wishlist_items w where list_kind = 'wishlist' and (target_owner is null or w.owner_id = target_owner);
$$;

CREATE FUNCTION commerce_private.audit_gen3_change() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if tg_table_name = 'storefront_config' then
    -- Log the key only, since some storefront settings can contain credentials.
    perform commerce_private.write_admin_audit(
      'SYSTEM_CONFIG_UPSERT','CONFIG','SystemConfig',new.key,null,'Storefront setting saved');
  elsif tg_table_name = 'commerce_shipments' then
    perform commerce_private.write_admin_audit(
      'SHIPMENT_CREATE','SHIPMENT','Shipment',new.id::text,new.order_id,'Shipment recorded');
  else
    if old.status is distinct from new.status then
      perform commerce_private.write_admin_audit(
        'ORDER_PAYMENT_STATUS_UPDATE','PAYMENT','Order',new.id::text,new.id,'Order payment status changed',
        jsonb_build_object('status',old.status),jsonb_build_object('status',new.status));
    end if;
    if old.fulfillment_status is distinct from new.fulfillment_status then
      perform commerce_private.write_admin_audit(
        'ORDER_STATUS_UPDATE','ORDER','Order',new.id::text,new.id,'Order fulfillment status changed',
        jsonb_build_object('status',old.fulfillment_status),jsonb_build_object('status',new.fulfillment_status));
    end if;
  end if;
  return new;
end;
$$;

CREATE FUNCTION commerce_private.consume_support_attachments(target_ticket uuid, uploader text, attachments text[]) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  used integer;
begin
  if cardinality(attachments) > 3 then raise invalid_parameter_value; end if;
  delete from public.support_attachment_grants
    where key = any(attachments) and ticket_id = target_ticket
      and uploader_id = uploader and expires_at > now();
  get diagnostics used = row_count;
  if used <> cardinality(attachments) then
    raise invalid_parameter_value using message = 'Invalid support attachments';
  end if;
end;
$$;

CREATE FUNCTION commerce_private.enqueue_order_email() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  mail_status text := case new.event
    when 'PAID' then 'PROCESSING'
    when 'FULFILLED' then 'DELIVERED'
    when 'SHIPPED' then 'SHIPPED'
    when 'PARTIALLY_SHIPPED' then 'PARTIALLY_SHIPPED'
    when 'CANCELLED' then 'CANCELLED' end;
begin
  if mail_status is not null and commerce_private.order_mail_enabled(mail_status) then
    insert into public.order_email_jobs(notification_id,email_status)
    values (new.id,mail_status) on conflict do nothing;
  end if;
  return new;
end;
$$;

CREATE FUNCTION commerce_private.is_email_setting(config_key text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select config_key = any(array[
    'email.fromName', 'email.fromAddress', 'email.smtpHost', 'email.smtpPort',
    'email.smtpUsername', 'email.imap.enabled',
    'email.imap.host', 'email.imap.port', 'email.orderStatus.enabled',
    'email.orderStatus.statuses'
  ]);
$$;

CREATE FUNCTION commerce_private.order_mail_enabled(mail_status text) RETURNS boolean
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  statuses jsonb;
begin
  if not exists (select 1 from public.storefront_config
    where key = 'email.orderStatus.enabled' and value in ('true','1')) then
    return false;
  end if;
  begin
    select value::jsonb into statuses from public.storefront_config
      where key = 'email.orderStatus.statuses';
  exception when invalid_text_representation then
    statuses := null;
  end;
  if jsonb_typeof(statuses) is distinct from 'array' then
    statuses := '["PROCESSING","SHIPPED"]';
  end if;
  return statuses ? mail_status;
end;
$$;

CREATE FUNCTION commerce_private.skip_disabled_order_mail() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  update public.order_email_jobs set state = 'SKIPPED'
    where state = 'QUEUED' and not commerce_private.order_mail_enabled(email_status);
  return null;
end;
$$;

CREATE FUNCTION commerce_private.write_admin_audit(log_action text, log_category text, resource_kind text, resource_key text, related_order uuid, log_summary text, before_state jsonb DEFAULT NULL::jsonb, after_state jsonb DEFAULT NULL::jsonb) RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  insert into public.admin_audit_log (
    actor_id, actor_type, actor_email, action, category, resource_type, resource_id, order_id, summary,
    before_data, after_data
  )
  values (
    coalesce(nullif(auth.uid(), ''), 'system'),
    case when commerce_private.is_catalog_admin() then 'ADMIN'
      when nullif(auth.uid(), '') is not null then 'USER' else 'SYSTEM' end,
    (select u.email from auth."user" u where u.id = auth.uid()),
    log_action, log_category, resource_kind, resource_key, related_order, log_summary, before_state, after_state
  );
$$;

CREATE FUNCTION public.admin_store_overview(period_days integer) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  zone_name text;
  store_currency text;
  today date;
  first_day date;
  prior_start timestamptz;
  current_start timestamptz;
  cutoff timestamptz := statement_timestamp();
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if period_days is null or period_days not in (7,30,90) then raise invalid_parameter_value; end if;
  zone_name := coalesce(nullif(btrim(commerce_private.storefront_value('site.timezone')), ''), 'UTC');
  begin
    today := (cutoff at time zone zone_name)::date;
  exception when invalid_parameter_value then
    zone_name := 'UTC';
    today := (cutoff at time zone zone_name)::date;
  end;
  store_currency := upper(btrim(commerce_private.storefront_value('store.currency')));
  if store_currency is null or store_currency not in ('USD','EUR','HKD') then store_currency := 'USD'; end if;
  first_day := today - period_days + 1;
  current_start := first_day::timestamp at time zone zone_name;
  prior_start := (first_day - period_days)::timestamp at time zone zone_name;

  return (
    with sales as (
      select (paid_at at time zone zone_name)::date as day, sum(total) as amount
      from public.commerce_orders
      where status = 'PAID' and currency = store_currency and paid_at between prior_start and cutoff
      group by 1
    ), purchases as (
      select created_at >= current_start as current_period, count(*) as orders,
        count(*) filter(where status = 'PAID') as paid
      from public.commerce_orders where created_at between prior_start and cutoff group by 1
    ), visits as (
      select occurred_at >= current_start as current_period, count(distinct visitor_id) as visitors
      from public.visitor_events where occurred_at between prior_start and cutoff group by 1
    ), periods as (
      select p.active, jsonb_build_object(
        'revenue', coalesce((select sum(amount) from sales where (day >= first_day) = p.active),0),
        'orders',coalesce(o.orders,0),'paid',coalesce(o.paid,0),'visitors',coalesce(v.visitors,0)
      ) as metrics from (values(true),(false)) p(active)
      left join purchases o on o.current_period = p.active
      left join visits v on v.current_period = p.active
    ), low as (
      select p.slug, p.name, min(v.stock) as stock
      from public.catalog_products p join public.catalog_variants v on v.product_slug = p.slug
      where p.is_published and p.fulfillment_type = 'PHYSICAL' and v.is_active and v.stock <= 5
      group by p.slug,p.name
    ), recent as (
      select id, order_number, status, fulfillment_status, total, currency, created_at
      from public.commerce_orders where archived_at is null order by created_at desc,id desc limit 5
    )
    select jsonb_build_object(
      'currency',store_currency,'timezone',zone_name,
      'current',(select metrics from periods where active),
      'previous',(select metrics from periods where not active),
      'series',(select jsonb_agg(jsonb_build_object('day',first_day + n,'amount',coalesce(s.amount,0)) order by n)
        from generate_series(0,period_days-1) n left join sales s on s.day = first_day + n),
      'fulfill',(select count(*) from public.commerce_orders where archived_at is null and status='PAID'
        and fulfillment_status in ('UNFULFILLED','PARTIALLY_SHIPPED')),
      'low',coalesce((select jsonb_agg(to_jsonb(l) order by stock,slug) from low l),'[]'::jsonb),
      'returns',(select count(*) from public.commerce_returns where status in ('PENDING','AWAITING_RETURN','RETURN_RECEIVED')),
      'tickets',(select count(*) from public.support_tickets where status not in ('RESOLVED','CLOSED')),
      'recent',coalesce((select jsonb_agg(to_jsonb(r) order by created_at desc,id desc) from recent r),'[]'::jsonb)
    )
  );
end;
$$;

CREATE FUNCTION public.begin_gen3_account_audit(actor text, target_user text, account_action text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  audit_id uuid;
  actor_address text;
begin
  select u.email into actor_address from auth."user" u
  join public.catalog_admins a on a.user_id = u.id
  where u.id = actor and u."emailVerified";
  if not found or exists (
    select 1 from public.catalog_admins a where a.user_id = target_user
  ) then raise insufficient_privilege; end if;
  if target_user is null or char_length(btrim(target_user)) not between 1 and 256
    or account_action is null or account_action not in ('enable', 'disable', 'delete')
  then raise invalid_parameter_value; end if;

  insert into public.admin_audit_log
    (actor_id, actor_type, actor_email, action, category, resource_type, resource_id, summary, after_data)
  values (actor, 'ADMIN', actor_address, 'USER_' || upper(account_action), 'USER', 'UserProfile', target_user,
    'Account action requested', jsonb_build_object('outcome','PENDING'))
  returning id into audit_id;
  return audit_id;
end;
$$;

CREATE FUNCTION public.claim_gen3_order_email() RETURNS jsonb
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
    'orderNumber', o.order_number,
    'email', case when n.owner_id is null then o.guest_email else u.email end, 'language', p.preferred_language,
    'trackingNumber', o.tracking_number, 'carrier', o.carrier
  )
  from claimed c join public.customer_notifications n on n.id = c.notification_id
  join public.commerce_orders o on o.id = n.order_id
  left join auth."user" u on u.id = n.owner_id
  left join public.customer_preferences p on p.owner_id = n.owner_id;
$$;

CREATE FUNCTION public.count_gen3_unread_inbox() RETURNS integer
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  return (select count(*) from public.admin_inbound_email where read_at is null);
end;
$$;

CREATE FUNCTION public.create_gen3_support_ticket(target_ticket uuid, target_owner text, ticket_category text, ticket_subject text, message_body text, order_reference text, attachments text[]) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  actor text := auth.uid();
  recipient text := coalesce(target_owner, actor);
  email_address text;
  author text := case when target_owner is null then 'USER' else 'ADMIN' end;
  existing public.support_tickets;
begin
  if actor is null or actor = '' or (target_owner is not null and not commerce_private.is_catalog_admin()) then
    raise insufficient_privilege;
  end if;
  if target_ticket is null then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(33000, hashtext(target_ticket::text));
  select * into existing from public.support_tickets where id = target_ticket;
  if found then
    if existing.owner_id <> recipient or existing.source <> author then raise insufficient_privilege; end if;
    return existing.id;
  end if;

  select u.email into strict email_address from auth."user" u where u.id = recipient and u."emailVerified";
  attachments := coalesce(attachments, '{}'::text[]);
  perform commerce_private.consume_support_attachments(target_ticket, actor, attachments);
  insert into public.support_tickets (
    id, owner_id, ticket_number, source, category, subject, status, user_email, order_number, last_message_by
  ) values (
    target_ticket, recipient, 'TKT-' || to_char(now(), 'YYYYMMDD') || '-' || upper(left(target_ticket::text, 8)),
    author, ticket_category, btrim(ticket_subject), case when author = 'ADMIN' then 'WAITING_USER' else 'OPEN' end,
    email_address, nullif(btrim(order_reference), ''), author
  );
  insert into public.support_ticket_messages (ticket_id, body, attachment_keys, author_type)
  values (target_ticket, btrim(message_body), attachments, author);
  return target_ticket;
end;
$$;

CREATE FUNCTION public.finish_gen3_account_audit(audit_id uuid, outcome text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if outcome is null or outcome not in ('SUCCEEDED', 'FAILED') then raise invalid_parameter_value; end if;
  update public.admin_audit_log
  set summary = case outcome when 'SUCCEEDED' then 'Account action completed' else 'Account action failed' end,
    after_data = jsonb_build_object('outcome', outcome)
  where id = audit_id and category = 'USER'
    and action in ('USER_ENABLE','USER_DISABLE','USER_DELETE')
    and after_data ->> 'outcome' = 'PENDING';
end;
$$;

CREATE FUNCTION public.get_gen3_admin_actor() RETURNS text
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  return auth.uid();
end;
$$;

CREATE FUNCTION public.get_gen3_admin_inbox_message(message_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  return (
    select jsonb_build_object('id', e.id, 'bodyHtml', e.body_html, 'bodyText', e.body_text)
    from public.admin_inbound_email e where e.id = message_id
  );
end;
$$;

CREATE FUNCTION public.get_gen3_admin_outbox_message(message_id uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  return (
    select jsonb_build_object('id', e.id, 'status', e.status, 'sentAt', e.sent_at,
      'bodyHtml', e.body_html, 'bodyText', e.body_text)
    from public.admin_outbound_email e where e.id = message_id
  );
end;
$$;

CREATE FUNCTION public.get_gen3_email_settings() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  settings jsonb;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  select jsonb_build_object(
    'values', coalesce(jsonb_object_agg(c.key, c.value), '{}'::jsonb),
    'passwordConfigured', false
  ) into settings
  from public.storefront_config c
  where commerce_private.is_email_setting(c.key)
    and c.key <> 'email.smtpPassword';
  return settings;
end;
$$;

CREATE FUNCTION public.get_gen3_imap_config() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.storefront_config
  where key = any(array['email.fromAddress','email.smtpUsername',
    'email.imap.enabled','email.imap.host','email.imap.port']);
$$;

CREATE FUNCTION public.get_gen3_smtp_config() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from public.storefront_config
  where key = any(array['email.fromName','email.fromAddress','email.smtpHost','email.smtpPort',
    'email.smtpUsername','site.name','site.names','site.url','site.tagline']);
$$;

CREATE FUNCTION public.has_pending_gen3_order_email() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.order_email_jobs j
    where j.state = 'QUEUED'
      and commerce_private.order_mail_enabled(j.email_status)
  );
$$;

CREATE FUNCTION public.job_publish_stats(target_date date, day_start timestamp with time zone, day_end timestamp with time zone, event_count integer, stats jsonb) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  perform pg_advisory_xact_lock(54197, target_date - date '2000-01-01');
  if event_count is null or event_count <= 0 or coalesce(jsonb_array_length(stats),0) = 0
    or (select count(*) from public.visitor_events where occurred_at >= day_start and occurred_at < day_end) <> event_count then
    raise exception 'Missing or changed visitor data';
  end if;
  delete from public.promotion_daily_stats where stat_date = target_date;
  insert into public.promotion_daily_stats(stat_key,stat_date,dimension,dimension_value,
    page_views,product_views,blog_views,searches,add_to_carts,checkout_starts,external_clicks)
  select r."statKey",target_date,r.dimension,r."dimensionValue",r."pageViews",r."productViews",
    r."blogViews",r.searches,r."addToCarts",r."checkoutStarts",r."externalClicks"
  from jsonb_to_recordset(stats) as r("statKey" text,dimension text,"dimensionValue" text,
    "pageViews" int,"productViews" int,"blogViews" int,searches int,"addToCarts" int,
    "checkoutStarts" int,"externalClicks" int);
end;
$$;

CREATE FUNCTION public.job_visitor_page(day_start timestamp with time zone, day_end timestamp with time zone, after_time timestamp with time zone, after_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'visitorId', e.visitor_id, 'eventType', e.event_type, 'occurredAt', e.occurred_at,
    'path', e.path, 'locale', e.locale, 'productSlug', e.product_slug,
    'searchQuery', e.search_query, 'metadata', e.metadata
  ) order by e.occurred_at,e.id), '[]'::jsonb)
  from (
    select * from public.visitor_events
    where occurred_at >= day_start and occurred_at < day_end
      and (after_time is null or (occurred_at,id) > (after_time,after_id))
    order by occurred_at,id limit 500
  ) e;
$$;

CREATE FUNCTION public.list_admin_notification_history(page_offset integer, page_size integer) RETURNS TABLE(id uuid, owner text, "ownerEmail" text, type text, title text, body text, "linkUrl" text, "broadcastId" uuid, "isRead" boolean, "sentBy" text, "createdAt" timestamp with time zone)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if page_offset is null or page_offset < 0 or page_size is null or page_size not between 1 and 100 then
    raise invalid_parameter_value;
  end if;

  return query
    select n.id, n.owner_id, u.email, n.message_type, n.title, n.body, n.link_url,
      case when s.payload ->> 1 is not null then s.id end,
      n.read_at is not null, s.sender_email, n.created_at
    from public.customer_notifications n
    join public.notification_sends s on s.id = n.send_id
    join auth."user" u on u.id = n.owner_id
    order by n.created_at desc, n.id desc
    offset page_offset limit page_size;
end;
$$;

CREATE FUNCTION public.admin_user_emails(user_ids text[]) RETURNS TABLE(user_id text, email text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select commerce_private.is_catalog_admin()) then
    raise insufficient_privilege;
  end if;
  if user_ids is null or cardinality(user_ids) > 1000 then
    raise invalid_parameter_value;
  end if;
  return query
  select u.id, u.email::text
  from auth."user" u
  where u.id = any(user_ids);
end;
$$;

CREATE FUNCTION public.list_admin_shopper_items(list_kind text, target_owner text, page_offset integer, page_limit integer) RETURNS TABLE(id uuid, "productSlug" text, "addedAt" timestamp with time zone, quantity integer, note text, currency text, product jsonb, variant jsonb)
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if list_kind is null or list_kind not in ('cart', 'wishlist') or target_owner is null or target_owner = ''
    or page_offset is null or page_offset < 0 or page_limit is null or page_limit not between 1 and 100
  then raise invalid_parameter_value; end if;

  return query
    select l.variant_id, p.slug, l.added_at, l.quantity, l.note, p.currency,
      jsonb_build_object('name', p.name, 'imageKeys', p.image_keys, 'isPublished', p.is_published),
      jsonb_build_object('sku', v.sku, 'price', commerce_private.catalog_item_unit_price(p.slug, v.price, v.id),
        'stock', v.stock, 'attributes', v.attributes, 'isActive', v.is_active)
    from commerce_private.admin_shopper_lines(list_kind, target_owner) l
    join public.catalog_variants v on v.id = l.variant_id
    join public.catalog_products p on p.slug = v.product_slug
    order by l.variant_id offset page_offset limit page_limit;
end;
$$;

CREATE FUNCTION public.list_admin_shopper_summaries(list_kind text, email_search text, page_offset integer, page_limit integer) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  result jsonb;
  owner_ids text[];
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if list_kind is null or list_kind not in ('cart', 'wishlist')
    or page_offset is null or page_offset < 0 or page_limit is null or page_limit not between 1 and 100
    or char_length(email_search) > 256 then raise invalid_parameter_value; end if;

  select coalesce(array_agg(distinct l.owner_id), '{}') into owner_ids
  from commerce_private.admin_shopper_lines(list_kind) l;

  with emails as (
    select e.user_id, e.email
    from public.admin_user_emails(owner_ids) e
  ), grouped as (
    select l.owner_id, emails.email, count(*) as item_count, max(l.last_activity) as last_activity,
      case when list_kind = 'cart' and count(distinct p.currency) = 1 then min(p.currency) end as currency,
      case when list_kind = 'cart' and count(distinct p.currency) = 1
        then sum(commerce_private.catalog_item_unit_price(p.slug, v.price, v.id) * l.quantity) end as total_amount
    from commerce_private.admin_shopper_lines(list_kind) l
    join emails on emails.user_id = l.owner_id
    join public.catalog_variants v on v.id = l.variant_id
    join public.catalog_products p on p.slug = v.product_slug
    group by l.owner_id, emails.email
  ), filtered as (
    select * from grouped
    where coalesce(btrim(email_search), '') = '' or strpos(lower(email), lower(btrim(email_search))) > 0
  ), page_rows as (
    select * from filtered order by last_activity desc, owner_id offset page_offset limit page_limit
  )
  select jsonb_build_object(
    'total', (select count(*) from grouped),
    'matched', (select count(*) from filtered),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'owner', owner_id, 'email', email, 'itemCount', item_count,
        'lastActivity', last_activity, 'currency', currency, 'totalAmount', total_amount
      ) order by last_activity desc, owner_id) from page_rows
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

CREATE FUNCTION public.list_gen3_admin_audit(filter_category text DEFAULT NULL::text, filter_action text DEFAULT NULL::text, filter_actor text DEFAULT NULL::text, filter_resource_type text DEFAULT NULL::text, filter_resource_id text DEFAULT NULL::text, filter_order_id text DEFAULT NULL::text, cursor_at timestamp with time zone DEFAULT NULL::timestamp with time zone, cursor_id uuid DEFAULT NULL::uuid, page_offset integer DEFAULT NULL::integer, page_limit integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare result jsonb;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if page_offset is not null then
    if page_offset < 0 or page_limit is null or page_limit < 1 or page_limit > 100 then
      raise invalid_parameter_value;
    end if;
    return (
      with filtered as (
        select * from public.admin_audit_log l
        where l.occurred_at >= statement_timestamp() - interval '90 days'
          and (filter_category is null or l.category = filter_category)
          and (filter_action is null or l.action = filter_action)
          and (filter_actor is null or l.actor_id = filter_actor)
          and (filter_resource_type is null or l.resource_type = filter_resource_type)
          and (filter_resource_id is null or l.resource_id = filter_resource_id)
          and (filter_order_id is null or l.order_id::text = filter_order_id)
      ), page as (
        select * from filtered order by occurred_at desc, id desc
        offset page_offset limit page_limit
      )
      select jsonb_build_object(
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', id, 'occurredAt', occurred_at, 'actorId', actor_id, 'actorType', actor_type, 'actorEmail', actor_email,
            'action', action, 'category', category, 'resourceType', resource_type, 'resourceId', resource_id,
            'orderId', order_id, 'summary', summary, 'before', before_data::text, 'after', after_data::text
          ) order by occurred_at desc, id desc) from page
        ), '[]'::jsonb),
        'total', (select count(*) from filtered),
        'nextCursor', null
      )
    );
  end if;

  if (cursor_at is null) <> (cursor_id is null) then raise invalid_parameter_value; end if;
  with matches as materialized (
    select * from public.admin_audit_log l
    where l.occurred_at >= statement_timestamp() - interval '90 days'
      and (filter_category is null or l.category = filter_category)
      and (filter_action is null or l.action = filter_action)
      and (filter_actor is null or l.actor_id = filter_actor)
      and (filter_resource_type is null or l.resource_type = filter_resource_type)
      and (filter_resource_id is null or l.resource_id = filter_resource_id)
      and (filter_order_id is null or l.order_id::text = filter_order_id)
      and (cursor_at is null or (l.occurred_at, l.id) < (cursor_at, cursor_id))
    order by l.occurred_at desc, l.id desc limit 51
  ), page as (
    select * from matches order by occurred_at desc, id desc limit 50
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'occurredAt', occurred_at, 'actorId', actor_id, 'actorType', actor_type, 'actorEmail', actor_email,
      'action', action, 'category', category, 'resourceType', resource_type, 'resourceId', resource_id,
      'orderId', order_id, 'summary', summary, 'before', before_data::text, 'after', after_data::text
    ) order by occurred_at desc, id desc), '[]'::jsonb),
    'total', (select count(*) from public.admin_audit_log l
      where l.occurred_at >= statement_timestamp() - interval '90 days'
        and (filter_category is null or l.category = filter_category)
        and (filter_action is null or l.action = filter_action)
        and (filter_actor is null or l.actor_id = filter_actor)
        and (filter_resource_type is null or l.resource_type = filter_resource_type)
        and (filter_resource_id is null or l.resource_id = filter_resource_id)
        and (filter_order_id is null or l.order_id::text = filter_order_id)),
    'nextCursor', case when (select count(*) from matches) > 50 then (
      select jsonb_build_object('at', p.occurred_at, 'id', p.id)::text
      from page p order by p.occurred_at, p.id limit 1
    ) end
  ) into result from page;
  return result;
end;
$$;

CREATE FUNCTION public.list_gen3_admin_inbox(cursor_at timestamp with time zone DEFAULT NULL::timestamp with time zone, cursor_id uuid DEFAULT NULL::uuid, page_offset integer DEFAULT NULL::integer, page_limit integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare result jsonb;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if page_offset is not null then
    if page_offset < 0 or page_limit is null or page_limit < 1 or page_limit > 100 then
      raise invalid_parameter_value;
    end if;
    return (
      with filtered as (
        select e.id, e.received_at, e.created_at, e.from_address, e.to_address, e.subject, e.read_at
        from public.admin_inbound_email e
      ), page as (
        select * from filtered order by received_at desc, id desc
        offset page_offset limit page_limit
      )
      select jsonb_build_object(
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', id, 'receivedAt', received_at, 'createdAt', created_at, 'direction', 'INBOUND',
            'status', case when read_at is null then 'RECEIVED' else 'READ' end,
            'unread', read_at is null, 'fromAddress', from_address, 'toAddress', to_address, 'subject', subject
          ) order by received_at desc, id desc) from page
        ), '[]'::jsonb),
        'total', (select count(*) from filtered),
        'nextCursor', null
      )
    );
  end if;

  if (cursor_at is null) <> (cursor_id is null) then raise invalid_parameter_value; end if;
  with matches as materialized (
    select e.id, e.received_at, e.created_at, e.from_address, e.to_address, e.subject, e.read_at
    from public.admin_inbound_email e
    where cursor_at is null or (e.received_at, e.id) < (cursor_at, cursor_id)
    order by e.received_at desc, e.id desc limit 51
  ), page as (
    select * from matches order by received_at desc, id desc limit 50
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'receivedAt', received_at, 'createdAt', created_at, 'direction', 'INBOUND',
      'status', case when read_at is null then 'RECEIVED' else 'READ' end,
      'unread', read_at is null, 'fromAddress', from_address, 'toAddress', to_address, 'subject', subject
    ) order by received_at desc, id desc), '[]'::jsonb),
    'total', (select count(*) from public.admin_inbound_email),
    'nextCursor', case when (select count(*) from matches) > 50 then (
      select jsonb_build_object('at', p.received_at, 'id', p.id)::text
      from page p order by p.received_at, p.id limit 1
    ) end
  ) into result from page;
  return result;
end;
$$;

CREATE FUNCTION public.list_gen3_admin_order_emails(target_order uuid) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', j.notification_id, 'status', coalesce(e.status, j.state),
      'subject', coalesce(e.subject, j.email_status),
      'fromAddress', e.from_address, 'toAddress', e.to_address,
      'sentAt', e.sent_at, 'createdAt', j.created_at, 'hasMessage', e.id is not null
    ) order by j.created_at desc, j.notification_id desc), '[]'::jsonb)
    from public.customer_notifications n
    join public.order_email_jobs j on j.notification_id = n.id
    left join public.admin_outbound_email e on e.id = j.notification_id
    where n.order_id = target_order
  );
end;
$$;

CREATE FUNCTION public.list_gen3_admin_outbox(cursor_at timestamp with time zone DEFAULT NULL::timestamp with time zone, cursor_id uuid DEFAULT NULL::uuid, page_offset integer DEFAULT NULL::integer, page_limit integer DEFAULT 50) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare result jsonb;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if page_offset is not null then
    if page_offset < 0 or page_limit is null or page_limit < 1 or page_limit > 100 then
      raise invalid_parameter_value;
    end if;
    return (
      with filtered as (
        select e.id, e.created_at, e.sent_at, e.status, e.from_address, e.to_address, e.subject
        from public.admin_outbound_email e
      ), page as (
        select * from filtered order by created_at desc, id desc
        offset page_offset limit page_limit
      )
      select jsonb_build_object(
        'items', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', id, 'createdAt', created_at, 'sentAt', sent_at, 'status', status,
            'direction', 'OUTBOUND', 'fromAddress', from_address, 'toAddress', to_address, 'subject', subject
          ) order by created_at desc, id desc) from page
        ), '[]'::jsonb),
        'total', (select count(*) from filtered),
        'nextCursor', null
      )
    );
  end if;

  if (cursor_at is null) <> (cursor_id is null) then raise invalid_parameter_value; end if;
  with matches as materialized (
    select e.id, e.created_at, e.sent_at, e.status, e.from_address, e.to_address, e.subject
    from public.admin_outbound_email e
    where cursor_at is null or (e.created_at, e.id) < (cursor_at, cursor_id)
    order by e.created_at desc, e.id desc limit 51
  ), page as (
    select * from matches order by created_at desc, id desc limit 50
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'createdAt', created_at, 'sentAt', sent_at, 'status', status,
      'direction', 'OUTBOUND', 'fromAddress', from_address, 'toAddress', to_address, 'subject', subject
    ) order by created_at desc, id desc), '[]'::jsonb),
    'total', (select count(*) from public.admin_outbound_email),
    'nextCursor', case when (select count(*) from matches) > 50 then (
      select jsonb_build_object('at', p.created_at, 'id', p.id)::text
      from page p order by p.created_at, p.id limit 1
    ) end
  ) into result from page;
  return result;
end;
$$;

CREATE FUNCTION public.list_promotion_daily_stats() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'statKey', s.stat_key, 'date', s.stat_date, 'dimension', s.dimension, 'dimensionValue', s.dimension_value,
    'pageViews', s.page_views, 'productViews', s.product_views, 'blogViews', s.blog_views,
    'searches', s.searches, 'addToCarts', s.add_to_carts, 'checkoutStarts', s.checkout_starts,
    'externalClicks', s.external_clicks
  )), '[]'::jsonb)
  from public.promotion_daily_stats s
  where commerce_private.is_catalog_admin();
$$;

CREATE FUNCTION public.list_visitor_events_admin(target_visitor text DEFAULT NULL::text) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY INVOKER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', e.id, 'visitorId', e.visitor_id, 'eventType', e.event_type, 'occurredAt', e.occurred_at,
    'path', e.path, 'locale', e.locale, 'productSlug', e.product_slug,
    'searchQuery', e.search_query, 'metadata', e.metadata
  ) order by e.occurred_at desc), '[]'::jsonb)
  from public.visitor_events e
  where commerce_private.is_catalog_admin()
    and (target_visitor is null or e.visitor_id = target_visitor);
$$;

CREATE FUNCTION public.list_visitor_sessions_admin() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'visitorId', s.visitor_id, 'locale', s.locale, 'linkedOwner', s.linked_owner,
    'linkedEmail', u.email,
    'ipCountry', s.ip_country, 'ipCity', s.ip_city, 'firstSeenAt', s.first_seen_at,
    'lastSeenAt', s.last_seen_at, 'userAgent', s.user_agent, 'firstReferrer', s.first_referrer,
    'trafficSource', s.traffic_source, 'utmSource', s.utm_source, 'utmMedium', s.utm_medium,
    'utmCampaign', s.utm_campaign, 'referralCode', s.referral_code, 'adminNote', s.admin_note
  ) order by s.last_seen_at desc), '[]'::jsonb)
  from public.visitor_sessions s
  left join auth."user" u on u.id = s.linked_owner
  where commerce_private.is_catalog_admin();
$$;

CREATE FUNCTION public.lookup_notification_recipient(email_address text DEFAULT NULL::text, user_id text DEFAULT NULL::text) RETURNS TABLE("profileOwner" text, email text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if (email_address is null) = (user_id is null) then raise invalid_parameter_value; end if;

  return query
    select u.id, u.email
    from auth."user" u
    where u."emailVerified" and
      (u.id = user_id or lower(u.email) = lower(btrim(email_address)))
    order by u.id limit 1;
end;
$$;

CREATE FUNCTION public.mark_gen3_inbox_read(message_id uuid DEFAULT NULL::uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare changed integer;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  update public.admin_inbound_email set read_at = statement_timestamp()
  where read_at is null and (message_id is null or id = message_id);
  get diagnostics changed = row_count;
  return changed;
end;
$$;

CREATE FUNCTION public.prepare_gen3_support_attachment(target_ticket uuid, extension text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  actor text := auth.uid();
  ticket public.support_tickets;
  object_key text;
begin
  if actor is null or actor = '' then raise insufficient_privilege; end if;
  if target_ticket is null or extension is null or extension not in ('jpg','png','webp','gif') then
    raise invalid_parameter_value;
  end if;

  select * into ticket from public.support_tickets where id = target_ticket;
  if found and (ticket.owner_id <> actor or ticket.status in ('RESOLVED','CLOSED'))
    and not commerce_private.is_catalog_admin() then
    raise insufficient_privilege;
  end if;

  delete from public.support_attachment_grants
    where uploader_id = actor and expires_at <= now();
  object_key := 'helpdesk-sealed/' || target_ticket::text || '/' || gen_random_uuid()::text || '.' || extension;
  insert into public.support_attachment_grants (key, ticket_id, uploader_id)
    values (object_key, target_ticket, actor);
  return object_key;
end;
$$;

CREATE FUNCTION public.record_gen3_admin_login(agent text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  perform commerce_private.write_admin_audit(
    'ADMIN_LOGIN','SECURITY','UserProfile',auth.uid(),null,'Administrator signed in',null,
    jsonb_build_object('userAgent', left(coalesce(agent,''), 500))
  );
end;
$$;

CREATE FUNCTION public.record_visitor_activity(activity jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  visitor text := nullif(btrim(activity ->> 'visitorId'), '');
  linked text := nullif(auth.uid(), '');
  event jsonb;
begin
  if visitor is null or char_length(visitor) > 80 or jsonb_typeof(activity -> 'events') is distinct from 'array' then
    raise exception 'Invalid visitor activity' using errcode = '22023';
  end if;
  insert into public.visitor_sessions (
    visitor_id, locale, linked_owner, first_referrer, traffic_source,
    utm_source, utm_medium, utm_campaign, referral_code, user_agent
  ) values (
    visitor, nullif(activity ->> 'locale', ''), linked,
    nullif(activity ->> 'referrer', ''), nullif(activity ->> 'trafficSource', ''),
    nullif(activity ->> 'utmSource', ''), nullif(activity ->> 'utmMedium', ''),
    nullif(activity ->> 'utmCampaign', ''), nullif(activity ->> 'referralCode', ''),
    nullif(left(activity ->> 'userAgent', 300), '')
  )
  on conflict (visitor_id) do update set
    last_seen_at = statement_timestamp(),
    locale = coalesce(excluded.locale, public.visitor_sessions.locale),
    linked_owner = coalesce(public.visitor_sessions.linked_owner, excluded.linked_owner),
    first_referrer = coalesce(public.visitor_sessions.first_referrer, excluded.first_referrer),
    traffic_source = coalesce(public.visitor_sessions.traffic_source, excluded.traffic_source),
    utm_source = coalesce(public.visitor_sessions.utm_source, excluded.utm_source),
    utm_medium = coalesce(public.visitor_sessions.utm_medium, excluded.utm_medium),
    utm_campaign = coalesce(public.visitor_sessions.utm_campaign, excluded.utm_campaign),
    referral_code = coalesce(public.visitor_sessions.referral_code, excluded.referral_code);
  for event in select value from jsonb_array_elements(activity -> 'events') loop
    if coalesce(event ->> 'eventType', '') = 'SESSION_HEARTBEAT' then continue; end if;
    insert into public.visitor_events (visitor_id, event_type, occurred_at, path, locale, product_slug, search_query, metadata)
    values (
      visitor, left(event ->> 'eventType', 40),
      coalesce((event ->> 'occurredAt')::timestamptz, statement_timestamp()),
      nullif(left(event ->> 'path', 300), ''), nullif(event ->> 'locale', ''),
      nullif(event ->> 'productSlug', ''), nullif(event ->> 'searchQuery', ''),
      coalesce(event -> 'metadata', '{}'::jsonb)
    );
  end loop;
end;
$$;

CREATE FUNCTION public.replace_promotion_daily_stats(stat_date date, rows jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  row jsonb;
begin
  if not commerce_private.is_catalog_admin() then
    raise insufficient_privilege;
  end if;
  delete from public.promotion_daily_stats where promotion_daily_stats.stat_date = replace_promotion_daily_stats.stat_date;
  for row in select value from jsonb_array_elements(coalesce(rows, '[]'::jsonb)) loop
    insert into public.promotion_daily_stats (
      stat_key, stat_date, dimension, dimension_value, page_views, product_views, blog_views,
      searches, add_to_carts, checkout_starts, external_clicks
    ) values (
      row ->> 'statKey', replace_promotion_daily_stats.stat_date, row ->> 'dimension', row ->> 'dimensionValue',
      coalesce((row ->> 'pageViews')::integer, 0), coalesce((row ->> 'productViews')::integer, 0),
      coalesce((row ->> 'blogViews')::integer, 0), coalesce((row ->> 'searches')::integer, 0),
      coalesce((row ->> 'addToCarts')::integer, 0), coalesce((row ->> 'checkoutStarts')::integer, 0),
      coalesce((row ->> 'externalClicks')::integer, 0)
    );
  end loop;
end;
$$;

CREATE FUNCTION public.reply_gen3_support_ticket(target_ticket uuid, request_id uuid, message_body text, attachments text[], as_admin boolean) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  actor text := auth.uid();
  ticket public.support_tickets;
  previous public.support_ticket_messages;
  author text := case when as_admin then 'ADMIN' else 'USER' end;
  sent_at timestamptz;
begin
  if actor is null or actor = '' or as_admin is null or (as_admin and not commerce_private.is_catalog_admin()) then raise insufficient_privilege; end if;
  if request_id is null then raise invalid_parameter_value; end if;
  select * into ticket from public.support_tickets where id = target_ticket for update;
  if not found or (not as_admin and ticket.owner_id <> actor) then raise insufficient_privilege; end if;
  attachments := coalesce(attachments, '{}'::text[]);

  select * into previous from public.support_ticket_messages where id = request_id;
  if found then
    if previous.ticket_id <> target_ticket or previous.author_type <> author
      or previous.body is distinct from btrim(message_body)
      or previous.attachment_keys <> attachments then raise unique_violation; end if;
    return request_id;
  end if;

  if not as_admin and ticket.status in ('RESOLVED','CLOSED') then
    raise check_violation using message = 'Ticket is closed';
  end if;
  perform commerce_private.consume_support_attachments(target_ticket, actor, attachments);
  sent_at := clock_timestamp();
  insert into public.support_ticket_messages (id, ticket_id, body, attachment_keys, author_type, created_at)
    values (request_id, target_ticket, btrim(message_body), attachments, author, sent_at);
  update public.support_tickets set
    status = case when as_admin then 'WAITING_USER' else 'WAITING_ADMIN' end,
    last_message_by = author, last_message_at = sent_at, updated_at = sent_at
  where id = target_ticket;
  return request_id;
end;
$$;

CREATE FUNCTION public.save_gen3_email_settings(settings jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if jsonb_typeof(settings) is distinct from 'object' then raise invalid_parameter_value; end if;
  if exists (
    select 1 from jsonb_each(settings) item
    where not commerce_private.is_email_setting(item.key)
      or jsonb_typeof(item.value) <> 'string'
      or octet_length(item.value #>> '{}') > 4096
      or item.key = 'email.smtpPassword'
  ) then raise invalid_parameter_value using message = 'Invalid email settings'; end if;

  insert into public.storefront_config as existing (key, value)
  select item.key, item.value from jsonb_each_text(settings) item order by item.key
  on conflict (key) do update set value = excluded.value where existing.value is distinct from excluded.value;
end;
$$;

CREATE FUNCTION public.send_admin_notification(request_id uuid, target_owner text, target_group text, notification_type text, message_title text, message_body text, message_link text) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  sender text := auth.uid();
  sender_address text;
  request_payload jsonb;
  previous public.notification_sends;
  sent integer;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;

  message_title := btrim(message_title);
  message_body := btrim(message_body);
  message_link := nullif(btrim(message_link), '');
  if request_id is null or (target_owner is null) = (target_group is null)
    or (target_group is not null and target_group not in ('ALL', 'Users'))
    or notification_type is null or notification_type not in ('SYSTEM', 'PROMOTION', 'ORDER')
    or message_title is null or char_length(message_title) not between 1 and 200
    or message_body is null or char_length(message_body) not between 1 and 10000
    or (message_link is not null and (
      char_length(message_link) > 2048 or message_link ~ '[[:space:][:cntrl:]]'
      or strpos(message_link, chr(92)) > 0
      or not (message_link ~ '^/([^/]|$)' or message_link ~ '^https://[A-Za-z0-9]')
    )) then
    raise invalid_parameter_value using message = 'Invalid notification';
  end if;

  request_payload := jsonb_build_array(target_owner, target_group, notification_type, message_title, message_body, message_link);
  perform pg_advisory_xact_lock(32200, hashtext(request_id::text));
  select * into previous from public.notification_sends where id = request_id;
  if found then
    if previous.sender_id <> sender or previous.payload <> request_payload then
      raise unique_violation using message = 'Notification request already used';
    end if;
    return previous.recipient_count;
  end if;

  select u.email into strict sender_address from auth."user" u where u.id = sender;
  insert into public.notification_sends (id, sender_id, sender_email, payload)
  values (request_id, sender, sender_address, request_payload);

  insert into public.customer_notifications (owner_id, send_id, message_type, title, body, link_url)
  select u.id, request_id, notification_type, message_title, message_body, message_link
  from auth."user" u
  where u."emailVerified" and (
    u.id = target_owner or target_group = 'ALL'
    or (target_group = 'Users' and not exists (
      select 1 from public.catalog_admins a where a.user_id = u.id
    ))
  );
  get diagnostics sent = row_count;
  if target_owner is not null and sent <> 1 then
    raise no_data_found using message = 'Verified recipient not found';
  end if;
  update public.notification_sends set recipient_count = sent where id = request_id;
  return sent;
end;
$_$;

CREATE FUNCTION public.set_gen3_support_ticket_status(target_ticket uuid, next_status text, as_admin boolean) RETURNS void
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare actor text := auth.uid();
begin
  if actor is null or actor = '' or as_admin is null or (as_admin and not commerce_private.is_catalog_admin()) then
    raise insufficient_privilege;
  end if;
  if not as_admin and next_status is distinct from 'CLOSED' then raise insufficient_privilege; end if;
  update public.support_tickets set status = next_status
  where id = target_ticket and (as_admin or owner_id = actor);
  if not found then raise insufficient_privilege; end if;
end;
$$;

CREATE FUNCTION public.update_visitor_session_note(target_visitor text, note text) RETURNS void
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  update public.visitor_sessions set admin_note = nullif(left(btrim(note), 500), '')
  where visitor_id = target_visitor;
end;
$$;
