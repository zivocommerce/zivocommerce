-- Current catalog, checkout, storefront, account, and admin tables.

create schema if not exists commerce_private;
revoke all on schema commerce_private from public, anon, authenticated;
grant usage on schema commerce_private to authenticated;

CREATE TABLE public.admin_audit_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    occurred_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    actor_id text NOT NULL,
    actor_type text NOT NULL,
    actor_email text,
    action text NOT NULL,
    category text NOT NULL,
    resource_type text NOT NULL,
    resource_id text NOT NULL,
    order_id uuid,
    summary text NOT NULL,
    before_data jsonb,
    after_data jsonb
);

CREATE TABLE public.catalog_admins (
    user_id text NOT NULL
);

CREATE TABLE public.commission_transactions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    referrer_id text NOT NULL,
    buyer_id text,
    amount numeric NOT NULL,
    order_total numeric NOT NULL,
    currency text NOT NULL,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT commission_transactions_amount_check CHECK ((amount > (0)::numeric))
);

CREATE TABLE public.coupon_redemptions (
    order_id uuid NOT NULL,
    coupon_id uuid,
    owner_id text NOT NULL,
    first_order boolean NOT NULL
);

CREATE TABLE public.mail_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scope text NOT NULL,
    ip_hash text NOT NULL,
    email_hash text NOT NULL,
    sent_at timestamp with time zone NOT NULL
);

CREATE TABLE public.notification_sends (
    id uuid NOT NULL,
    sender_id text NOT NULL,
    sender_email text NOT NULL,
    payload jsonb NOT NULL,
    recipient_count integer DEFAULT 0 NOT NULL
);

CREATE TABLE public.order_email_jobs (
    notification_id uuid NOT NULL,
    email_status text NOT NULL,
    state text DEFAULT 'QUEUED'::text NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT order_email_jobs_state_check CHECK ((state = ANY (ARRAY['QUEUED'::text, 'CLAIMED'::text, 'SKIPPED'::text])))
);

CREATE TABLE public.payment_events (
    provider text NOT NULL,
    provider_event_id text NOT NULL,
    provider_payment_id text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.payment_receipts (
    provider text NOT NULL,
    provider_payment_id text NOT NULL,
    order_id uuid NOT NULL,
    amount numeric NOT NULL,
    currency text NOT NULL,
    disposition text NOT NULL,
    received_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_at timestamp with time zone,
    reviewed_by text,
    review_note text,
    CONSTRAINT payment_receipts_amount_check CHECK (((amount >= (0)::numeric) AND (amount < 'Infinity'::numeric))),
    CONSTRAINT payment_receipts_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT payment_receipts_disposition_check CHECK ((disposition = ANY (ARRAY['APPLIED'::text, 'REVIEW_AMOUNT_MISMATCH'::text, 'REVIEW_ORDER_CLOSED'::text, 'REVIEW_ALREADY_PAID'::text])))
);

CREATE TABLE public.referral_codes (
    user_id text NOT NULL,
    code text NOT NULL,
    CONSTRAINT referral_codes_code_check CHECK ((code ~ '^[A-Za-z0-9]{8}$'::text))
);

CREATE TABLE public.referrer_balances (
    user_id text NOT NULL,
    currency text NOT NULL,
    available numeric DEFAULT 0 NOT NULL,
    pending numeric DEFAULT 0 NOT NULL,
    lifetime numeric DEFAULT 0 NOT NULL,
    CONSTRAINT referrer_balances_available_check CHECK ((available >= (0)::numeric)),
    CONSTRAINT referrer_balances_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT referrer_balances_lifetime_check CHECK ((lifetime >= (0)::numeric)),
    CONSTRAINT referrer_balances_pending_check CHECK ((pending >= (0)::numeric))
);

CREATE TABLE public.signup_referrals (
    member_id text NOT NULL,
    parent_id text,
    CONSTRAINT signup_referrals_check CHECK ((member_id <> parent_id))
);

CREATE TABLE public.storefront_config (
    key text NOT NULL,
    value text NOT NULL
);

CREATE TABLE public.storefront_config_revision (
    singleton boolean DEFAULT true NOT NULL,
    revision bigint DEFAULT 0 NOT NULL,
    CONSTRAINT storefront_config_revision_singleton_check CHECK (singleton)
);

CREATE TABLE public.storefront_roles (
    user_id text NOT NULL,
    role text NOT NULL,
    CONSTRAINT storefront_roles_role_check CHECK ((role = ANY (ARRAY['customer'::text, 'affiliate'::text])))
);

CREATE TABLE public.support_attachment_grants (
    key text NOT NULL,
    ticket_id uuid NOT NULL,
    uploader_id text NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:30:00'::interval) NOT NULL
);

CREATE TABLE public.verification_returns (
    receipt uuid DEFAULT gen_random_uuid() NOT NULL,
    recipient bytea NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '24:00:00'::interval) NOT NULL
);

CREATE FUNCTION commerce_private.valid_item_rules(rules jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT SET search_path TO '' AS $$
  SELECT CASE WHEN jsonb_typeof(rules) <> 'object' THEN false ELSE
    NOT EXISTS (
      SELECT FROM jsonb_each(rules) entry
      WHERE NOT COALESCE(
        btrim(entry.key) <> '' AND entry.key = btrim(entry.key)
        AND entry.value->>'discountType' IN ('FIXED_PRICE', 'FIXED_AMOUNT', 'PERCENTAGE')
        AND CASE WHEN jsonb_typeof(entry.value->'discountValue') = 'number' THEN
          (entry.value->>'discountValue')::numeric > 0
          AND (entry.value->>'discountValue')::numeric = round((entry.value->>'discountValue')::numeric, 2)
          AND (entry.value->>'discountType' <> 'PERCENTAGE' OR (entry.value->>'discountValue')::numeric < 100)
        ELSE false END, false)
    ) END;
$$;
REVOKE ALL ON FUNCTION commerce_private.valid_item_rules(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION commerce_private.valid_item_rules(jsonb) TO authenticated;

CREATE TABLE public.catalog_promotions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name jsonb NOT NULL,
    start_date timestamp with time zone NOT NULL,
    end_date timestamp with time zone NOT NULL,
    promotion_type text NOT NULL,
    product_slugs text[] DEFAULT '{}'::text[] NOT NULL,
    discount_type text NOT NULL,
    discount_value numeric,
    min_order_amount numeric,
    priority integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    variant_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    variant_rules jsonb,
    slug text,
    CONSTRAINT catalog_promotion_rule CHECK (
      (promotion_type = 'ITEM_PERCENTAGE' AND discount_value IS NULL AND min_order_amount IS NULL
       AND variant_rules IS NOT NULL AND commerce_private.valid_item_rules(variant_rules)
       AND (discount_type = 'VARIANT_RULES' OR
            (discount_type = 'ITEM_RULES' AND cardinality(product_slugs) > 0 AND variant_rules <> '{}')))
      OR
      (promotion_type = 'ORDER_THRESHOLD' AND variant_rules IS NULL AND cardinality(variant_ids) = 0
       AND discount_type IN ('PERCENTAGE', 'FIXED_AMOUNT') AND discount_value IS NOT NULL
       AND min_order_amount IS NOT NULL AND min_order_amount > 0 AND min_order_amount < 'Infinity')
    ),
    CONSTRAINT catalog_promotions_check CHECK ((end_date > start_date)),
    CONSTRAINT catalog_promotions_check1 CHECK (((discount_type <> 'PERCENTAGE'::text) OR (discount_value <= (100)::numeric))),
    CONSTRAINT catalog_promotions_discount_value_check CHECK (((discount_value > (0)::numeric) AND (discount_value < 'Infinity'::numeric))),
    CONSTRAINT catalog_promotions_name_check CHECK (((jsonb_typeof(name) = 'object'::text) AND (name <> '{}'::jsonb))),
    CONSTRAINT catalog_promotions_promotion_type_check CHECK ((promotion_type = ANY (ARRAY['ITEM_PERCENTAGE'::text, 'ORDER_THRESHOLD'::text]))),
    CONSTRAINT promotion_slug_valid CHECK ((((promotion_type = 'ORDER_THRESHOLD'::text) AND (slug IS NULL)) OR ((promotion_type = 'ITEM_PERCENTAGE'::text) AND (slug IS NOT NULL) AND (length(slug) <= 120) AND (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND ((slug = 'special-offers'::text) = (discount_type = 'VARIANT_RULES'::text)))))
);

CREATE TABLE public.admin_inbound_email (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_key text NOT NULL,
    from_address text NOT NULL,
    to_address text NOT NULL,
    subject text NOT NULL,
    body_text text,
    body_html text,
    received_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    read_at timestamp with time zone
);

CREATE TABLE public.admin_inbox_sync_cursor (
    mailbox_key text NOT NULL,
    last_uid bigint NOT NULL,
    CONSTRAINT admin_inbox_sync_cursor_last_uid_check CHECK (((last_uid >= 0) AND (last_uid <= '4294967295'::bigint)))
);

CREATE TABLE public.admin_outbound_email (
    id uuid NOT NULL,
    sent_by text NOT NULL,
    from_address text NOT NULL,
    to_address text NOT NULL,
    subject text NOT NULL,
    body_text text NOT NULL,
    body_html text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    provider_message_id text,
    sent_at timestamp with time zone,
    CONSTRAINT admin_outbound_email_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'SENT'::text, 'FAILED'::text])))
);

CREATE TABLE public.admin_todos (
    id text DEFAULT (gen_random_uuid())::text NOT NULL,
    title text NOT NULL,
    category text,
    notes text,
    is_done boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT admin_todos_title_check CHECK ((btrim(title) <> ''::text))
);

CREATE TABLE public.blog_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    full_path text NOT NULL,
    parent_id uuid,
    name jsonb NOT NULL,
    description jsonb,
    image_key text,
    seo_title jsonb,
    seo_description jsonb,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT blog_categories_check CHECK ((id <> parent_id)),
    CONSTRAINT blog_categories_name_check CHECK ((jsonb_typeof(name) = 'object'::text)),
    CONSTRAINT blog_categories_slug_check CHECK ((btrim(slug) <> ''::text))
);

CREATE TABLE public.blog_posts (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    language text NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    excerpt text,
    category_id uuid NOT NULL,
    cover_image_key text,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    seo_title text,
    seo_description text,
    is_published boolean DEFAULT false NOT NULL,
    published_at timestamp with time zone,
    view_count integer DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT blog_posts_check CHECK (((NOT is_published) OR (published_at IS NOT NULL))),
    CONSTRAINT blog_posts_language_check CHECK ((btrim(language) <> ''::text)),
    CONSTRAINT blog_posts_slug_check CHECK ((btrim(slug) <> ''::text)),
    CONSTRAINT blog_posts_title_check CHECK ((btrim(title) <> ''::text)),
    CONSTRAINT blog_posts_view_count_check CHECK ((view_count >= 0))
);

CREATE TABLE public.cart_items (
    owner_id text DEFAULT auth.uid() NOT NULL,
    variant_id uuid NOT NULL,
    quantity integer NOT NULL,
    added_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    updated_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT cart_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 999)))
);

CREATE TABLE public.catalog_brand_group_members (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    brand_slug text NOT NULL,
    brand_group_id uuid NOT NULL
);

CREATE TABLE public.catalog_brand_groups (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name jsonb NOT NULL,
    description jsonb,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT catalog_brand_groups_name_check CHECK ((jsonb_typeof(name) = 'object'::text))
);

