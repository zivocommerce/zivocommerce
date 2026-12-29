-- Campaign pricing, coupons, and default SKU offers.

set check_function_bodies = false;

CREATE FUNCTION commerce_private.catalog_item_unit_price(target_slug text, list_price numeric, target_variant uuid) RETURNS numeric
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select least(list_price, min(case kind
    when 'FIXED_AMOUNT' then case when amount < list_price then round(list_price-amount,2) end
    when 'FIXED_PRICE' then amount
    when 'PERCENTAGE' then nullif(round(list_price * (100 - amount) / 100, 2), 0)
  end))
  from (
    select rule->>'discountType' as kind,
      (rule->>'discountValue')::numeric as amount
    from public.catalog_promotions p
    cross join lateral (select coalesce(p.variant_rules->target_variant::text,
      p.variant_rules->('product:'||target_slug)) as rule) selected
    where p.promotion_type='ITEM_PERCENTAGE' and p.is_active
      and statement_timestamp() between p.start_date and p.end_date
      and target_slug=any(p.product_slugs)
      and p.variant_rules is not null
      and selected.rule is not null
  ) offers;
$$;

CREATE FUNCTION commerce_private.order_threshold_discount(target_order uuid, merchandise_subtotal numeric) RETURNS TABLE(amount numeric, promotion jsonb)
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select best.amount, jsonb_build_object('id', best.id, 'name', best.name,
    'discountType', best.discount_type, 'discountValue', best.discount_value,
    'minOrderAmount', best.min_order_amount)
  from (
    select p.*, least(merchandise_subtotal, round(case p.discount_type
      when 'FIXED_AMOUNT' then least(p.discount_value, merchandise_subtotal)
      else merchandise_subtotal * p.discount_value / 100
    end, 2)) as amount
    from public.catalog_promotions p
    where p.promotion_type = 'ORDER_THRESHOLD' and p.is_active
      and statement_timestamp() between p.start_date and p.end_date
      and p.min_order_amount <= case when cardinality(p.product_slugs) = 0
        then merchandise_subtotal
        else coalesce((
          select sum(i.subtotal) from public.commerce_order_items i
          where i.order_id = target_order and i.product_slug = any(p.product_slugs)
        ), 0) end
  ) best
  where best.amount > 0
  order by best.amount desc, best.priority desc, best.id
  limit 1;
$$;

CREATE FUNCTION commerce_private.protect_default_promotion() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
begin
  if tg_op='DELETE' or new.discount_type <> 'VARIANT_RULES' then
    raise exception 'Cannot remove the default promotion';
  end if;
  return new;
end $$;

CREATE FUNCTION commerce_private.release_cancelled_coupon() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  released_coupon uuid;
begin
  delete from public.coupon_redemptions where order_id = new.id
  returning coupon_id into released_coupon;
  if released_coupon is not null then
    update public.catalog_coupons set usage_count = usage_count - 1 where id = released_coupon;
  end if;
  return new;
end;
$$;

CREATE FUNCTION public.list_my_catalog_coupons() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  customer_id text := auth.uid();
  has_order boolean;
  coupons jsonb;
begin
  if customer_id is null or customer_id = '' then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.commerce_orders o
    where o.owner_id = customer_id and o.status = 'PAID'
  ) or exists (
    select 1 from public.coupon_redemptions r
    where r.owner_id = customer_id and r.first_order
  ) into has_order;

  with available as (
    select c.audience, c.end_date, c.code, jsonb_build_object(
      'id', c.id, 'code', c.code, 'name', c.name, 'description', c.description,
      'type', c.type, 'value', c.value, 'minOrderAmount', c.min_order_amount,
      'maxDiscountAmount', c.max_discount_amount, 'audience', c.audience,
      'startDate', c.start_date, 'endDate', c.end_date
    ) as coupon
    from public.catalog_coupons c
    where c.is_active and statement_timestamp() between c.start_date and c.end_date
      and (c.usage_limit is null or c.usage_count < c.usage_limit)
      and (
        c.audience = 'PUBLIC'
        or (c.audience = 'FIRST_ORDER' and not has_order)
        or (c.audience = 'ASSIGNED' and customer_id = any(c.allowed_owners))
      )
      and (
        select count(*) from public.coupon_redemptions r
        where r.coupon_id = c.id and r.owner_id = customer_id
      ) < c.per_user_limit
  )
  select jsonb_build_object(
    'shared', coalesce(jsonb_agg(coupon order by end_date, code)
      filter (where audience <> 'ASSIGNED'), '[]'::jsonb),
    'personal', coalesce(jsonb_agg(coupon order by end_date, code)
      filter (where audience = 'ASSIGNED'), '[]'::jsonb)
  ) into coupons from available;
  return coupons;
end;
$$;

CREATE FUNCTION public.set_default_variant_offer(target_id uuid, rule_type text, rule_value numeric, expected_rule jsonb) RETURNS void
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  base numeric;
  slug text;
  product_key text;
  rules jsonb;
begin
  if not commerce_private.is_catalog_admin() then raise insufficient_privilege; end if;
  select price,product_slug into strict base,slug from public.catalog_variants where id=target_id for share;
  select variant_rules into strict rules from public.catalog_promotions
    where discount_type='VARIANT_RULES' for update;
  product_key := 'product:' || slug;
  if rules ? product_key then
    rules := (rules - product_key) || (select jsonb_object_agg(id, rules -> product_key)
      from public.catalog_variants where product_slug=slug and (is_active or id=target_id));
  end if;
  if (rules -> target_id::text) is distinct from expected_rule then
    raise exception 'STALE_OFFER' using errcode='PT409';
  end if;
  if rule_type is null and rule_value is null then
    rules := rules - target_id::text;
  elsif rule_value > 0 and rule_value = round(rule_value,2) and
    ((rule_type='FIXED_AMOUNT' and rule_value < base) or (rule_type='FIXED_PRICE' and rule_value < base) or
     (rule_type='PERCENTAGE' and rule_value < 100 and round(base*(100-rule_value)/100,2) > 0
       and round(base*(100-rule_value)/100,2) < base)) then
    rules := rules || jsonb_build_object(target_id::text,
      jsonb_build_object('discountType',rule_type,'discountValue',rule_value));
  else
    raise invalid_parameter_value;
  end if;
  update public.catalog_promotions set variant_rules=rules,
    variant_ids=array(select k::uuid from jsonb_object_keys(rules) k where k not like 'product:%' order by k),
    product_slugs=array(select distinct v.product_slug from public.catalog_variants v
      where rules ? v.id::text or rules ? ('product:'||v.product_slug) order by 1)
    where discount_type='VARIANT_RULES';
end $$;
