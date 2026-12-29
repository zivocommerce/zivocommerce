-- Catalog administration, product writes, and shipping templates.

set check_function_bodies = false;

CREATE FUNCTION commerce_private.set_catalog_category_path() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  parent_path text;
begin
  perform pg_advisory_xact_lock(41003, 2);
  if position('/' in new.slug) > 0 then
    raise exception 'Category slug cannot contain a slash' using errcode = '23514';
  end if;

  if new.parent_slug is null then
    new.full_path := new.slug;
    return new;
  end if;

  if exists (
    with recursive ancestors(slug, parent_slug) as (
      select p.slug, p.parent_slug from public.catalog_categories p where p.slug = new.parent_slug
      union
      select p.slug, p.parent_slug from public.catalog_categories p join ancestors a on p.slug = a.parent_slug
    )
    select 1 from ancestors where slug = new.slug
  ) then
    raise exception 'Category cannot be its own ancestor' using errcode = '23514';
  end if;

  select full_path into parent_path from public.catalog_categories where slug = new.parent_slug;
  if not found then raise exception 'Category parent not found' using errcode = '23503'; end if;
  new.full_path := parent_path || '/' || new.slug;
  return new;
end;
$$;

CREATE FUNCTION commerce_private.touch_catalog_product() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  new.updated_at := now();
  return new;
end;
$$;

CREATE FUNCTION commerce_private.update_catalog_descendant_paths() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  update public.catalog_categories
  set full_path = new.full_path || substr(full_path, length(old.full_path) + 1)
  where left(full_path, length(old.full_path) + 1) = old.full_path || '/';
  return new;
end;
$$;

CREATE FUNCTION public.add_catalog_brand_groups(brand_key text, group_ids uuid[]) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Catalog administrator required' using errcode = '42501';
  end if;

  perform 1 from public.catalog_brands where slug = brand_key for no key update;
  if not found then
    raise exception 'Brand not found' using errcode = 'P0002';
  end if;

  insert into public.catalog_brand_group_members (brand_slug, brand_group_id)
  select brand_key, group_id from unnest(group_ids) as selected(group_id)
  on conflict (brand_slug, brand_group_id) do nothing;
end;
$$;

CREATE FUNCTION public.archive_catalog_product(target_slug text) RETURNS boolean
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Catalog administrator required' using errcode = '42501';
  end if;

  update public.catalog_products
  set is_published = false, archived_at = coalesce(archived_at, statement_timestamp())
  where slug = target_slug;
  if not found then return false; end if;

  update public.catalog_variants set is_active = false
  where product_slug = target_slug and is_active;
  return true;
end;
$$;

CREATE FUNCTION public.assign_shipping_template(variant_ids uuid[], template_id uuid, previous_template_id uuid DEFAULT NULL::uuid) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  changed integer;
  expected integer;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Catalog administrator required' using errcode = '42501';
  end if;
  if variant_ids is null or cardinality(variant_ids) = 0 or array_position(variant_ids, null) is not null then
    raise exception 'Select at least one SKU' using errcode = '22023';
  end if;
  if template_id is not null then
    perform id from public.shipping_templates where id = template_id for key share;
    if not found then raise exception 'Shipping template not found' using errcode = '23503'; end if;
  end if;

  select count(distinct variant_id) into expected from unnest(variant_ids) as selected(variant_id);
  perform v.id from public.catalog_variants v where v.id = any(variant_ids)
  order by v.id for no key update;

  update public.catalog_variants v set shipping_template_id = template_id
  where v.id = any(variant_ids)
    and (template_id is null or v.is_active)
    and (previous_template_id is null or v.shipping_template_id = previous_template_id);
  get diagnostics changed = row_count;
  if changed <> expected then
    raise exception 'One or more SKUs changed or are unavailable' using errcode = 'PT409';
  end if;
  return changed;
end;
$$;

CREATE FUNCTION public.can_manage_catalog() RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select commerce_private.is_catalog_admin();
$$;

CREATE FUNCTION public.first_catalog_admin_available() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select not exists (select 1 from public.catalog_admins);
$$;