CREATE TABLE public.catalog_brands (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name jsonb NOT NULL,
    logo text,
    is_active boolean DEFAULT true NOT NULL,
    description jsonb,
    seo_title jsonb,
    seo_description jsonb,
    website text,
    sort_order integer DEFAULT 0 NOT NULL,
    CONSTRAINT catalog_brands_name_check CHECK ((jsonb_typeof(name) = 'object'::text)),
    CONSTRAINT catalog_brands_slug_check CHECK ((btrim(slug) <> ''::text)),
    CONSTRAINT catalog_brands_website_check CHECK ((website ~* '^https?://'::text))
);

CREATE TABLE public.catalog_categories (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name jsonb NOT NULL,
    parent_slug text,
    full_path text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    description jsonb,
    seo_title jsonb,
    seo_description jsonb,
    image_key text,
    sort_order integer DEFAULT 0 NOT NULL,
    return_policy text DEFAULT 'STANDARD'::text NOT NULL,
    CONSTRAINT catalog_categories_check CHECK ((slug <> parent_slug)),
    CONSTRAINT catalog_categories_name_check CHECK ((jsonb_typeof(name) = 'object'::text)),
    CONSTRAINT catalog_categories_return_policy_check CHECK ((return_policy = ANY (ARRAY['STANDARD'::text, 'NOT_RETURNABLE'::text]))),
    CONSTRAINT catalog_categories_slug_check CHECK ((btrim(slug) <> ''::text))
);

CREATE TABLE public.catalog_coupons (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name jsonb NOT NULL,
    description jsonb,
    type text NOT NULL,
    value numeric NOT NULL,
    min_order_amount numeric,
    max_discount_amount numeric,
    audience text NOT NULL,
    allowed_owners text[] DEFAULT '{}'::text[] NOT NULL,
    start_date timestamp with time zone NOT NULL,
    end_date timestamp with time zone NOT NULL,
    usage_limit integer,
    usage_count integer DEFAULT 0 NOT NULL,
    per_user_limit integer DEFAULT 1 NOT NULL,
    stackable_with_threshold boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    CONSTRAINT catalog_coupons_allowed_owners_check CHECK ((array_position(allowed_owners, NULL::text) IS NULL)),
    CONSTRAINT catalog_coupons_audience_check CHECK ((audience = ANY (ARRAY['PUBLIC'::text, 'FIRST_ORDER'::text, 'ASSIGNED'::text]))),
    CONSTRAINT catalog_coupons_check CHECK ((end_date > start_date)),
    CONSTRAINT catalog_coupons_check1 CHECK (((type <> 'PERCENTAGE'::text) OR (value <= (100)::numeric))),
    CONSTRAINT catalog_coupons_check2 CHECK (((audience = 'ASSIGNED'::text) = (cardinality(allowed_owners) > 0))),
    CONSTRAINT catalog_coupons_code_check CHECK (((code = upper(btrim(code))) AND ((char_length(code) >= 1) AND (char_length(code) <= 100)))),
    CONSTRAINT catalog_coupons_description_check CHECK ((jsonb_typeof(description) = 'object'::text)),
    CONSTRAINT catalog_coupons_max_discount_amount_check CHECK (((max_discount_amount > (0)::numeric) AND (max_discount_amount < 'Infinity'::numeric))),
    CONSTRAINT catalog_coupons_min_order_amount_check CHECK (((min_order_amount > (0)::numeric) AND (min_order_amount < 'Infinity'::numeric))),
    CONSTRAINT catalog_coupons_name_check CHECK (((jsonb_typeof(name) = 'object'::text) AND (name <> '{}'::jsonb))),
    CONSTRAINT catalog_coupons_per_user_limit_check CHECK ((per_user_limit >= 1)),
    CONSTRAINT catalog_coupons_type_check CHECK ((type = ANY (ARRAY['PERCENTAGE'::text, 'FIXED_AMOUNT'::text]))),
    CONSTRAINT catalog_coupons_usage_count_check CHECK ((usage_count >= 0)),
    CONSTRAINT catalog_coupons_usage_limit_check CHECK ((usage_limit >= 0)),
    CONSTRAINT catalog_coupons_value_check CHECK (((value > (0)::numeric) AND (value < 'Infinity'::numeric)))
);

CREATE TABLE public.catalog_product_settings (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_slug text NOT NULL,
    weight numeric,
    dimensions jsonb,
    referral_commission_rate numeric,
    referral_commission_excluded boolean DEFAULT false NOT NULL,
    CONSTRAINT catalog_product_settings_dimensions_check CHECK ((jsonb_typeof(dimensions) = 'object'::text)),
    CONSTRAINT catalog_product_settings_referral_commission_rate_check CHECK (((referral_commission_rate >= (0)::numeric) AND (referral_commission_rate <= (1)::numeric))),
    CONSTRAINT catalog_product_settings_weight_check CHECK (((weight >= (0)::numeric) AND (weight < 'Infinity'::numeric)))
);

CREATE TABLE public.catalog_product_tags (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_slug text NOT NULL,
    tag_slug text NOT NULL
);

CREATE TABLE public.catalog_products (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name jsonb NOT NULL,
    description jsonb,
    detail_content jsonb,
    specifications jsonb,
    seo_title jsonb,
    seo_description jsonb,
    brand_slug text,
    category_slug text,
    image_keys text[] DEFAULT '{}'::text[] NOT NULL,
    fulfillment_type text DEFAULT 'PHYSICAL'::text NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    has_variants boolean DEFAULT false NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    sale_start_at timestamp with time zone,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    archived_at timestamp with time zone,
    CONSTRAINT archived_catalog_product_is_hidden CHECK (((archived_at IS NULL) OR (NOT is_published))),
    CONSTRAINT catalog_products_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT catalog_products_fulfillment_type_check CHECK ((fulfillment_type = ANY (ARRAY['PHYSICAL'::text, 'DIGITAL'::text, 'EXTERNAL'::text]))),
    CONSTRAINT catalog_products_name_check CHECK (((jsonb_typeof(name) = 'object'::text) AND (name <> '{}'::jsonb))),
    CONSTRAINT catalog_products_slug_check CHECK ((btrim(slug) <> ''::text))
);

CREATE TABLE public.catalog_tags (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name jsonb NOT NULL,
    color text,
    is_active boolean DEFAULT true NOT NULL,
    description jsonb,
    seo_title jsonb,
    seo_description jsonb,
    sort_order integer DEFAULT 0 NOT NULL,
    CONSTRAINT catalog_tags_name_check CHECK ((jsonb_typeof(name) = 'object'::text)),
    CONSTRAINT catalog_tags_slug_check CHECK ((btrim(slug) <> ''::text))
);

CREATE TABLE public.catalog_variants (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    product_slug text NOT NULL,
    sku text NOT NULL,
    price numeric NOT NULL,
    stock integer DEFAULT 0 NOT NULL,
    attributes jsonb DEFAULT '{}'::jsonb NOT NULL,
    image_keys text[] DEFAULT '{}'::text[] NOT NULL,
    sold_individually boolean DEFAULT false NOT NULL,
    out_of_stock_reason text,
    out_of_stock_message jsonb,
    external_link text,
    sort_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    shipping_template_id uuid,
    variant_name text,
    CONSTRAINT catalog_variants_attributes_check CHECK ((jsonb_typeof(attributes) = 'object'::text)),
    CONSTRAINT catalog_variants_external_link_check CHECK ((external_link ~* '^https?://'::text)),
    CONSTRAINT catalog_variants_price_check CHECK (((price >= (0)::numeric) AND (price < 'Infinity'::numeric))),
    CONSTRAINT catalog_variants_sku_check CHECK ((btrim(sku) <> ''::text)),
    CONSTRAINT catalog_variants_stock_check CHECK ((stock >= 0)),
    CONSTRAINT catalog_variants_variant_name_check CHECK (((char_length(variant_name) >= 1) AND (char_length(variant_name) <= 120)))
);

CREATE TABLE public.commerce_order_items (
    order_id uuid NOT NULL,
    variant_id uuid NOT NULL,
    product_slug text NOT NULL,
    product_name jsonb NOT NULL,
    sku text NOT NULL,
    attributes jsonb NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric NOT NULL,
    subtotal numeric GENERATED ALWAYS AS (((quantity)::numeric * unit_price)) STORED,
    fulfillment_type text DEFAULT 'DIGITAL'::text NOT NULL,
    shipped_quantity integer DEFAULT 0 NOT NULL,
    return_policy text DEFAULT 'STANDARD'::text NOT NULL,
    image_key text,
    CONSTRAINT commerce_order_items_check CHECK (((shipped_quantity >= 0) AND (shipped_quantity <= quantity))),
    CONSTRAINT commerce_order_items_fulfillment_type_check CHECK ((fulfillment_type = ANY (ARRAY['DIGITAL'::text, 'PHYSICAL'::text]))),
    CONSTRAINT commerce_order_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 999))),
    CONSTRAINT commerce_order_items_return_policy_check CHECK ((return_policy = ANY (ARRAY['STANDARD'::text, 'NOT_RETURNABLE'::text]))),
    CONSTRAINT commerce_order_items_unit_price_check CHECK (((unit_price >= (0)::numeric) AND (unit_price < 'Infinity'::numeric)))
);

CREATE TABLE public.commerce_order_price_adjustments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    variant_id uuid,
    kind text NOT NULL,
    original_amount numeric NOT NULL,
    next_amount numeric NOT NULL,
    reason text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT commerce_order_price_adjustments_kind_check CHECK ((kind = ANY (ARRAY['ITEM'::text, 'SHIPPING'::text])))
);

