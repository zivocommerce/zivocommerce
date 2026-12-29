-- Storefront configuration, journal content, and media library.

set check_function_bodies = false;

CREATE FUNCTION commerce_private.advance_storefront_revision() RETURNS text
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  update public.storefront_config_revision
  set revision = greatest(
    revision + 1,
    (extract(epoch from clock_timestamp()) * 1000)::bigint
  )
  where singleton
  returning revision::text;
$$;

CREATE FUNCTION commerce_private.check_blog_category_parent() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  perform pg_advisory_xact_lock(41003, 1);
  if exists (
    with recursive ancestors(id, parent_id) as (
      select c.id, c.parent_id from public.blog_categories c where c.id = new.parent_id
      union
      select c.id, c.parent_id from public.blog_categories c join ancestors a on c.id = a.parent_id
    )
    select 1 from ancestors where id = new.id
  ) then
    raise exception 'Blog category cannot be its own ancestor' using errcode = '23514';
  end if;
  return new;
end;
$$;

CREATE FUNCTION commerce_private.invalidate_blog_content() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  perform commerce_private.advance_storefront_revision();
  return null;
end;
$$;

CREATE FUNCTION commerce_private.is_credential_setting(config_key text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select config_key = any(array[
    'payment.stripe.test.secret_key', 'payment.stripe.test.webhook_secret',
    'payment.stripe.live.secret_key', 'payment.stripe.live.webhook_secret',
    'payment.paypal.test.client_secret', 'payment.paypal.test.webhook_id',
    'payment.paypal.live.client_secret', 'payment.paypal.live.webhook_id',
    'auth.turnstile.secret'
  ]);
$$;

CREATE FUNCTION commerce_private.is_public_storefront_config_key(config_key text) RETURNS boolean
    LANGUAGE sql IMMUTABLE
    SET search_path TO ''
    AS $$
  select config_key = any(array[
    'site.name', 'site.url', 'site.tagline', 'site.names',
    'site.logoUrl', 'site.logoWhiteUrl', 'site.faviconUrl', 'site.companyName',
    'site.companyAddress', 'site.companyPhone', 'site.companyEmail', 'site.companyInfoVisible',
    'site.timezone', 'site.theme', 'site.themeStudio', 'cache_version',
    'seo.pages',
    'payment.mock.enabled', 'payment.stripe.enabled',
    'payment.stripe.mode', 'payment.stripe.test.publishable_key', 'payment.stripe.live.publishable_key', 'payment.paypal.enabled',
    'payment.paypal.mode', 'payment.paypal.test.client_id', 'payment.paypal.live.client_id', 'referral_payout_enabled',
    'referral_payout_min_amount', 'referral_commission_enabled', 'referral_commission_rate',
    'site.locales.enabled',
    'support.chat.enabled', 'support.chat.embedScript', 'privacy.cookieConsent.enabled', 'privacy.cookieConsent.copy', 'analytics.ga.measurementId',
    'auth.turnstile.enabled', 'auth.turnstile.siteKey', 'store.currency', 'store.tax.enabled',
    'store.tax.rate', 'checkout.guest.enabled', 'afterSales.enabled', 'afterSales.windowDays',
    'storefront.dataRevision'
  ]);
$$;

CREATE FUNCTION commerce_private.storefront_value(config_key text) RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select value from public.storefront_config where key = config_key;
$$;

CREATE FUNCTION commerce_private.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;

CREATE FUNCTION public.begin_media_library_delete(asset_key text) RETURNS boolean
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if exists (select 1 from public.media_library_references(asset_key)) then return false; end if;
  update public.media_assets set is_deleting = true where storage_key = asset_key;
  return found;
end;
$$;

CREATE FUNCTION public.bump_storefront_revision() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then
    raise insufficient_privilege;
  end if;
  return commerce_private.advance_storefront_revision();
end;
$$;

CREATE FUNCTION public.get_gen3_admin_config(requested_keys text[] DEFAULT NULL::text[]) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  values jsonb;
  secrets jsonb;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  select coalesce(jsonb_object_agg(c.key, c.value), '{}'::jsonb) into values
  from public.storefront_config c
  where commerce_private.is_public_storefront_config_key(c.key)
    and c.key <> 'storefront.dataRevision'
    and (requested_keys is null or c.key = any(requested_keys));
  secrets := '{}'::jsonb;
  return jsonb_build_object('values', values, 'secrets', secrets);
end;
$$;

CREATE FUNCTION public.media_library_references(asset_key text) RETURNS TABLE(kind text, label text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  -- The UUID and extension survive URL encoding of non-ASCII names in HTML.
  filename_suffix text := substring(asset_key from '([a-f0-9-]{36}\.[a-z0-9]+)$');
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if asset_key is null or asset_key !~ '^zivo-gallery/vault/([[:alnum:]][[:alnum:]-]{0,47}-)?[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|png|webp|gif|mp4|webm)$'
    then raise invalid_parameter_value;
  end if;

  return query
    select refs.kind, refs.label from (
      select 'blog'::text as kind, p.title || ' (' || p.language || ')' as label
      from public.blog_posts p where strpos(p.cover_image_key, filename_suffix) > 0 or strpos(p.content, filename_suffix) > 0
      union
      select 'blog', c.slug from public.blog_categories c where strpos(c.image_key, filename_suffix) > 0
      union
      select 'product', p.slug from public.catalog_products p
        where strpos(p.image_keys::text, filename_suffix) > 0 or strpos(p.detail_content::text, filename_suffix) > 0
      union
      select 'product', v.product_slug from public.catalog_variants v where strpos(v.image_keys::text, filename_suffix) > 0
      union
      select 'site', m.language from public.storefront_menus m where strpos(m.items::text, filename_suffix) > 0
      union
      select 'site', b.position from public.storefront_banners b where strpos(b."imageKey", filename_suffix) > 0
      union
      select 'site', b.slug from public.catalog_brands b where strpos(b.logo, filename_suffix) > 0
      union
      select 'site', c.slug from public.catalog_categories c where strpos(c.image_key, filename_suffix) > 0
      union
      select 'site', c.key from public.storefront_config c
        where commerce_private.is_public_storefront_config_key(c.key) and strpos(c.value, filename_suffix) > 0
      union
      select 'media', m.file_name from public.media_assets m
        where m.storage_key <> asset_key and strpos(m.poster_url, filename_suffix) > 0
    ) refs order by refs.kind, refs.label limit 50;
end;
$_$;

CREATE FUNCTION public.read_storefront_config(requested_keys text[] DEFAULT NULL::text[]) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(jsonb_object_agg(config.key, config.value), '{}'::jsonb)
  from (
    select key, value from public.storefront_config
    union all
    select 'storefront.dataRevision', revision::text
    from public.storefront_config_revision
  ) config
  where commerce_private.is_public_storefront_config_key(config.key)
    and (requested_keys is null or config.key = any(requested_keys));
$$;

CREATE FUNCTION public.save_gen3_config_entries(settings jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  entry record;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  if jsonb_typeof(settings) is distinct from 'object' then raise invalid_parameter_value; end if;
  for entry in select key, value from jsonb_each_text(settings) loop
    if entry.value is null then raise invalid_parameter_value; end if;
    if commerce_private.is_public_storefront_config_key(entry.key)
      and entry.key <> 'storefront.dataRevision' then
      insert into public.storefront_config (key, value)
      values (entry.key, entry.value)
      on conflict (key) do update set value = excluded.value;
    elsif commerce_private.is_credential_setting(entry.key)
      or entry.key = 'email.smtpPassword' then
      raise exception 'Secrets belong in Amplify Gen 3 secrets' using errcode = '22023';
    elsif commerce_private.is_email_setting(entry.key) then
      insert into public.storefront_config (key, value)
      values (entry.key, entry.value)
      on conflict (key) do update set value = excluded.value;
    else
      raise exception 'Unsupported storefront configuration' using errcode = '22023';
    end if;
  end loop;
  perform commerce_private.advance_storefront_revision();
end;
$$;

CREATE FUNCTION public.save_storefront_config(config_key text, config_value text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then
    raise insufficient_privilege;
  end if;
  if commerce_private.is_public_storefront_config_key(config_key) is not true
    or config_key = 'storefront.dataRevision' or config_value is null then
    raise invalid_parameter_value using message = 'Unsupported storefront configuration';
  end if;
  insert into public.storefront_config (key, value)
  values (config_key, config_value)
  on conflict (key) do update set value = excluded.value;
  perform commerce_private.advance_storefront_revision();
end;
$$;