CREATE FUNCTION public.grant_first_catalog_admin(target_user text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if target_user is null or btrim(target_user) = '' then
    return 'invalid';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(20261204, 1);
  if exists (select 1 from public.catalog_admins) then
    return 'taken';
  end if;

  insert into public.catalog_admins (user_id) values (target_user);
  return 'claimed';
end;
$$;

CREATE FUNCTION public.import_catalog_product(product jsonb, variants jsonb, tag_slugs text[], settings jsonb, shipping_template_id uuid) RETURNS uuid[]
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  variant_ids uuid[];
begin
  variant_ids := public.save_catalog_product_with_settings('create', product, variants, tag_slugs, settings);
  if shipping_template_id is not null and cardinality(variant_ids) > 0 then
    perform public.assign_shipping_template(variant_ids, shipping_template_id);
  end if;
  -- Apply the product pack’s salePrice to the default campaign atomically.
  perform public.set_default_variant_offer(v.id, 'FIXED_PRICE', source.import_offer, null)
  from jsonb_to_recordset(variants) as source(sku text, import_offer numeric)
  join public.catalog_variants v on v.sku = source.sku and v.id = any(variant_ids)
  where source.import_offer is not null;
  return variant_ids;
end;
$$;

CREATE FUNCTION public.quick_edit_catalog_variants(target_slug text, edits jsonb) RETURNS boolean
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  patch record;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Catalog administrator required' using errcode = '42501';
  end if;
  if jsonb_typeof(edits) is distinct from 'array' or jsonb_array_length(edits) = 0 then
    raise exception 'Variant edits are required' using errcode = '22023';
  end if;

  -- Match the parent-before-variant lock order used by checkout and catalog writes.
  update public.catalog_products set updated_at = now()
  where slug = target_slug and archived_at is null;
  if not found then return false; end if;

  if exists (
    select 1 from jsonb_to_recordset(edits) as item(id uuid)
    group by id having count(*) > 1
  ) then
    raise exception 'Duplicate variant edits' using errcode = '22023';
  end if;

  for patch in
    select * from jsonb_to_recordset(edits) as item(
      id uuid, price numeric,  stock integer, expected_stock integer,
      sold_individually boolean, out_of_stock_reason text, out_of_stock_message jsonb
    ) order by id
  loop
    if patch.stock is not null and patch.expected_stock is null then
      raise exception 'Expected stock is required' using errcode = '22023';
    end if;

    update public.catalog_variants set
      price = patch.price,
      
      stock = coalesce(patch.stock, stock),
      sold_individually = patch.sold_individually,
      out_of_stock_reason = patch.out_of_stock_reason,
      out_of_stock_message = patch.out_of_stock_message
    where id = patch.id and product_slug = target_slug and is_active
      and (patch.stock is null or stock = patch.expected_stock);

    if not found then
      raise exception 'Variant changed or no longer belongs to the product' using errcode = 'PT409';
    end if;
  end loop;

  return true;
end;
$$;

CREATE FUNCTION public.save_catalog_brand(mode text, brand jsonb, group_ids uuid[]) RETURNS text
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  item public.catalog_brands;
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Catalog administrator required' using errcode = '42501';
  end if;
  if mode is null or mode not in ('create', 'update') or group_ids is null
      or jsonb_typeof(brand) is distinct from 'object' then
    raise exception 'Invalid brand payload' using errcode = '22023';
  end if;

  item := jsonb_populate_record(null::public.catalog_brands, brand);
  if mode = 'create' then
    insert into public.catalog_brands (slug, name) values (item.slug, item.name);
  end if;
  update public.catalog_brands set
    name = item.name, description = item.description, logo = item.logo, website = item.website,
    sort_order = coalesce(item.sort_order, 0), is_active = coalesce(item.is_active, true),
    seo_title = item.seo_title, seo_description = item.seo_description
  where slug = item.slug;
  if not found then raise exception 'Brand not found' using errcode = 'P0002'; end if;

  delete from public.catalog_brand_group_members where brand_slug = item.slug;
  insert into public.catalog_brand_group_members (brand_slug, brand_group_id)
  select distinct item.slug, group_id from unnest(group_ids) as selected(group_id);
  return item.slug;
end;
$$;

CREATE FUNCTION public.save_catalog_product(mode text, product jsonb, variants jsonb, tag_slugs text[] DEFAULT '{}'::text[]) RETURNS uuid[]
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  product_data public.catalog_products;
  variant_data public.catalog_variants;
  saved_id uuid;
  saved_ids uuid[] := '{}';
begin
  if not commerce_private.is_catalog_admin() then
    raise exception 'Catalog administrator required' using errcode = '42501';
  end if;

  if mode is null or mode not in ('create', 'update')
    or jsonb_typeof(product) is distinct from 'object'
    or jsonb_typeof(variants) is distinct from 'array'
    or tag_slugs is null then
    raise exception 'Invalid catalog payload' using errcode = '22023';
  end if;

  product_data := jsonb_populate_record(null::public.catalog_products, product);

  if mode = 'create' then
    insert into public.catalog_products (slug, name)
    values (product_data.slug, product_data.name);
  end if;

  -- The product update locks this aggregate before touching its SKU rows.
  update public.catalog_products set
    name = product_data.name,
    description = product_data.description,
    detail_content = product_data.detail_content,
    specifications = product_data.specifications,
    seo_title = product_data.seo_title,
    seo_description = product_data.seo_description,
    brand_slug = product_data.brand_slug,
    category_slug = product_data.category_slug,
    image_keys = coalesce(product_data.image_keys, '{}'),
    fulfillment_type = coalesce(product_data.fulfillment_type, 'PHYSICAL'),
    currency = coalesce(product_data.currency, 'USD'),
    has_variants = coalesce(product_data.has_variants, false),
    is_published = coalesce(product_data.is_published, false),
    sale_start_at = product_data.sale_start_at,
    sort_order = coalesce(product_data.sort_order, 0)
  where slug = product_data.slug;
  if not found then
    raise exception 'Catalog product not found' using errcode = 'P0002';
  end if;

  for variant_data in
    select * from jsonb_populate_recordset(null::public.catalog_variants, variants)
  loop
    if variant_data.id is not null and (
      variant_data.id = any(saved_ids) or not exists (
        select 1 from public.catalog_variants v
        where v.id = variant_data.id and v.product_slug = product_data.slug
      )
    ) then
      raise exception 'Invalid or duplicate variant ID' using errcode = '22023';
    end if;

    insert into public.catalog_variants (
      id, product_slug, sku, variant_name, price,  stock, attributes, image_keys,
      sold_individually, out_of_stock_reason, out_of_stock_message, external_link,
      sort_order, is_active
    ) values (
      coalesce(variant_data.id, gen_random_uuid()), product_data.slug,
      variant_data.sku, variant_data.variant_name, variant_data.price, 
      coalesce(variant_data.stock, 0), coalesce(variant_data.attributes, '{}'),
      coalesce(variant_data.image_keys, '{}'), coalesce(variant_data.sold_individually, false),
      variant_data.out_of_stock_reason, variant_data.out_of_stock_message,
      variant_data.external_link, coalesce(variant_data.sort_order, cardinality(saved_ids)),
      coalesce(variant_data.is_active, true)
    )
    on conflict (id) do update set
      sku = excluded.sku, variant_name = excluded.variant_name,
      price = excluded.price,
      
      stock = excluded.stock,
      attributes = excluded.attributes,
      image_keys = excluded.image_keys,
      sold_individually = excluded.sold_individually,
      out_of_stock_reason = excluded.out_of_stock_reason,
      out_of_stock_message = excluded.out_of_stock_message,
      external_link = excluded.external_link,
      sort_order = excluded.sort_order,
      is_active = excluded.is_active
    where catalog_variants.product_slug = excluded.product_slug
    returning id into strict saved_id;

    saved_ids := array_append(saved_ids, saved_id);
  end loop;

  update public.catalog_variants set is_active = false
  where product_slug = product_data.slug and is_active and id <> all(saved_ids);

  delete from public.catalog_product_tags where product_slug = product_data.slug;
  insert into public.catalog_product_tags (product_slug, tag_slug)
  select distinct product_data.slug, tag_slug from unnest(tag_slugs) as t(tag_slug);

  return saved_ids;
end;
$$;

CREATE FUNCTION public.save_catalog_product_with_settings(mode text, product jsonb, variants jsonb, tag_slugs text[], settings jsonb) RETURNS uuid[]
    LANGUAGE plpgsql SECURITY INVOKER
    SET search_path TO ''
    AS $$
declare
  variant_ids uuid[];
  fields public.catalog_product_settings;
begin
  variant_ids := public.save_catalog_product(mode, product, variants, tag_slugs);
  fields := jsonb_populate_record(null::public.catalog_product_settings, settings);
  insert into public.catalog_product_settings (
    product_slug, weight, dimensions, referral_commission_rate, referral_commission_excluded
  ) values (
    product ->> 'slug', fields.weight, fields.dimensions, fields.referral_commission_rate,
    coalesce(fields.referral_commission_excluded, false)
  )
  on conflict (product_slug) do update set
    weight = excluded.weight,
    dimensions = excluded.dimensions,
    referral_commission_rate = excluded.referral_commission_rate,
    referral_commission_excluded = excluded.referral_commission_excluded;
  return variant_ids;
end;
$$;