CREATE TABLE public.commerce_orders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id text DEFAULT auth.uid(),
    idempotency_key uuid NOT NULL,
    status text DEFAULT 'PENDING_PAYMENT'::text NOT NULL,
    currency text NOT NULL,
    total numeric DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    cancelled_at timestamp with time zone,
    payment_due_at timestamp with time zone DEFAULT (now() + '03:00:00'::interval) NOT NULL,
    paid_at timestamp with time zone,
    expired_at timestamp with time zone,
    delivery_method text DEFAULT 'DIGITAL'::text NOT NULL,
    shipping_address jsonb,
    shipping_fee numeric DEFAULT 0 NOT NULL,
    shipping_breakdown jsonb,
    pickup_point_id uuid,
    pickup_point_snapshot jsonb,
    pickup_contact jsonb,
    fulfillment_status text DEFAULT 'UNFULFILLED'::text NOT NULL,
    carrier text,
    tracking_number text,
    shipped_at timestamp with time zone,
    pickup_ready_at timestamp with time zone,
    fulfilled_at timestamp with time zone,
    archived_at timestamp with time zone,
    threshold_discount numeric DEFAULT 0 NOT NULL,
    threshold_promotion jsonb,
    coupon_discount numeric DEFAULT 0 NOT NULL,
    coupon_snapshot jsonb,
    referrer_user_id text,
    guest_email text,
    guest_access_token text,
    payment_method text,
    billing_address jsonb,
    order_number text NOT NULL,
    CONSTRAINT commerce_orders_coupon_discount_check CHECK ((coupon_discount >= (0)::numeric)),
    CONSTRAINT commerce_orders_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT commerce_orders_delivery_address_check CHECK ((((delivery_method = 'DIGITAL'::text) AND (shipping_address IS NULL) AND (shipping_fee = (0)::numeric)) OR ((delivery_method = 'SHIPPING'::text) AND (shipping_address IS NOT NULL) AND (jsonb_typeof(shipping_address) = 'object'::text)) OR ((delivery_method = 'PICKUP'::text) AND (shipping_address IS NULL) AND (shipping_fee = (0)::numeric) AND (pickup_point_snapshot IS NOT NULL) AND (jsonb_typeof(pickup_point_snapshot) = 'object'::text) AND (pickup_contact IS NOT NULL) AND (jsonb_typeof(pickup_contact) = 'object'::text)))),
    CONSTRAINT commerce_orders_delivery_method_check CHECK ((delivery_method = ANY (ARRAY['DIGITAL'::text, 'SHIPPING'::text, 'PICKUP'::text]))),
    CONSTRAINT commerce_orders_fulfillment_status_check CHECK ((fulfillment_status = ANY (ARRAY['UNFULFILLED'::text, 'PARTIALLY_SHIPPED'::text, 'SHIPPED'::text, 'READY_FOR_PICKUP'::text, 'FULFILLED'::text]))),
    CONSTRAINT commerce_orders_order_number_code CHECK ((order_number ~ '^[A-Z0-9]{8}$'::text)),
    CONSTRAINT commerce_orders_payment_method_check CHECK (((payment_method IS NULL) OR (payment_method = ANY (ARRAY['mock'::text, 'stripe'::text, 'paypal'::text])))),
    CONSTRAINT commerce_orders_shipping_fee_check CHECK (((shipping_fee >= (0)::numeric) AND (shipping_fee < 'Infinity'::numeric))),
    CONSTRAINT commerce_orders_status_check CHECK ((status = ANY (ARRAY['PENDING_PAYMENT'::text, 'PAID'::text, 'CANCELLED'::text, 'EXPIRED'::text]))),
    CONSTRAINT commerce_orders_threshold_discount_check CHECK ((threshold_discount >= (0)::numeric)),
    CONSTRAINT commerce_orders_total_check CHECK (((total >= (0)::numeric) AND (total < 'Infinity'::numeric)))
);

CREATE TABLE public.commerce_return_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    return_id uuid NOT NULL,
    status text NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT commerce_return_events_note_check CHECK ((char_length(note) <= 2000))
);

CREATE TABLE public.commerce_return_items (
    return_id uuid NOT NULL,
    order_id uuid NOT NULL,
    variant_id uuid NOT NULL,
    quantity integer NOT NULL,
    sku text NOT NULL,
    product_name jsonb NOT NULL,
    unit_price numeric NOT NULL,
    amount numeric GENERATED ALWAYS AS ((unit_price * (quantity)::numeric)) STORED,
    CONSTRAINT commerce_return_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 999))),
    CONSTRAINT commerce_return_items_unit_price_check CHECK (((unit_price >= (0)::numeric) AND (unit_price < 'Infinity'::numeric)))
);

CREATE TABLE public.commerce_returns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    request_id uuid NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    reason text NOT NULL,
    detail text,
    requested_amount numeric DEFAULT 0 NOT NULL,
    currency text NOT NULL,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    return_number text NOT NULL,
    CONSTRAINT commerce_returns_return_number_key UNIQUE (return_number),
    CONSTRAINT commerce_returns_return_number_format CHECK (return_number ~ '^[A-Z0-9]{8}-R[1-9][0-9]*$'),
    CONSTRAINT commerce_returns_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT commerce_returns_detail_check CHECK ((char_length(detail) <= 2000)),
    CONSTRAINT commerce_returns_reason_check CHECK ((reason = ANY (ARRAY['DEFECTIVE'::text, 'WRONG_ITEM'::text, 'NOT_AS_DESCRIBED'::text, 'CHANGED_MIND'::text, 'DAMAGED_IN_SHIPPING'::text, 'OTHER'::text]))),
    CONSTRAINT commerce_returns_requested_amount_check CHECK (((requested_amount >= (0)::numeric) AND (requested_amount < 'Infinity'::numeric))),
    CONSTRAINT commerce_returns_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'AWAITING_RETURN'::text, 'RETURN_RECEIVED'::text, 'REJECTED'::text, 'CANCELLED'::text])))
);

CREATE TABLE public.commerce_shipment_items (
    shipment_id uuid NOT NULL,
    order_id uuid NOT NULL,
    variant_id uuid NOT NULL,
    quantity integer NOT NULL,
    CONSTRAINT commerce_shipment_items_quantity_check CHECK (((quantity >= 1) AND (quantity <= 999)))
);

CREATE TABLE public.commerce_shipments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    carrier text NOT NULL,
    tracking_number text NOT NULL,
    shipped_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT commerce_shipments_carrier_check CHECK (((char_length(btrim(carrier)) >= 1) AND (char_length(btrim(carrier)) <= 100))),
    CONSTRAINT commerce_shipments_tracking_number_check CHECK (((char_length(btrim(tracking_number)) >= 1) AND (char_length(btrim(tracking_number)) <= 120)))
);

CREATE TABLE public.customer_addresses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id text DEFAULT auth.uid() NOT NULL,
    fields jsonb NOT NULL,
    is_default_shipping boolean DEFAULT false NOT NULL,
    is_default_billing boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT customer_addresses_fields_check CHECK ((jsonb_typeof(fields) = 'object'::text))
);

CREATE TABLE public.customer_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id text,
    order_id uuid,
    event text,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    read_at timestamp with time zone,
    send_id uuid,
    message_type text,
    title text,
    body text,
    link_url text,
    CONSTRAINT customer_notification_source CHECK ((((order_id IS NOT NULL) AND (event IS NOT NULL) AND (send_id IS NULL) AND (message_type IS NULL) AND (title IS NULL) AND (body IS NULL) AND (link_url IS NULL)) OR ((order_id IS NULL) AND (event IS NULL) AND (send_id IS NOT NULL) AND (message_type IS NOT NULL) AND (title IS NOT NULL) AND (body IS NOT NULL)))),
    CONSTRAINT customer_notifications_event_check CHECK ((event = ANY (ARRAY['PAID'::text, 'CANCELLED'::text, 'EXPIRED'::text, 'PARTIALLY_SHIPPED'::text, 'SHIPPED'::text, 'READY_FOR_PICKUP'::text, 'FULFILLED'::text]))),
    CONSTRAINT customer_notifications_message_type_check CHECK ((message_type = ANY (ARRAY['SYSTEM'::text, 'PROMOTION'::text, 'ORDER'::text]))),
    CONSTRAINT guest_notification_requires_order CHECK (((owner_id IS NOT NULL) OR (order_id IS NOT NULL)))
);

CREATE TABLE public.customer_preferences (
    owner_id text DEFAULT auth.uid() NOT NULL,
    preferred_language text NOT NULL,
    CONSTRAINT customer_preferences_preferred_language_check CHECK ((preferred_language = ANY (ARRAY['en'::text, 'zh'::text, 'ja'::text, 'ko'::text])))
);

CREATE TABLE public.media_assets (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    storage_key text NOT NULL,
    file_name text NOT NULL,
    content_type text NOT NULL,
    kind text NOT NULL,
    byte_size integer NOT NULL,
    width integer,
    height integer,
    alt text,
    title text,
    description text,
    poster_url text,
    is_deleting boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT media_assets_byte_size_check CHECK (((byte_size >= 1) AND (byte_size <= 52428800))),
    CONSTRAINT media_assets_check CHECK ((((kind = 'image'::text) AND (content_type = ANY (ARRAY['image/jpeg'::text, 'image/png'::text, 'image/webp'::text, 'image/gif'::text]))) OR ((kind = 'video'::text) AND (content_type = ANY (ARRAY['video/mp4'::text, 'video/webm'::text]))))),
    CONSTRAINT media_assets_file_name_check CHECK (((length(file_name) >= 1) AND (length(file_name) <= 255))),
    CONSTRAINT media_assets_height_check CHECK ((height > 0)),
    CONSTRAINT media_assets_storage_key_check CHECK ((storage_key ~ '^zivo-gallery/vault/([[:alnum:]][[:alnum:]-]{0,47}-)?[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}\.(jpg|png|webp|gif|mp4|webm)$'::text)),
    CONSTRAINT media_assets_width_check CHECK ((width > 0))
);

CREATE TABLE public.payout_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id text DEFAULT auth.uid() NOT NULL,
    amount numeric NOT NULL,
    currency text NOT NULL,
    method text NOT NULL,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'PENDING'::text NOT NULL,
    note text,
    reject_reason text,
    created_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT payout_requests_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT payout_requests_method_check CHECK ((method = 'TRANSFER'::text)),
    CONSTRAINT payout_requests_status_check CHECK ((status = ANY (ARRAY['PENDING'::text, 'PAID'::text, 'REJECTED'::text])))
);

CREATE TABLE public.pickup_points (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    code text,
    phone text,
    country text NOT NULL,
    province text,
    city text,
    district text,
    address_line1 text NOT NULL,
    address_line2 text,
    postal_code text,
    business_hours text,
    instructions text,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pickup_points_address_line1_check CHECK ((btrim(address_line1) <> ''::text)),
    CONSTRAINT pickup_points_country_check CHECK ((country ~ '^[A-Z]{2}$'::text)),
    CONSTRAINT pickup_points_name_check CHECK ((btrim(name) <> ''::text))
);

CREATE TABLE public.promotion_daily_stats (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    stat_key text NOT NULL,
    stat_date date NOT NULL,
    dimension text NOT NULL,
    dimension_value text NOT NULL,
    page_views integer DEFAULT 0 NOT NULL,
    product_views integer DEFAULT 0 NOT NULL,
    blog_views integer DEFAULT 0 NOT NULL,
    searches integer DEFAULT 0 NOT NULL,
    add_to_carts integer DEFAULT 0 NOT NULL,
    checkout_starts integer DEFAULT 0 NOT NULL,
    external_clicks integer DEFAULT 0 NOT NULL
);

CREATE TABLE public.shipping_settings (
    id boolean DEFAULT true NOT NULL,
    shipping_enabled boolean DEFAULT true NOT NULL,
    allowed_countries text[],
    pickup_enabled boolean DEFAULT false NOT NULL,
    CONSTRAINT shipping_settings_allowed_countries_check CHECK (((allowed_countries IS NULL) OR (cardinality(allowed_countries) > 0))),
    CONSTRAINT shipping_settings_id_check CHECK (id)
);

CREATE TABLE public.shipping_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    type text NOT NULL,
    config jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT shipping_templates_config_check CHECK (((jsonb_typeof(config) = 'object'::text) AND (config <> '{}'::jsonb))),
    CONSTRAINT shipping_templates_name_check CHECK ((btrim(name) <> ''::text)),
    CONSTRAINT shipping_templates_type_check CHECK ((type = ANY (ARRAY['quantity_based'::text, 'weight'::text, 'fixed'::text])))
);

CREATE TABLE public.storefront_banners (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text,
    subtitle text,
    "buttonText" text,
    "imageKey" text,
    url text,
    "position" text NOT NULL,
    locale text NOT NULL,
    "startDate" timestamp with time zone,
    "endDate" timestamp with time zone,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    "updatedAt" timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    "backgroundColor" text,
    slug text,
    eyebrow text,
    CONSTRAINT storefront_banner_supported_position CHECK (("position" = ANY (ARRAY['HOME'::text, 'BLOCK'::text, 'PAGE_HERO'::text, 'CTA'::text]))),
    CONSTRAINT storefront_banners_background_color_hex CHECK ((("backgroundColor" IS NULL) OR ("backgroundColor" ~ '^#[0-9A-Fa-f]{6}$'::text))),
    CONSTRAINT storefront_banners_image_key_present CHECK ((("imageKey" IS NULL) OR (btrim("imageKey") <> ''::text))),
    CONSTRAINT storefront_banners_position_check CHECK ((btrim("position") <> ''::text)),
    CONSTRAINT storefront_banners_locale_present CHECK ((btrim(locale) <> ''::text)),
    CONSTRAINT storefront_banners_slug_present CHECK (((slug IS NULL) OR (btrim(slug) <> ''::text))),
    CONSTRAINT storefront_banners_surface_present CHECK (((("imageKey" IS NOT NULL) AND (btrim("imageKey") <> ''::text)) OR (("backgroundColor" IS NOT NULL) AND (btrim("backgroundColor") <> ''::text))))
);

CREATE TABLE public.storefront_menus (
    row_id uuid DEFAULT gen_random_uuid() NOT NULL,
    language text NOT NULL,
    items jsonb NOT NULL,
    CONSTRAINT storefront_menus_items_check CHECK ((jsonb_typeof(items) = 'array'::text))
);

CREATE TABLE public.support_ticket_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid NOT NULL,
    body text NOT NULL,
    attachment_keys text[] DEFAULT '{}'::text[] NOT NULL,
    author_type text NOT NULL,
    author_name text,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT support_ticket_messages_attachment_keys_check CHECK ((cardinality(attachment_keys) <= 3)),
    CONSTRAINT support_ticket_messages_author_type_check CHECK ((author_type = ANY (ARRAY['USER'::text, 'ADMIN'::text]))),
    CONSTRAINT support_ticket_messages_body_check CHECK (((char_length(body) >= 1) AND (char_length(body) <= 10000)))
);

CREATE TABLE public.support_tickets (
    id uuid NOT NULL,
    owner_id text DEFAULT auth.uid() NOT NULL,
    ticket_number text NOT NULL,
    source text NOT NULL,
    category text NOT NULL,
    subject text NOT NULL,
    status text NOT NULL,
    user_email text NOT NULL,
    order_number text,
    last_message_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    last_message_by text NOT NULL,
    created_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    updated_at timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
    CONSTRAINT support_tickets_category_check CHECK ((category = ANY (ARRAY['ORDER'::text, 'PRODUCT'::text, 'PAYMENT'::text, 'ACCOUNT'::text, 'OTHER'::text]))),
    CONSTRAINT support_tickets_last_message_by_check CHECK ((last_message_by = ANY (ARRAY['USER'::text, 'ADMIN'::text]))),
    CONSTRAINT support_tickets_order_number_check CHECK ((char_length(order_number) <= 100)),
    CONSTRAINT support_tickets_source_check CHECK ((source = ANY (ARRAY['USER'::text, 'ADMIN'::text]))),
    CONSTRAINT support_tickets_status_check CHECK ((status = ANY (ARRAY['OPEN'::text, 'WAITING_USER'::text, 'WAITING_ADMIN'::text, 'RESOLVED'::text, 'CLOSED'::text]))),
    CONSTRAINT support_tickets_subject_check CHECK (((char_length(subject) >= 1) AND (char_length(subject) <= 200)))
);

CREATE TABLE public.visitor_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    visitor_id text NOT NULL,
    event_type text NOT NULL,
    occurred_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    path text,
    locale text,
    product_slug text,
    search_query text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL
);

CREATE TABLE public.visitor_sessions (
    visitor_id text NOT NULL,
    locale text,
    linked_owner text,
    ip_country text,
    ip_city text,
    first_seen_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    user_agent text,
    first_referrer text,
    traffic_source text,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    referral_code text,
    admin_note text,
    CONSTRAINT visitor_sessions_visitor_id_check CHECK (((char_length(visitor_id) >= 8) AND (char_length(visitor_id) <= 80)))
);

CREATE TABLE public.wishlist_items (
    owner_id text DEFAULT auth.uid() NOT NULL,
    variant_id uuid NOT NULL,
    product_slug text NOT NULL,
    note text DEFAULT ''::text NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT statement_timestamp() NOT NULL,
    CONSTRAINT wishlist_items_note_check CHECK ((char_length(note) <= 2000))
);

ALTER TABLE ONLY public.admin_audit_log
    ADD CONSTRAINT admin_audit_log_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.catalog_admins
    ADD CONSTRAINT catalog_admins_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.mail_attempts
    ADD CONSTRAINT mail_attempts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.commission_transactions
    ADD CONSTRAINT commission_transactions_order_id_key UNIQUE (order_id);

ALTER TABLE ONLY public.commission_transactions
    ADD CONSTRAINT commission_transactions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_pkey PRIMARY KEY (order_id);

ALTER TABLE ONLY public.notification_sends
    ADD CONSTRAINT notification_sends_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.order_email_jobs
    ADD CONSTRAINT order_email_jobs_pkey PRIMARY KEY (notification_id);

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_pkey PRIMARY KEY (provider, provider_event_id);

ALTER TABLE ONLY public.payment_receipts
    ADD CONSTRAINT payment_receipts_pkey PRIMARY KEY (provider, provider_payment_id);

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_code_key UNIQUE (code);

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.referrer_balances
    ADD CONSTRAINT referrer_balances_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.signup_referrals
    ADD CONSTRAINT signup_referrals_pkey PRIMARY KEY (member_id);

ALTER TABLE ONLY public.storefront_config
    ADD CONSTRAINT storefront_config_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.storefront_config_revision
    ADD CONSTRAINT storefront_config_revision_pkey PRIMARY KEY (singleton);

ALTER TABLE ONLY public.storefront_roles
    ADD CONSTRAINT storefront_roles_pkey PRIMARY KEY (user_id);

ALTER TABLE ONLY public.support_attachment_grants
    ADD CONSTRAINT support_attachment_grants_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.verification_returns
    ADD CONSTRAINT verification_returns_pkey PRIMARY KEY (receipt);

ALTER TABLE ONLY public.admin_inbound_email
    ADD CONSTRAINT admin_inbound_email_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_inbound_email
    ADD CONSTRAINT admin_inbound_email_source_key_key UNIQUE (source_key);

ALTER TABLE ONLY public.admin_inbox_sync_cursor
    ADD CONSTRAINT admin_inbox_sync_cursor_pkey PRIMARY KEY (mailbox_key);

ALTER TABLE ONLY public.admin_outbound_email
    ADD CONSTRAINT admin_outbound_email_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.admin_todos
    ADD CONSTRAINT admin_todos_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.blog_categories
    ADD CONSTRAINT blog_categories_full_path_key UNIQUE (full_path);

ALTER TABLE ONLY public.blog_categories
    ADD CONSTRAINT blog_categories_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.blog_categories
    ADD CONSTRAINT blog_categories_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.blog_posts
    ADD CONSTRAINT blog_posts_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT blog_posts_business_key UNIQUE (slug, language);

ALTER TABLE ONLY public.cart_items
    ADD CONSTRAINT cart_items_pkey PRIMARY KEY (owner_id, variant_id);

ALTER TABLE ONLY public.catalog_brand_group_members
    ADD CONSTRAINT catalog_brand_group_members_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_brand_group_members_business_key UNIQUE (brand_slug, brand_group_id);

ALTER TABLE ONLY public.catalog_brand_groups
    ADD CONSTRAINT catalog_brand_groups_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.catalog_brands
    ADD CONSTRAINT catalog_brands_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_brands_business_key UNIQUE (slug);

ALTER TABLE ONLY public.catalog_categories
    ADD CONSTRAINT catalog_categories_full_path_key UNIQUE (full_path);

ALTER TABLE ONLY public.catalog_categories
    ADD CONSTRAINT catalog_categories_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_categories_business_key UNIQUE (slug);

ALTER TABLE ONLY public.catalog_coupons
    ADD CONSTRAINT catalog_coupons_code_key UNIQUE (code);

ALTER TABLE ONLY public.catalog_coupons
    ADD CONSTRAINT catalog_coupons_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.catalog_product_settings
    ADD CONSTRAINT catalog_product_settings_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_product_settings_business_key UNIQUE (product_slug);

ALTER TABLE ONLY public.catalog_product_tags
    ADD CONSTRAINT catalog_product_tags_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_product_tags_business_key UNIQUE (product_slug, tag_slug);

ALTER TABLE ONLY public.catalog_products
    ADD CONSTRAINT catalog_products_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_products_business_key UNIQUE (slug);

ALTER TABLE ONLY public.catalog_promotions
    ADD CONSTRAINT catalog_promotions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.catalog_promotions
    ADD CONSTRAINT catalog_promotions_slug_key UNIQUE (slug);

ALTER TABLE ONLY public.catalog_tags
    ADD CONSTRAINT catalog_tags_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT catalog_tags_business_key UNIQUE (slug);

ALTER TABLE ONLY public.catalog_variants
    ADD CONSTRAINT catalog_variants_id_product_key UNIQUE (id, product_slug);

ALTER TABLE ONLY public.catalog_variants
    ADD CONSTRAINT catalog_variants_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.catalog_variants
    ADD CONSTRAINT catalog_variants_sku_key UNIQUE (sku);

ALTER TABLE ONLY public.commerce_order_items
    ADD CONSTRAINT commerce_order_items_pkey PRIMARY KEY (order_id, variant_id);

ALTER TABLE ONLY public.commerce_order_price_adjustments
    ADD CONSTRAINT commerce_order_price_adjustments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.commerce_orders
    ADD CONSTRAINT commerce_orders_guest_access_token_key UNIQUE (guest_access_token);

ALTER TABLE ONLY public.commerce_orders
    ADD CONSTRAINT commerce_orders_order_number_key UNIQUE (order_number);

ALTER TABLE ONLY public.commerce_orders
    ADD CONSTRAINT commerce_orders_owner_id_idempotency_key_key UNIQUE (owner_id, idempotency_key);

ALTER TABLE ONLY public.commerce_orders
    ADD CONSTRAINT commerce_orders_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.commerce_return_events
    ADD CONSTRAINT commerce_return_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.commerce_return_items
    ADD CONSTRAINT commerce_return_items_pkey PRIMARY KEY (return_id, variant_id);

ALTER TABLE ONLY public.commerce_returns
    ADD CONSTRAINT commerce_returns_id_order_id_key UNIQUE (id, order_id);

ALTER TABLE ONLY public.commerce_returns
    ADD CONSTRAINT commerce_returns_order_id_request_id_key UNIQUE (order_id, request_id);

ALTER TABLE ONLY public.commerce_returns
    ADD CONSTRAINT commerce_returns_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.commerce_shipment_items
    ADD CONSTRAINT commerce_shipment_items_pkey PRIMARY KEY (shipment_id, variant_id);

ALTER TABLE ONLY public.commerce_shipments
    ADD CONSTRAINT commerce_shipments_id_order_id_key UNIQUE (id, order_id);

ALTER TABLE ONLY public.commerce_shipments
    ADD CONSTRAINT commerce_shipments_order_id_carrier_tracking_number_key UNIQUE (order_id, carrier, tracking_number);

ALTER TABLE ONLY public.commerce_shipments
    ADD CONSTRAINT commerce_shipments_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_addresses
    ADD CONSTRAINT customer_addresses_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_notifications
    ADD CONSTRAINT customer_notifications_order_id_event_key UNIQUE (order_id, event);

ALTER TABLE ONLY public.customer_notifications
    ADD CONSTRAINT customer_notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.customer_preferences
    ADD CONSTRAINT customer_preferences_pkey PRIMARY KEY (owner_id);

ALTER TABLE ONLY public.media_assets
    ADD CONSTRAINT media_assets_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT media_assets_business_key UNIQUE (storage_key);

ALTER TABLE ONLY public.payout_requests
    ADD CONSTRAINT payout_requests_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.pickup_points
    ADD CONSTRAINT pickup_points_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.promotion_daily_stats
    ADD CONSTRAINT promotion_daily_stats_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT promotion_daily_stats_business_key UNIQUE (stat_key);

ALTER TABLE ONLY public.shipping_settings
    ADD CONSTRAINT shipping_settings_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.shipping_templates
    ADD CONSTRAINT shipping_templates_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.storefront_banners
    ADD CONSTRAINT storefront_banners_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.storefront_menus
    ADD CONSTRAINT storefront_menus_pkey PRIMARY KEY (row_id),
    ADD CONSTRAINT storefront_menus_business_key UNIQUE (language);

ALTER TABLE ONLY public.support_ticket_messages
    ADD CONSTRAINT support_ticket_messages_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.visitor_events
    ADD CONSTRAINT visitor_events_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.visitor_sessions
    ADD CONSTRAINT visitor_sessions_pkey PRIMARY KEY (visitor_id);

ALTER TABLE ONLY public.wishlist_items
    ADD CONSTRAINT wishlist_items_pkey PRIMARY KEY (owner_id, variant_id);

ALTER TABLE ONLY public.commission_transactions
    ADD CONSTRAINT commission_transactions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id);

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_coupon_id_fkey FOREIGN KEY (coupon_id) REFERENCES public.catalog_coupons(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.coupon_redemptions
    ADD CONSTRAINT coupon_redemptions_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id);

ALTER TABLE ONLY public.order_email_jobs
    ADD CONSTRAINT order_email_jobs_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES public.customer_notifications(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payment_events
    ADD CONSTRAINT payment_events_provider_provider_payment_id_fkey FOREIGN KEY (provider, provider_payment_id) REFERENCES public.payment_receipts(provider, provider_payment_id);

ALTER TABLE ONLY public.payment_receipts
    ADD CONSTRAINT payment_receipts_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id);

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.referrer_balances
    ADD CONSTRAINT referrer_balances_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth."user"(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.signup_referrals
    ADD CONSTRAINT signup_referrals_member_id_fkey FOREIGN KEY (member_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.signup_referrals
    ADD CONSTRAINT signup_referrals_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES auth."user"(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.storefront_roles
    ADD CONSTRAINT storefront_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.blog_categories
    ADD CONSTRAINT blog_categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.blog_categories(id);

ALTER TABLE ONLY public.blog_posts
    ADD CONSTRAINT blog_posts_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.blog_categories(id);

ALTER TABLE ONLY public.cart_items
    ADD CONSTRAINT cart_items_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.cart_items
    ADD CONSTRAINT cart_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.catalog_variants(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_brand_group_members
    ADD CONSTRAINT catalog_brand_group_members_brand_group_id_fkey FOREIGN KEY (brand_group_id) REFERENCES public.catalog_brand_groups(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_brand_group_members
    ADD CONSTRAINT catalog_brand_group_members_brand_slug_fkey FOREIGN KEY (brand_slug) REFERENCES public.catalog_brands(slug) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_categories
    ADD CONSTRAINT catalog_categories_parent_slug_fkey FOREIGN KEY (parent_slug) REFERENCES public.catalog_categories(slug);

ALTER TABLE ONLY public.catalog_product_settings
    ADD CONSTRAINT catalog_product_settings_product_slug_fkey FOREIGN KEY (product_slug) REFERENCES public.catalog_products(slug) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_product_tags
    ADD CONSTRAINT catalog_product_tags_product_slug_fkey FOREIGN KEY (product_slug) REFERENCES public.catalog_products(slug) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_product_tags
    ADD CONSTRAINT catalog_product_tags_tag_slug_fkey FOREIGN KEY (tag_slug) REFERENCES public.catalog_tags(slug) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_products
    ADD CONSTRAINT catalog_products_brand_slug_fkey FOREIGN KEY (brand_slug) REFERENCES public.catalog_brands(slug) ON DELETE SET NULL;

ALTER TABLE ONLY public.catalog_products
    ADD CONSTRAINT catalog_products_category_slug_fkey FOREIGN KEY (category_slug) REFERENCES public.catalog_categories(slug) ON DELETE SET NULL;

ALTER TABLE ONLY public.catalog_variants
    ADD CONSTRAINT catalog_variants_product_slug_fkey FOREIGN KEY (product_slug) REFERENCES public.catalog_products(slug) ON DELETE CASCADE;

ALTER TABLE ONLY public.catalog_variants
    ADD CONSTRAINT catalog_variants_shipping_template_id_fkey FOREIGN KEY (shipping_template_id) REFERENCES public.shipping_templates(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.commerce_order_items
    ADD CONSTRAINT commerce_order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id);

ALTER TABLE ONLY public.commerce_order_items
    ADD CONSTRAINT commerce_order_items_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES public.catalog_variants(id);

ALTER TABLE ONLY public.commerce_order_price_adjustments
    ADD CONSTRAINT commerce_order_price_adjustments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.commerce_orders
    ADD CONSTRAINT commerce_orders_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.commerce_orders
    ADD CONSTRAINT commerce_orders_pickup_point_id_fkey FOREIGN KEY (pickup_point_id) REFERENCES public.pickup_points(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.commerce_return_events
    ADD CONSTRAINT commerce_return_events_return_id_fkey FOREIGN KEY (return_id) REFERENCES public.commerce_returns(id);

ALTER TABLE ONLY public.commerce_return_items
    ADD CONSTRAINT commerce_return_items_order_id_variant_id_fkey FOREIGN KEY (order_id, variant_id) REFERENCES public.commerce_order_items(order_id, variant_id);

ALTER TABLE ONLY public.commerce_return_items
    ADD CONSTRAINT commerce_return_items_return_id_order_id_fkey FOREIGN KEY (return_id, order_id) REFERENCES public.commerce_returns(id, order_id);

ALTER TABLE ONLY public.commerce_returns
    ADD CONSTRAINT commerce_returns_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id);

ALTER TABLE ONLY public.commerce_shipment_items
    ADD CONSTRAINT commerce_shipment_items_order_id_variant_id_fkey FOREIGN KEY (order_id, variant_id) REFERENCES public.commerce_order_items(order_id, variant_id);

ALTER TABLE ONLY public.commerce_shipment_items
    ADD CONSTRAINT commerce_shipment_items_shipment_id_order_id_fkey FOREIGN KEY (shipment_id, order_id) REFERENCES public.commerce_shipments(id, order_id);

ALTER TABLE ONLY public.commerce_shipments
    ADD CONSTRAINT commerce_shipments_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id);

ALTER TABLE ONLY public.customer_addresses
    ADD CONSTRAINT customer_addresses_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_notifications
    ADD CONSTRAINT customer_notifications_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.commerce_orders(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_notifications
    ADD CONSTRAINT customer_notifications_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.customer_notifications
    ADD CONSTRAINT customer_notifications_send_id_fkey FOREIGN KEY (send_id) REFERENCES public.notification_sends(id);

ALTER TABLE ONLY public.customer_preferences
    ADD CONSTRAINT customer_preferences_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.payout_requests
    ADD CONSTRAINT payout_requests_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE RESTRICT;

ALTER TABLE ONLY public.support_ticket_messages
    ADD CONSTRAINT support_ticket_messages_ticket_id_fkey FOREIGN KEY (ticket_id) REFERENCES public.support_tickets(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.visitor_events
    ADD CONSTRAINT visitor_events_visitor_id_fkey FOREIGN KEY (visitor_id) REFERENCES public.visitor_sessions(visitor_id) ON DELETE CASCADE;

ALTER TABLE ONLY public.wishlist_items
    ADD CONSTRAINT wishlist_items_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth."user"(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.wishlist_items
    ADD CONSTRAINT wishlist_items_variant_id_product_slug_fkey FOREIGN KEY (variant_id, product_slug) REFERENCES public.catalog_variants(id, product_slug) ON DELETE CASCADE;

CREATE INDEX admin_audit_log_timeline_idx ON public.admin_audit_log USING btree (occurred_at DESC, id DESC);

CREATE INDEX coupon_redemptions_coupon_owner_idx ON public.coupon_redemptions USING btree (coupon_id, owner_id);

CREATE INDEX coupon_redemptions_first_order_idx ON public.coupon_redemptions USING btree (owner_id) WHERE first_order;

CREATE INDEX mail_expiry ON public.mail_attempts USING btree (sent_at);

CREATE INDEX mail_ip_window ON public.mail_attempts USING btree (scope, ip_hash, sent_at);

CREATE INDEX mail_recipient_window ON public.mail_attempts USING btree (scope, email_hash, sent_at);

CREATE INDEX order_email_jobs_pending_idx ON public.order_email_jobs USING btree (created_at, notification_id) WHERE (state = 'QUEUED'::text);

CREATE INDEX payment_receipts_order_timeline_idx ON public.payment_receipts USING btree (order_id, received_at DESC, provider, provider_payment_id);

CREATE UNIQUE INDEX payment_receipts_paid_order_idx ON public.payment_receipts USING btree (order_id) WHERE (disposition = 'APPLIED'::text);

CREATE INDEX payment_receipts_review_order_idx ON public.payment_receipts USING btree (order_id) WHERE ((disposition <> 'APPLIED'::text) AND (reviewed_at IS NULL));

CREATE INDEX signup_referrals_parent_idx ON public.signup_referrals USING btree (parent_id);

CREATE INDEX verification_return_expiry ON public.verification_returns USING btree (expires_at);

CREATE INDEX admin_inbound_email_timeline_idx ON public.admin_inbound_email USING btree (received_at DESC, id DESC);

CREATE INDEX admin_inbound_email_unread_idx ON public.admin_inbound_email USING btree (received_at DESC, id DESC) WHERE (read_at IS NULL);

CREATE INDEX admin_outbound_email_timeline_idx ON public.admin_outbound_email USING btree (created_at DESC, id DESC);

CREATE INDEX blog_posts_category_idx ON public.blog_posts USING btree (category_id, language, published_at DESC);

CREATE INDEX blog_posts_published_idx ON public.blog_posts USING btree (language, published_at DESC, slug) WHERE is_published;

CREATE INDEX cart_items_variant_idx ON public.cart_items USING btree (variant_id);

CREATE INDEX catalog_brand_group_member_group_idx ON public.catalog_brand_group_members USING btree (brand_group_id);

CREATE INDEX catalog_product_tags_tag_idx ON public.catalog_product_tags USING btree (tag_slug, product_slug);

CREATE INDEX catalog_products_brand_idx ON public.catalog_products USING btree (brand_slug);

CREATE INDEX catalog_products_category_idx ON public.catalog_products USING btree (category_slug);

CREATE INDEX catalog_products_published_idx ON public.catalog_products USING btree (sort_order DESC, slug) WHERE is_published;

CREATE INDEX catalog_variants_product_idx ON public.catalog_variants USING btree (product_slug, sort_order, id);

CREATE INDEX catalog_variants_shipping_template_idx ON public.catalog_variants USING btree (shipping_template_id) WHERE (shipping_template_id IS NOT NULL);

CREATE INDEX commerce_order_items_variant_idx ON public.commerce_order_items USING btree (variant_id);

CREATE INDEX commerce_orders_admin_archived_idx ON public.commerce_orders USING btree (archived_at) WHERE (archived_at IS NOT NULL);

CREATE INDEX commerce_orders_admin_date_idx ON public.commerce_orders USING btree (created_at DESC, id DESC);

CREATE UNIQUE INDEX commerce_orders_guest_request_idx ON public.commerce_orders USING btree (guest_email, idempotency_key) WHERE (guest_email IS NOT NULL);

CREATE INDEX commerce_orders_owner_date_idx ON public.commerce_orders USING btree (owner_id, created_at DESC);

CREATE INDEX commerce_orders_payment_due_idx ON public.commerce_orders USING btree (payment_due_at, id) WHERE (status = 'PENDING_PAYMENT'::text);

CREATE INDEX commerce_orders_pickup_point_idx ON public.commerce_orders USING btree (pickup_point_id) WHERE (pickup_point_id IS NOT NULL);

CREATE INDEX commerce_return_events_request_idx ON public.commerce_return_events USING btree (return_id, created_at, id);

CREATE INDEX commerce_return_items_order_variant_idx ON public.commerce_return_items USING btree (order_id, variant_id);

CREATE INDEX commerce_returns_created_idx ON public.commerce_returns USING btree (created_at DESC, id DESC);

CREATE INDEX commerce_shipment_items_order_variant_idx ON public.commerce_shipment_items USING btree (order_id, variant_id);

CREATE INDEX commerce_shipments_order_date_idx ON public.commerce_shipments USING btree (order_id, shipped_at, id);

CREATE UNIQUE INDEX customer_addresses_default_billing_idx ON public.customer_addresses USING btree (owner_id) WHERE is_default_billing;

CREATE UNIQUE INDEX customer_addresses_default_shipping_idx ON public.customer_addresses USING btree (owner_id) WHERE is_default_shipping;

CREATE INDEX customer_addresses_owner_idx ON public.customer_addresses USING btree (owner_id, created_at, id);

CREATE INDEX customer_notification_history_idx ON public.customer_notifications USING btree (created_at DESC, id DESC) WHERE (send_id IS NOT NULL);

CREATE UNIQUE INDEX customer_notification_send_owner_idx ON public.customer_notifications USING btree (send_id, owner_id) WHERE (send_id IS NOT NULL);

CREATE INDEX customer_notifications_order_idx ON public.customer_notifications USING btree (owner_id, created_at DESC, id DESC);

CREATE INDEX customer_notifications_unread_idx ON public.customer_notifications USING btree (owner_id) WHERE (read_at IS NULL);

CREATE INDEX dashboard_paid_dates ON public.commerce_orders USING btree (currency, paid_at) WHERE (status = 'PAID'::text);

CREATE INDEX dashboard_visit_dates ON public.visitor_events USING btree (occurred_at, visitor_id);

CREATE UNIQUE INDEX one_default_variant_campaign ON public.catalog_promotions USING btree (discount_type) WHERE (discount_type = 'VARIANT_RULES'::text);

CREATE INDEX promotion_daily_stats_date_idx ON public.promotion_daily_stats USING btree (stat_date);

CREATE INDEX storefront_banners_image_idx ON public.storefront_banners USING btree ("imageKey");

CREATE INDEX storefront_banners_position_idx ON public.storefront_banners USING btree ("position", "sortOrder", id);

CREATE INDEX storefront_banners_slug_idx ON public.storefront_banners USING btree (slug, locale);

CREATE INDEX support_ticket_messages_ticket_idx ON public.support_ticket_messages USING btree (ticket_id, created_at, id);

CREATE INDEX support_tickets_owner_idx ON public.support_tickets USING btree (owner_id, last_message_at DESC, id DESC);

CREATE INDEX visitor_events_rollup_idx ON public.visitor_events USING btree (occurred_at, id);

CREATE INDEX visitor_events_visitor_idx ON public.visitor_events USING btree (visitor_id, occurred_at DESC);

CREATE INDEX wishlist_items_variant_idx ON public.wishlist_items USING btree (variant_id);

CREATE INDEX blog_categories_parent_id_idx ON public.blog_categories USING btree (parent_id);

CREATE INDEX catalog_categories_parent_slug_idx ON public.catalog_categories USING btree (parent_slug);

CREATE INDEX commerce_order_price_adjustments_order_id_idx ON public.commerce_order_price_adjustments USING btree (order_id);

CREATE INDEX commerce_return_items_return_order_idx ON public.commerce_return_items USING btree (return_id, order_id);

CREATE INDEX commerce_shipment_items_shipment_order_idx ON public.commerce_shipment_items USING btree (shipment_id, order_id);

CREATE INDEX payment_events_provider_payment_idx ON public.payment_events USING btree (provider, provider_payment_id);

CREATE INDEX payout_requests_owner_id_idx ON public.payout_requests USING btree (owner_id);

CREATE INDEX wishlist_items_variant_product_idx ON public.wishlist_items USING btree (variant_id, product_slug);

CREATE INDEX commerce_return_items_variant_id_idx ON public.commerce_return_items USING btree (variant_id);

CREATE INDEX commerce_shipment_items_variant_id_idx ON public.commerce_shipment_items USING btree (variant_id);

CREATE INDEX wishlist_items_product_slug_idx ON public.wishlist_items USING btree (product_slug);

CREATE FUNCTION commerce_private.is_catalog_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1 from public.catalog_admins
    where user_id = (select auth.uid())
  );
$$;

ALTER TABLE public.catalog_admins ENABLE ROW LEVEL SECURITY;
CREATE POLICY catalog_admins_select_self ON public.catalog_admins FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

ALTER TABLE public.catalog_brand_group_members ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_brand_groups ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_brands ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_product_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_product_tags ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_products ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_tags ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_variants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.shipping_templates ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payment_receipts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_order_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_order_price_adjustments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_orders ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_return_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_return_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_returns ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_shipment_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commerce_shipments ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.pickup_points ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_coupons ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.catalog_promotions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.storefront_config ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.storefront_config_revision ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_categories ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.storefront_banners ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.storefront_menus ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.commission_transactions ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mail_attempts ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.referrer_balances ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.signup_referrals ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.storefront_roles ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.verification_returns ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.customer_preferences ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notification_sends ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.order_email_jobs ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.support_attachment_grants ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_inbound_email ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_inbox_sync_cursor ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_outbound_email ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.admin_todos ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.promotion_daily_stats ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.support_ticket_messages ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.visitor_events ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.visitor_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY catalog_admin_insert ON public.catalog_brands FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_update ON public.catalog_brands FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_delete ON public.catalog_brands FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_admin_insert ON public.catalog_categories FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_update ON public.catalog_categories FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_delete ON public.catalog_categories FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_admin_insert ON public.catalog_product_tags FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_update ON public.catalog_product_tags FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_delete ON public.catalog_product_tags FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_admin_insert ON public.catalog_products FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_update ON public.catalog_products FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_delete ON public.catalog_products FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_admin_insert ON public.catalog_tags FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_update ON public.catalog_tags FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_delete ON public.catalog_tags FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_admin_insert ON public.catalog_variants FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_update ON public.catalog_variants FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_admin_delete ON public.catalog_variants FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_brand_group_admin ON public.catalog_brand_groups TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_brand_group_member_admin ON public.catalog_brand_group_members TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_product_settings_admin ON public.catalog_product_settings TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY shipping_settings_admin_update ON public.shipping_settings FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY shipping_settings_read ON public.shipping_settings FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY shipping_templates_active ON public.shipping_templates FOR SELECT TO anon USING (is_active);
CREATE POLICY shipping_templates_active_authenticated ON public.shipping_templates FOR SELECT TO authenticated USING ((is_active) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY shipping_templates_admin_insert ON public.shipping_templates FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY shipping_templates_admin_update ON public.shipping_templates FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY shipping_templates_admin_delete ON public.shipping_templates FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_brands ON public.catalog_brands FOR SELECT TO anon USING (is_active);
CREATE POLICY storefront_brands_authenticated ON public.catalog_brands FOR SELECT TO authenticated USING ((is_active) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_categories ON public.catalog_categories FOR SELECT TO anon USING (is_active);
CREATE POLICY storefront_categories_authenticated ON public.catalog_categories FOR SELECT TO authenticated USING ((is_active) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_product_tags ON public.catalog_product_tags FOR SELECT TO anon USING (((EXISTS ( SELECT 1
   FROM public.catalog_products p
  WHERE ((p.slug = catalog_product_tags.product_slug) AND p.is_published))) AND (EXISTS ( SELECT 1
   FROM public.catalog_tags t
  WHERE ((t.slug = catalog_product_tags.tag_slug) AND t.is_active)))));
CREATE POLICY storefront_product_tags_authenticated ON public.catalog_product_tags FOR SELECT TO authenticated USING ((((EXISTS ( SELECT 1
   FROM public.catalog_products p
  WHERE ((p.slug = catalog_product_tags.product_slug) AND p.is_published))) AND (EXISTS ( SELECT 1
   FROM public.catalog_tags t
  WHERE ((t.slug = catalog_product_tags.tag_slug) AND t.is_active))))) OR (SELECT commerce_private.is_catalog_admin()));

CREATE POLICY storefront_products ON public.catalog_products FOR SELECT TO anon USING (is_published);
CREATE POLICY storefront_products_authenticated ON public.catalog_products FOR SELECT TO authenticated USING ((is_published) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_tags ON public.catalog_tags FOR SELECT TO anon USING (is_active);
CREATE POLICY storefront_tags_authenticated ON public.catalog_tags FOR SELECT TO authenticated USING ((is_active) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_variants ON public.catalog_variants FOR SELECT TO anon USING ((is_active AND (EXISTS ( SELECT 1
   FROM public.catalog_products p
  WHERE ((p.slug = catalog_variants.product_slug) AND p.is_published)))));
CREATE POLICY storefront_variants_authenticated ON public.catalog_variants FOR SELECT TO authenticated USING (((is_active AND (EXISTS ( SELECT 1
   FROM public.catalog_products p
  WHERE ((p.slug = catalog_variants.product_slug) AND p.is_published))))) OR (SELECT commerce_private.is_catalog_admin()));

CREATE POLICY cart_items_select ON public.cart_items FOR SELECT TO authenticated USING ((owner_id = (SELECT auth.uid())) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY cart_items_insert ON public.cart_items FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY cart_items_update ON public.cart_items FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY cart_items_delete ON public.cart_items FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE POLICY commerce_order_price_adjustments_admin_read ON public.commerce_order_price_adjustments FOR SELECT TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY commerce_return_events_read ON public.commerce_return_events FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.commerce_returns r
  WHERE (r.id = commerce_return_events.return_id))));

CREATE POLICY commerce_return_items_read ON public.commerce_return_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.commerce_returns r
  WHERE (r.id = commerce_return_items.return_id))));

CREATE POLICY commerce_returns_read ON public.commerce_returns FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.commerce_orders o
  WHERE (o.id = commerce_returns.order_id))));

CREATE POLICY commerce_shipment_items_read ON public.commerce_shipment_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.commerce_orders o
  WHERE (o.id = commerce_shipment_items.order_id))));

CREATE POLICY commerce_shipments_read ON public.commerce_shipments FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.commerce_orders o
  WHERE (o.id = commerce_shipments.order_id))));

CREATE POLICY order_item_owner ON public.commerce_order_items FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.commerce_orders o
  WHERE ((o.id = commerce_order_items.order_id) AND (o.owner_id = ( SELECT auth.uid() AS uid))))) OR (SELECT commerce_private.is_catalog_admin()));

CREATE POLICY order_owner ON public.commerce_orders FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY pickup_points_active ON public.pickup_points FOR SELECT TO anon USING (is_active);
CREATE POLICY pickup_points_active_authenticated ON public.pickup_points FOR SELECT TO authenticated USING ((is_active) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY pickup_points_admin_insert ON public.pickup_points FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY pickup_points_admin_update ON public.pickup_points FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY pickup_points_admin_delete ON public.pickup_points FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY wishlist_delete_own ON public.wishlist_items FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY wishlist_insert_own ON public.wishlist_items FOR INSERT TO authenticated WITH CHECK (((owner_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM (public.catalog_variants v
     JOIN public.catalog_products p ON ((p.slug = v.product_slug)))
  WHERE ((v.id = wishlist_items.variant_id) AND (v.product_slug = wishlist_items.product_slug) AND v.is_active AND p.is_published)))));

CREATE POLICY wishlist_items_select ON public.wishlist_items FOR SELECT TO authenticated USING ((owner_id = (SELECT auth.uid())) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY wishlist_update_own ON public.wishlist_items FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY catalog_coupons_admin ON public.catalog_coupons TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY catalog_promotions_admin_insert ON public.catalog_promotions FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_promotions_admin_update ON public.catalog_promotions FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY catalog_promotions_admin_delete ON public.catalog_promotions FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY active_storefront_banners ON public.storefront_banners FOR SELECT TO anon USING (("isActive" AND (("startDate" IS NULL) OR ("startDate" <= statement_timestamp())) AND (("endDate" IS NULL) OR ("endDate" >= statement_timestamp()))));
CREATE POLICY active_storefront_banners_authenticated ON public.storefront_banners FOR SELECT TO authenticated USING ((("isActive" AND (("startDate" IS NULL) OR ("startDate" <= statement_timestamp())) AND (("endDate" IS NULL) OR ("endDate" >= statement_timestamp())))) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY blog_api_category_read ON public.blog_categories FOR SELECT TO service_role USING (true);

CREATE POLICY blog_api_post_access ON public.blog_posts TO service_role USING (true) WITH CHECK (true);

CREATE POLICY blog_category_admin_insert ON public.blog_categories FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY blog_category_admin_update ON public.blog_categories FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY blog_category_admin_delete ON public.blog_categories FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY blog_post_admin_insert ON public.blog_posts FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY blog_post_admin_update ON public.blog_posts FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY blog_post_admin_delete ON public.blog_posts FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY manage_media_assets ON public.media_assets TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY public_blog_categories ON public.blog_categories FOR SELECT TO anon USING (is_active);
CREATE POLICY public_blog_categories_authenticated ON public.blog_categories FOR SELECT TO authenticated USING ((is_active) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY public_blog_posts ON public.blog_posts FOR SELECT TO anon USING ((is_published AND (published_at <= statement_timestamp())));
CREATE POLICY public_blog_posts_authenticated ON public.blog_posts FOR SELECT TO authenticated USING (((is_published AND (published_at <= statement_timestamp()))) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_banner_admin_insert ON public.storefront_banners FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY storefront_banner_admin_update ON public.storefront_banners FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY storefront_banner_admin_delete ON public.storefront_banners FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_menu_admin_insert ON public.storefront_menus FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY storefront_menu_admin_update ON public.storefront_menus FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY storefront_menu_admin_delete ON public.storefront_menus FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY storefront_menus_read ON public.storefront_menus FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY customer_addresses_delete ON public.customer_addresses FOR DELETE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY customer_addresses_read ON public.customer_addresses FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY customer_notifications_read ON public.customer_notifications FOR SELECT TO authenticated
    USING (owner_id = (SELECT auth.uid()) AND send_id IS NOT NULL);

CREATE POLICY customer_preferences_insert ON public.customer_preferences FOR INSERT TO authenticated WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY customer_preferences_read ON public.customer_preferences FOR SELECT TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY customer_preferences_update ON public.customer_preferences FOR UPDATE TO authenticated USING ((owner_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((owner_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY payout_owner ON public.payout_requests FOR SELECT TO authenticated USING (((owner_id = ( SELECT auth.uid() AS uid)) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))));

CREATE POLICY admin_inbound_email_service ON public.admin_inbound_email TO service_role USING (true) WITH CHECK (true);

CREATE POLICY admin_inbox_sync_cursor_service ON public.admin_inbox_sync_cursor TO service_role USING (true) WITH CHECK (true);

CREATE POLICY admin_outbound_email_service ON public.admin_outbound_email TO service_role USING (true) WITH CHECK (true);

CREATE POLICY admin_todos_manage ON public.admin_todos TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

CREATE POLICY support_messages_read ON public.support_ticket_messages FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.support_tickets t
  WHERE (t.id = support_ticket_messages.ticket_id))));

CREATE POLICY support_tickets_update_status ON public.support_tickets FOR UPDATE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR (SELECT commerce_private.is_catalog_admin()))
  WITH CHECK ((owner_id = (SELECT auth.uid()) AND status = 'CLOSED') OR (SELECT commerce_private.is_catalog_admin()));

CREATE POLICY support_tickets_read ON public.support_tickets FOR SELECT TO authenticated USING (((owner_id = ( SELECT auth.uid() AS uid)) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))));

REVOKE ALL ON TABLE public.admin_inbound_email FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.admin_outbound_email FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON TABLE public.admin_inbox_sync_cursor FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_promotions TO service_role;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.catalog_promotions TO authenticated;
GRANT SELECT(id) ON TABLE public.admin_inbound_email TO service_role;
GRANT SELECT(source_key),INSERT(source_key) ON TABLE public.admin_inbound_email TO service_role;
GRANT INSERT(from_address) ON TABLE public.admin_inbound_email TO service_role;
GRANT INSERT(to_address) ON TABLE public.admin_inbound_email TO service_role;
GRANT INSERT(subject) ON TABLE public.admin_inbound_email TO service_role;
GRANT INSERT(body_text) ON TABLE public.admin_inbound_email TO service_role;
GRANT INSERT(body_html) ON TABLE public.admin_inbound_email TO service_role;
GRANT INSERT(received_at) ON TABLE public.admin_inbound_email TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_inbox_sync_cursor TO service_role;
GRANT UPDATE(last_uid) ON TABLE public.admin_inbox_sync_cursor TO service_role;
GRANT SELECT(id),INSERT(id) ON TABLE public.admin_outbound_email TO service_role;
GRANT SELECT(sent_by),INSERT(sent_by) ON TABLE public.admin_outbound_email TO service_role;
GRANT INSERT(from_address) ON TABLE public.admin_outbound_email TO service_role;
GRANT INSERT(to_address) ON TABLE public.admin_outbound_email TO service_role;
GRANT INSERT(subject) ON TABLE public.admin_outbound_email TO service_role;
GRANT INSERT(body_text) ON TABLE public.admin_outbound_email TO service_role;
GRANT INSERT(body_html) ON TABLE public.admin_outbound_email TO service_role;
GRANT SELECT(status),UPDATE(status) ON TABLE public.admin_outbound_email TO service_role;
GRANT UPDATE(provider_message_id) ON TABLE public.admin_outbound_email TO service_role;
GRANT UPDATE(sent_at) ON TABLE public.admin_outbound_email TO service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.admin_todos TO service_role;
GRANT SELECT,DELETE ON TABLE public.admin_todos TO authenticated;
GRANT INSERT(title) ON TABLE public.admin_todos TO authenticated;
GRANT INSERT(category) ON TABLE public.admin_todos TO authenticated;
GRANT UPDATE(is_done) ON TABLE public.admin_todos TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.blog_categories TO service_role;
GRANT SELECT ON TABLE public.blog_categories TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.blog_categories TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.blog_posts TO service_role;
GRANT SELECT ON TABLE public.blog_posts TO anon;
GRANT SELECT, DELETE, INSERT (slug, language, title, content, excerpt, category_id, cover_image_key,
  tags, seo_title, seo_description, is_published, published_at, view_count, updated_at, created_at),
  UPDATE (slug, language, title, content, excerpt, category_id, cover_image_key, tags, seo_title,
  seo_description, is_published, published_at, view_count, updated_at, created_at)
  ON public.blog_posts TO authenticated;
GRANT INSERT(slug) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(language) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(title),UPDATE(title) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(content),UPDATE(content) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(excerpt),UPDATE(excerpt) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(category_id),UPDATE(category_id) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(cover_image_key),UPDATE(cover_image_key) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(tags),UPDATE(tags) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(seo_title),UPDATE(seo_title) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(seo_description),UPDATE(seo_description) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(is_published),UPDATE(is_published) ON TABLE public.blog_posts TO service_role;
GRANT INSERT(published_at),UPDATE(published_at) ON TABLE public.blog_posts TO service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.cart_items TO service_role;
GRANT SELECT,DELETE ON TABLE public.cart_items TO authenticated;
GRANT INSERT(variant_id) ON TABLE public.cart_items TO authenticated;
GRANT INSERT(quantity),UPDATE(quantity) ON TABLE public.cart_items TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_brand_group_members TO service_role;
GRANT SELECT, DELETE, INSERT (brand_slug, brand_group_id)
  ON public.catalog_brand_group_members TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_brand_groups TO service_role;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.catalog_brand_groups TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_brands TO service_role;
GRANT SELECT ON TABLE public.catalog_brands TO anon;
GRANT SELECT, DELETE, INSERT (slug, name, logo, is_active, description, seo_title, seo_description,
  website, sort_order), UPDATE (slug, name, logo, is_active, description, seo_title,
  seo_description, website, sort_order)
  ON public.catalog_brands TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_categories TO service_role;
GRANT SELECT ON TABLE public.catalog_categories TO anon;
GRANT SELECT, DELETE, INSERT (slug, name, parent_slug, full_path, is_active, description, seo_title,
  seo_description, image_key, sort_order, return_policy), UPDATE (slug, name, parent_slug,
  full_path, is_active, description, seo_title, seo_description, image_key, sort_order,
  return_policy)
  ON public.catalog_categories TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_coupons TO service_role;
GRANT SELECT,DELETE ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(code),UPDATE(code) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(name),UPDATE(name) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(description),UPDATE(description) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(type),UPDATE(type) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(value),UPDATE(value) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(min_order_amount),UPDATE(min_order_amount) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(max_discount_amount),UPDATE(max_discount_amount) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(audience),UPDATE(audience) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(allowed_owners),UPDATE(allowed_owners) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(start_date),UPDATE(start_date) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(end_date),UPDATE(end_date) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(usage_limit),UPDATE(usage_limit) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(per_user_limit),UPDATE(per_user_limit) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(stackable_with_threshold),UPDATE(stackable_with_threshold) ON TABLE public.catalog_coupons TO authenticated;
GRANT INSERT(is_active),UPDATE(is_active) ON TABLE public.catalog_coupons TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_product_settings TO service_role;
GRANT SELECT, INSERT (product_slug, weight, dimensions, referral_commission_rate,
  referral_commission_excluded), UPDATE (product_slug, weight, dimensions, referral_commission_rate,
  referral_commission_excluded)
  ON public.catalog_product_settings TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_product_tags TO service_role;
GRANT SELECT ON TABLE public.catalog_product_tags TO anon;
GRANT SELECT, DELETE, INSERT (product_slug, tag_slug)
  ON public.catalog_product_tags TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_products TO service_role;
GRANT SELECT ON TABLE public.catalog_products TO anon;
GRANT SELECT, DELETE, INSERT (slug, name, description, detail_content, specifications, seo_title,
  seo_description, brand_slug, category_slug, image_keys, fulfillment_type, currency, has_variants,
  is_published, sale_start_at, sort_order, created_at, updated_at, archived_at), UPDATE (slug, name,
  description, detail_content, specifications, seo_title, seo_description, brand_slug,
  category_slug, image_keys, fulfillment_type, currency, has_variants, is_published, sale_start_at,
  sort_order, created_at, updated_at, archived_at)
  ON public.catalog_products TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_tags TO service_role;
GRANT SELECT ON TABLE public.catalog_tags TO anon;
GRANT SELECT, DELETE, INSERT (slug, name, color, is_active, description, seo_title, seo_description,
  sort_order), UPDATE (slug, name, color, is_active, description, seo_title, seo_description,
  sort_order)
  ON public.catalog_tags TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.catalog_variants TO service_role;
GRANT SELECT ON TABLE public.catalog_variants TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.catalog_variants TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_order_items TO service_role;
GRANT SELECT ON TABLE public.commerce_order_items TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_order_price_adjustments TO service_role;
GRANT SELECT ON TABLE public.commerce_order_price_adjustments TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_orders TO service_role;
GRANT SELECT(
  id, owner_id, idempotency_key, status, currency, total, created_at,
  cancelled_at, payment_due_at, paid_at, expired_at, delivery_method,
  shipping_address, shipping_fee, shipping_breakdown, pickup_point_id,
  pickup_point_snapshot, pickup_contact, fulfillment_status, carrier,
  tracking_number, shipped_at, pickup_ready_at, fulfilled_at, archived_at,
  threshold_discount, threshold_promotion, coupon_discount, coupon_snapshot,
  referrer_user_id, guest_email, payment_method, billing_address, order_number
) ON TABLE public.commerce_orders TO authenticated;
GRANT SELECT(id) ON TABLE public.commerce_orders TO service_role;
GRANT SELECT(status) ON TABLE public.commerce_orders TO service_role;
GRANT SELECT(payment_due_at) ON TABLE public.commerce_orders TO service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_return_events TO service_role;
GRANT SELECT ON TABLE public.commerce_return_events TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_return_items TO service_role;
GRANT SELECT ON TABLE public.commerce_return_items TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_returns TO service_role;
GRANT SELECT ON TABLE public.commerce_returns TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_shipment_items TO service_role;
GRANT SELECT ON TABLE public.commerce_shipment_items TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.commerce_shipments TO service_role;
GRANT SELECT ON TABLE public.commerce_shipments TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.customer_addresses TO service_role;
GRANT SELECT,DELETE ON TABLE public.customer_addresses TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.customer_notifications TO service_role;
GRANT SELECT ON TABLE public.customer_notifications TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.customer_preferences TO service_role;
GRANT SELECT ON TABLE public.customer_preferences TO authenticated;
GRANT INSERT(preferred_language),UPDATE(preferred_language) ON TABLE public.customer_preferences TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.media_assets TO service_role;
GRANT SELECT,DELETE ON TABLE public.media_assets TO authenticated;
GRANT INSERT(storage_key) ON TABLE public.media_assets TO authenticated;
GRANT INSERT(file_name),UPDATE(file_name) ON TABLE public.media_assets TO authenticated;
GRANT INSERT(content_type) ON TABLE public.media_assets TO authenticated;
GRANT INSERT(kind) ON TABLE public.media_assets TO authenticated;
GRANT INSERT(byte_size) ON TABLE public.media_assets TO authenticated;
GRANT INSERT(width) ON TABLE public.media_assets TO authenticated;
GRANT INSERT(height) ON TABLE public.media_assets TO authenticated;
GRANT UPDATE(alt) ON TABLE public.media_assets TO authenticated;
GRANT UPDATE(title) ON TABLE public.media_assets TO authenticated;
GRANT UPDATE(description) ON TABLE public.media_assets TO authenticated;
GRANT UPDATE(poster_url) ON TABLE public.media_assets TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.payout_requests TO service_role;
GRANT SELECT ON TABLE public.payout_requests TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.pickup_points TO service_role;
GRANT SELECT ON TABLE public.pickup_points TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.pickup_points TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.promotion_daily_stats TO service_role;
GRANT SELECT(stat_date) ON TABLE public.promotion_daily_stats TO service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.shipping_settings TO service_role;
GRANT SELECT ON TABLE public.shipping_settings TO anon;
GRANT SELECT ON TABLE public.shipping_settings TO authenticated;
GRANT UPDATE(shipping_enabled) ON TABLE public.shipping_settings TO authenticated;
GRANT UPDATE(allowed_countries) ON TABLE public.shipping_settings TO authenticated;
GRANT SELECT(pickup_enabled) ON TABLE public.shipping_settings TO anon;
GRANT SELECT(pickup_enabled),UPDATE(pickup_enabled) ON TABLE public.shipping_settings TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.shipping_templates TO service_role;
GRANT SELECT ON TABLE public.shipping_templates TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.shipping_templates TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.storefront_banners TO service_role;
GRANT SELECT ON TABLE public.storefront_banners TO anon;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.storefront_banners TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.storefront_menus TO service_role;
GRANT SELECT ON TABLE public.storefront_menus TO anon;
GRANT SELECT, DELETE, INSERT (language, items), UPDATE (language, items)
  ON public.storefront_menus TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.support_ticket_messages TO service_role;
GRANT SELECT ON TABLE public.support_ticket_messages TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.support_tickets TO service_role;
GRANT SELECT, UPDATE(status) ON TABLE public.support_tickets TO authenticated;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.visitor_events TO service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.visitor_sessions TO service_role;
GRANT SELECT,INSERT,DELETE,TRUNCATE,UPDATE ON TABLE public.wishlist_items TO service_role;
GRANT SELECT,DELETE ON TABLE public.wishlist_items TO authenticated;
GRANT INSERT(variant_id) ON TABLE public.wishlist_items TO authenticated;
GRANT INSERT(product_slug) ON TABLE public.wishlist_items TO authenticated;
GRANT UPDATE(note) ON TABLE public.wishlist_items TO authenticated;

insert into public.storefront_config_revision default values;
update public.storefront_config_revision
set revision = greatest(
  revision + 1,
  (extract(epoch from clock_timestamp()) * 1000)::bigint
)
where singleton;

insert into public.shipping_settings default values;

insert into public.catalog_promotions
  (name, start_date, end_date, promotion_type, discount_type, variant_rules, slug)
values (
  '{"zh":"优惠活动","en":"Special offers","ja":"特別セール","ko":"특별 할인"}',
  '2026-01-01 00:00:00+00',
  '9999-12-31 23:59:59+00',
  'ITEM_PERCENTAGE',
  'VARIANT_RULES',
  '{}',
  'special-offers'
);

REVOKE ALL ON ALL TABLES IN SCHEMA commerce_private FROM anon, authenticated;

REVOKE ALL ON TABLE public.admin_audit_log, public.catalog_admins, public.commission_transactions,
  public.coupon_redemptions, public.mail_attempts, public.notification_sends, public.order_email_jobs,
  public.payment_events, public.payment_receipts, public.referral_codes, public.referrer_balances,
  public.signup_referrals, public.storefront_config, public.storefront_config_revision,
  public.storefront_roles, public.support_attachment_grants, public.verification_returns
  FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE, TRUNCATE, UPDATE ON TABLE public.admin_audit_log, public.catalog_admins,
  public.commission_transactions, public.coupon_redemptions, public.mail_attempts, public.notification_sends,
  public.order_email_jobs, public.payment_events, public.payment_receipts, public.referral_codes,
  public.referrer_balances, public.signup_referrals, public.storefront_config, public.storefront_config_revision,
  public.storefront_roles, public.support_attachment_grants, public.verification_returns TO service_role;
GRANT SELECT ON TABLE public.catalog_admins TO authenticated;

GRANT SELECT(id, slug, name, is_active, product_slugs, variant_ids, variant_rules, promotion_type,
  discount_type, discount_value, min_order_amount, start_date, end_date, priority)
  ON public.catalog_promotions TO anon;
CREATE POLICY active_promotions ON public.catalog_promotions FOR SELECT TO anon USING (is_active AND statement_timestamp() BETWEEN start_date AND end_date);
CREATE POLICY active_promotions_authenticated ON public.catalog_promotions FOR SELECT TO authenticated USING ((is_active AND statement_timestamp() BETWEEN start_date AND end_date) OR (exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));

GRANT INSERT(fields, is_default_shipping, is_default_billing),
  UPDATE(fields, is_default_shipping, is_default_billing) ON public.customer_addresses TO authenticated;
CREATE POLICY address_insert ON public.customer_addresses FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY customer_addresses_update ON public.customer_addresses FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
GRANT UPDATE(archived_at) ON public.commerce_orders TO authenticated;
CREATE POLICY commerce_orders_update ON public.commerce_orders FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT UPDATE(read_at) ON public.customer_notifications TO authenticated;
CREATE POLICY customer_notifications_update ON public.customer_notifications FOR UPDATE TO authenticated
    USING (owner_id = (SELECT auth.uid()) AND send_id IS NOT NULL)
    WITH CHECK (owner_id = (SELECT auth.uid()) AND send_id IS NOT NULL);
GRANT SELECT ON public.admin_inbound_email TO authenticated;
CREATE POLICY admin_read ON public.admin_inbound_email FOR SELECT TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT UPDATE(read_at) ON public.admin_inbound_email TO authenticated;
CREATE POLICY admin_inbound_email_update ON public.admin_inbound_email FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT SELECT ON public.visitor_sessions TO authenticated;
CREATE POLICY admin_read ON public.visitor_sessions FOR SELECT TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT UPDATE(admin_note) ON public.visitor_sessions TO authenticated;
CREATE POLICY visitor_sessions_update ON public.visitor_sessions FOR UPDATE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid())))) WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT UPDATE(is_deleting) ON public.media_assets TO authenticated;
GRANT SELECT ON public.admin_outbound_email TO authenticated;
CREATE POLICY admin_read ON public.admin_outbound_email FOR SELECT TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT SELECT ON public.visitor_events TO authenticated;
CREATE POLICY admin_read ON public.visitor_events FOR SELECT TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
GRANT SELECT ON public.promotion_daily_stats TO authenticated;
GRANT DELETE, INSERT (stat_key, stat_date, dimension, dimension_value, page_views, product_views,
  blog_views, searches, add_to_carts, checkout_starts, external_clicks)
  ON public.promotion_daily_stats TO authenticated;
CREATE POLICY admin_insert ON public.promotion_daily_stats FOR INSERT TO authenticated WITH CHECK ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY admin_delete ON public.promotion_daily_stats FOR DELETE TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
CREATE POLICY admin_read ON public.promotion_daily_stats FOR SELECT TO authenticated USING ((exists (select 1 from public.catalog_admins a where a.user_id = (select auth.uid()))));
