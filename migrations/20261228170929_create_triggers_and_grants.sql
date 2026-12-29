-- Triggers and function privileges.
REVOKE ALL ON FUNCTION commerce_private.validate_customer_address() FROM PUBLIC;
CREATE TRIGGER validate_customer_address BEFORE INSERT OR UPDATE OF fields ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION commerce_private.validate_customer_address();

REVOKE ALL ON FUNCTION public.admin_order_list_metadata(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_order_list_metadata(uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_pending_review_order_ids() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_pending_review_order_ids() TO authenticated;

REVOKE ALL ON FUNCTION public.admin_user_emails(text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_user_emails(text[]) TO authenticated;

CREATE TRIGGER audit_storefront_config_insert AFTER INSERT ON public.storefront_config FOR EACH ROW EXECUTE FUNCTION commerce_private.audit_gen3_change();

CREATE TRIGGER audit_storefront_config_update AFTER UPDATE OF value ON public.storefront_config FOR EACH ROW WHEN ((old.value IS DISTINCT FROM new.value)) EXECUTE FUNCTION commerce_private.audit_gen3_change();

CREATE TRIGGER skip_disabled_order_mail AFTER INSERT OR UPDATE OF value ON public.storefront_config FOR EACH ROW WHEN ((new.key = ANY (ARRAY['email.orderStatus.enabled'::text, 'email.orderStatus.statuses'::text]))) EXECUTE FUNCTION commerce_private.skip_disabled_order_mail();

REVOKE ALL ON FUNCTION commerce_private.admin_shopper_lines(list_kind text, target_owner text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION commerce_private.admin_shopper_lines(list_kind text, target_owner text) TO authenticated;

REVOKE ALL ON FUNCTION commerce_private.advance_storefront_revision() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.assign_commerce_order_number() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.audit_commerce_shipment_delete() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.audit_gen3_change() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.catalog_item_unit_price(target_slug text, list_price numeric, target_variant uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION commerce_private.catalog_item_unit_price(target_slug text, list_price numeric, target_variant uuid) TO authenticated;

REVOKE ALL ON FUNCTION commerce_private.check_blog_category_parent() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.checkout_cart(request_id uuid, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.checkout_cart(request_id uuid, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb, requested_coupon text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.consume_support_attachments(target_ticket uuid, uploader text, attachments text[]) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.enqueue_order_email() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.ensure_invite_code(member_id text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.guest_referral_code(invite text, buyer_email text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.has_affiliate_access(member_id text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.invalidate_blog_content() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.is_catalog_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION commerce_private.is_catalog_admin() TO authenticated;

REVOKE ALL ON FUNCTION commerce_private.is_credential_setting(config_key text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.is_email_setting(config_key text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.is_public_storefront_config_key(config_key text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.issue_referral_commission(target_id uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.next_commerce_order_number() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.notify_customer_order_change() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.order_item_preview_image(product text, variant uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.order_mail_enabled(mail_status text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.order_threshold_discount(target_order uuid, merchandise_subtotal numeric) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.pickup_contact_snapshot(contact jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.protect_default_promotion() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.quote_order_shipping(target_order uuid, country text, selected_options jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.release_cancelled_coupon() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.restore_order_stock(target_id uuid) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.set_catalog_category_path() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.shipping_address_snapshot(address jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.skip_disabled_order_mail() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.snapshot_order_item_preview_image() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.snapshot_order_item_return_policy() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.stamp_checkout_choice(order_id uuid, pay_method text, billing jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.storefront_value(config_key text) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.threshold_return_amount(target_order uuid, target_variant uuid, discount numeric, returned_quantity integer, returned_amount numeric) FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.touch_updated_at() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.touch_catalog_product() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.touch_shopper_item() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.update_catalog_descendant_paths() FROM PUBLIC;

REVOKE ALL ON FUNCTION commerce_private.write_admin_audit(log_action text, log_category text, resource_kind text, resource_key text, related_order uuid, log_summary text, before_state jsonb, after_state jsonb) FROM PUBLIC;

-- PostgreSQL database dump complete

CREATE TRIGGER assign_commerce_order_number BEFORE INSERT ON public.commerce_orders FOR EACH ROW EXECUTE FUNCTION commerce_private.assign_commerce_order_number();

CREATE TRIGGER audit_commerce_order_status AFTER UPDATE OF status, fulfillment_status ON public.commerce_orders FOR EACH ROW WHEN (((old.status IS DISTINCT FROM new.status) OR (old.fulfillment_status IS DISTINCT FROM new.fulfillment_status))) EXECUTE FUNCTION commerce_private.audit_gen3_change();

CREATE TRIGGER audit_commerce_shipment AFTER INSERT ON public.commerce_shipments FOR EACH ROW EXECUTE FUNCTION commerce_private.audit_gen3_change();

CREATE TRIGGER audit_commerce_shipment_delete AFTER DELETE ON public.commerce_shipments FOR EACH ROW EXECUTE FUNCTION commerce_private.audit_commerce_shipment_delete();

CREATE TRIGGER support_ticket_status_updated_at BEFORE UPDATE OF status ON public.support_tickets
  FOR EACH ROW WHEN (NEW.updated_at IS NOT DISTINCT FROM OLD.updated_at)
  EXECUTE FUNCTION commerce_private.touch_updated_at();
CREATE TRIGGER blog_category_updated_at BEFORE UPDATE ON public.blog_categories FOR EACH ROW EXECUTE FUNCTION commerce_private.touch_updated_at();

CREATE TRIGGER blog_post_updated_at BEFORE UPDATE ON public.blog_posts FOR EACH ROW EXECUTE FUNCTION commerce_private.touch_updated_at();

CREATE TRIGGER catalog_category_descendant_paths AFTER UPDATE OF parent_slug, slug ON public.catalog_categories FOR EACH ROW WHEN ((old.full_path IS DISTINCT FROM new.full_path)) EXECUTE FUNCTION commerce_private.update_catalog_descendant_paths();

CREATE TRIGGER catalog_category_path BEFORE INSERT OR UPDATE OF parent_slug, slug ON public.catalog_categories FOR EACH ROW EXECUTE FUNCTION commerce_private.set_catalog_category_path();

CREATE TRIGGER catalog_product_updated_at BEFORE UPDATE ON public.catalog_products FOR EACH ROW EXECUTE FUNCTION commerce_private.touch_catalog_product();

CREATE TRIGGER check_blog_category_parent BEFORE INSERT OR UPDATE OF parent_id ON public.blog_categories FOR EACH ROW EXECUTE FUNCTION commerce_private.check_blog_category_parent();

CREATE TRIGGER enqueue_order_email AFTER INSERT ON public.customer_notifications FOR EACH ROW EXECUTE FUNCTION commerce_private.enqueue_order_email();

CREATE TRIGGER invalidate_blog_content AFTER INSERT OR DELETE OR UPDATE ON public.blog_posts FOR EACH STATEMENT EXECUTE FUNCTION commerce_private.invalidate_blog_content();

CREATE TRIGGER notify_customer_order_change AFTER UPDATE OF status, fulfillment_status ON public.commerce_orders FOR EACH ROW EXECUTE FUNCTION commerce_private.notify_customer_order_change();

CREATE TRIGGER order_item_preview_image_snapshot BEFORE INSERT ON public.commerce_order_items FOR EACH ROW EXECUTE FUNCTION commerce_private.snapshot_order_item_preview_image();

CREATE TRIGGER order_item_return_policy_snapshot BEFORE INSERT ON public.commerce_order_items FOR EACH ROW EXECUTE FUNCTION commerce_private.snapshot_order_item_return_policy();

CREATE TRIGGER protect_default_promotion BEFORE DELETE OR UPDATE ON public.catalog_promotions FOR EACH ROW WHEN ((old.discount_type = 'VARIANT_RULES'::text)) EXECUTE FUNCTION commerce_private.protect_default_promotion();

CREATE TRIGGER release_cancelled_coupon AFTER UPDATE OF status ON public.commerce_orders FOR EACH ROW WHEN (((old.status = 'PENDING_PAYMENT'::text) AND (new.status = ANY (ARRAY['CANCELLED'::text, 'EXPIRED'::text])))) EXECUTE FUNCTION commerce_private.release_cancelled_coupon();

CREATE TRIGGER touch_cart_item BEFORE UPDATE ON public.cart_items FOR EACH ROW WHEN ((old.quantity IS DISTINCT FROM new.quantity)) EXECUTE FUNCTION commerce_private.touch_shopper_item();

CREATE TRIGGER touch_wishlist_item BEFORE UPDATE ON public.wishlist_items FOR EACH ROW WHEN ((old.note IS DISTINCT FROM new.note)) EXECUTE FUNCTION commerce_private.touch_shopper_item();

REVOKE ALL ON FUNCTION public.add_cart_quantity(target_variant uuid, added integer, guest_merge boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_cart_quantity(target_variant uuid, added integer, guest_merge boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.add_catalog_brand_groups(brand_key text, group_ids uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.add_catalog_brand_groups(brand_key text, group_ids uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_store_overview(period_days integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_store_overview(period_days integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_store_overview(period_days integer) TO authenticated;

REVOKE ALL ON FUNCTION public.archive_catalog_product(target_slug text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.archive_catalog_product(target_slug text) TO authenticated;

REVOKE ALL ON FUNCTION public.assign_shipping_template(variant_ids uuid[], template_id uuid, previous_template_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.assign_shipping_template(variant_ids uuid[], template_id uuid, previous_template_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.attach_checkout_referrer(target_id uuid, referral_code text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.attach_checkout_referrer(target_id uuid, referral_code text) TO service_role;
GRANT EXECUTE ON FUNCTION public.attach_checkout_referrer(target_id uuid, referral_code text) TO authenticated;

REVOKE ALL ON FUNCTION public.begin_gen3_account_audit(actor text, target_user text, account_action text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.begin_gen3_account_audit(actor text, target_user text, account_action text) TO service_role;

REVOKE ALL ON FUNCTION public.begin_media_library_delete(asset_key text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.begin_media_library_delete(asset_key text) TO authenticated;

REVOKE ALL ON FUNCTION public.begin_verification_return(address text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.begin_verification_return(address text) TO service_role;

REVOKE ALL ON FUNCTION public.bump_storefront_revision() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bump_storefront_revision() TO service_role;
GRANT EXECUTE ON FUNCTION public.bump_storefront_revision() TO authenticated;

REVOKE ALL ON FUNCTION public.can_manage_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage_catalog() TO service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_catalog() TO authenticated;

REVOKE ALL ON FUNCTION public.cancel_pending_order(order_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_pending_order(order_id uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_pending_order(order_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.check_verification_return(handle uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_verification_return(handle uuid) TO service_role;

REVOKE ALL ON FUNCTION public.checkout_cart_with_coupon(request_id uuid, selected jsonb, coupon_code text, address jsonb, selected_options jsonb, expected_shipping_fee numeric, point_id uuid, contact jsonb, pay_method text, billing_address jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_cart_with_coupon(request_id uuid, selected jsonb, coupon_code text, address jsonb, selected_options jsonb, expected_shipping_fee numeric, point_id uuid, contact jsonb, pay_method text, billing_address jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.checkout_guest_cart(request_id uuid, guest text, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb, requested_coupon text, referral_code text, pay_method text, billing_address jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_guest_cart(request_id uuid, guest text, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb, requested_coupon text, referral_code text, pay_method text, billing_address jsonb) TO service_role;

REVOKE ALL ON FUNCTION commerce_private.checkout_guest_cart_core(request_id uuid, guest text, selected jsonb, requested_address jsonb, selected_options jsonb, expected_shipping_fee numeric, requested_pickup_id uuid, requested_pickup_contact jsonb, requested_coupon text, referral_code text) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.checkout_selected_cart(request_id uuid, selected jsonb, pay_method text, billing_address jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_selected_cart(request_id uuid, selected jsonb, pay_method text, billing_address jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.checkout_selected_pickup_cart(request_id uuid, selected jsonb, point_id uuid, contact jsonb, pay_method text, billing_address jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_selected_pickup_cart(request_id uuid, selected jsonb, point_id uuid, contact jsonb, pay_method text, billing_address jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.checkout_selected_shipping_cart(request_id uuid, selected jsonb, address jsonb, selected_options jsonb, expected_shipping_fee numeric, pay_method text, billing_address jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.checkout_selected_shipping_cart(request_id uuid, selected jsonb, address jsonb, selected_options jsonb, expected_shipping_fee numeric, pay_method text, billing_address jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.claim_gen3_order_email() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_gen3_order_email() TO service_role;

REVOKE ALL ON FUNCTION public.count_gen3_unread_inbox() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.count_gen3_unread_inbox() TO authenticated;

REVOKE ALL ON FUNCTION public.create_commerce_shipment(target_id uuid, carrier_name text, tracking text, selected jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_commerce_shipment(target_id uuid, carrier_name text, tracking text, selected jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_commerce_shipment(target_id uuid, carrier_name text, tracking text, selected jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.create_gen3_support_ticket(target_ticket uuid, target_owner text, ticket_category text, ticket_subject text, message_body text, order_reference text, attachments text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_gen3_support_ticket(target_ticket uuid, target_owner text, ticket_category text, ticket_subject text, message_body text, order_reference text, attachments text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_archived_commerce_order(target_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_archived_commerce_order(target_id uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_archived_commerce_order(target_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.delete_commerce_shipment(target_id uuid, target_shipment uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_commerce_shipment(target_id uuid, target_shipment uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_commerce_shipment(target_id uuid, target_shipment uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.ensure_my_referral_code() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_my_referral_code() TO authenticated;

REVOKE ALL ON FUNCTION public.expire_pending_order(target_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expire_pending_order(target_id uuid) TO service_role;

REVOKE ALL ON FUNCTION public.finish_gen3_account_audit(audit_id uuid, outcome text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.finish_gen3_account_audit(audit_id uuid, outcome text) TO service_role;

REVOKE ALL ON FUNCTION public.first_catalog_admin_available() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.first_catalog_admin_available() TO service_role;
GRANT EXECUTE ON FUNCTION public.first_catalog_admin_available() TO anon;
GRANT EXECUTE ON FUNCTION public.first_catalog_admin_available() TO authenticated;

REVOKE ALL ON FUNCTION public.fulfill_commerce_order(target_id uuid, action text, carrier_name text, tracking text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fulfill_commerce_order(target_id uuid, action text, carrier_name text, tracking text) TO service_role;
GRANT EXECUTE ON FUNCTION public.fulfill_commerce_order(target_id uuid, action text, carrier_name text, tracking text) TO authenticated;

REVOKE ALL ON FUNCTION public.get_gen3_admin_actor() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_admin_actor() TO authenticated;

REVOKE ALL ON FUNCTION public.get_gen3_admin_config(requested_keys text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_admin_config(requested_keys text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_gen3_admin_config(requested_keys text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.get_gen3_admin_inbox_message(message_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_admin_inbox_message(message_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_gen3_admin_outbox_message(message_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_admin_outbox_message(message_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_gen3_email_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_email_settings() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_gen3_email_settings() TO authenticated;

REVOKE ALL ON FUNCTION public.get_gen3_imap_config() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_imap_config() TO service_role;

REVOKE ALL ON FUNCTION public.get_gen3_smtp_config() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_gen3_smtp_config() TO service_role;

REVOKE ALL ON FUNCTION public.get_storefront_admin_user_ids(user_ids text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_storefront_admin_user_ids(user_ids text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_storefront_admin_user_ids(user_ids text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.grant_first_catalog_admin(target_user text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grant_first_catalog_admin(target_user text) TO service_role;

REVOKE ALL ON FUNCTION public.guest_turnstile_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.guest_turnstile_settings() TO service_role;

REVOKE ALL ON FUNCTION public.has_pending_gen3_order_email() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_pending_gen3_order_email() TO service_role;

REVOKE ALL ON FUNCTION public.import_catalog_product(product jsonb, variants jsonb, tag_slugs text[], settings jsonb, shipping_template_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.import_catalog_product(product jsonb, variants jsonb, tag_slugs text[], settings jsonb, shipping_template_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.is_storefront_affiliate() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_storefront_affiliate() TO service_role;
GRANT EXECUTE ON FUNCTION public.is_storefront_affiliate() TO authenticated;

REVOKE ALL ON FUNCTION public.job_publish_stats(target_date date, day_start timestamp with time zone, day_end timestamp with time zone, event_count integer, stats jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.job_publish_stats(target_date date, day_start timestamp with time zone, day_end timestamp with time zone, event_count integer, stats jsonb) TO service_role;

REVOKE ALL ON FUNCTION public.job_visitor_page(day_start timestamp with time zone, day_end timestamp with time zone, after_time timestamp with time zone, after_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.job_visitor_page(day_start timestamp with time zone, day_end timestamp with time zone, after_time timestamp with time zone, after_id uuid) TO service_role;

REVOKE ALL ON FUNCTION public.list_admin_notification_history(page_offset integer, page_size integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_admin_notification_history(page_offset integer, page_size integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_admin_notification_history(page_offset integer, page_size integer) TO authenticated;

REVOKE ALL ON FUNCTION public.list_admin_shopper_items(list_kind text, target_owner text, page_offset integer, page_limit integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_admin_shopper_items(list_kind text, target_owner text, page_offset integer, page_limit integer) TO authenticated;

REVOKE ALL ON FUNCTION public.list_admin_shopper_summaries(list_kind text, email_search text, page_offset integer, page_limit integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_admin_shopper_summaries(list_kind text, email_search text, page_offset integer, page_limit integer) TO authenticated;

REVOKE ALL ON FUNCTION public.list_gen3_admin_audit(filter_category text, filter_action text, filter_actor text, filter_resource_type text, filter_resource_id text, filter_order_id text, cursor_at timestamp with time zone, cursor_id uuid, page_offset integer, page_limit integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_gen3_admin_audit(filter_category text, filter_action text, filter_actor text, filter_resource_type text, filter_resource_id text, filter_order_id text, cursor_at timestamp with time zone, cursor_id uuid, page_offset integer, page_limit integer) TO authenticated;

REVOKE ALL ON FUNCTION public.list_gen3_admin_inbox(cursor_at timestamp with time zone, cursor_id uuid, page_offset integer, page_limit integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_gen3_admin_inbox(cursor_at timestamp with time zone, cursor_id uuid, page_offset integer, page_limit integer) TO authenticated;

REVOKE ALL ON FUNCTION public.list_gen3_admin_order_emails(target_order uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_gen3_admin_order_emails(target_order uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.list_gen3_admin_order_payments(target_order uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_gen3_admin_order_payments(target_order uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.list_gen3_admin_outbox(cursor_at timestamp with time zone, cursor_id uuid, page_offset integer, page_limit integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_gen3_admin_outbox(cursor_at timestamp with time zone, cursor_id uuid, page_offset integer, page_limit integer) TO authenticated;

REVOKE ALL ON FUNCTION public.list_my_catalog_coupons() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_my_catalog_coupons() TO authenticated;

REVOKE ALL ON FUNCTION public.list_promotion_daily_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_promotion_daily_stats() TO authenticated;

REVOKE ALL ON FUNCTION public.list_referral_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_referral_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.list_visitor_events_admin(target_visitor text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_visitor_events_admin(target_visitor text) TO authenticated;

REVOKE ALL ON FUNCTION public.list_visitor_sessions_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.list_visitor_sessions_admin() TO service_role;
GRANT EXECUTE ON FUNCTION public.list_visitor_sessions_admin() TO authenticated;

REVOKE ALL ON FUNCTION public.lookup_notification_recipient(email_address text, user_id text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_notification_recipient(email_address text, user_id text) TO service_role;
GRANT EXECUTE ON FUNCTION public.lookup_notification_recipient(email_address text, user_id text) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_customer_notifications_read(target_id uuid, through timestamp with time zone) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_customer_notifications_read(target_id uuid, through timestamp with time zone) TO authenticated;

REVOKE ALL ON FUNCTION public.mark_gen3_inbox_read(message_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_gen3_inbox_read(message_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.media_library_references(asset_key text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.media_library_references(asset_key text) TO service_role;
GRANT EXECUTE ON FUNCTION public.media_library_references(asset_key text) TO authenticated;

REVOKE ALL ON FUNCTION public.my_referral_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_referral_account() TO authenticated;

REVOKE ALL ON FUNCTION public.prepare_gen3_support_attachment(target_ticket uuid, extension text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.prepare_gen3_support_attachment(target_ticket uuid, extension text) TO authenticated;

REVOKE ALL ON FUNCTION public.quick_edit_catalog_variants(target_slug text, edits jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quick_edit_catalog_variants(target_slug text, edits jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.read_guest_order(target_id uuid, access_token text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_guest_order(target_id uuid, access_token text) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_guest_order(target_id uuid, access_token text) TO anon;
GRANT EXECUTE ON FUNCTION public.read_guest_order(target_id uuid, access_token text) TO authenticated;

REVOKE ALL ON FUNCTION public.read_guest_order_for_payment(target_id uuid, access_token text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_guest_order_for_payment(target_id uuid, access_token text) TO service_role;

REVOKE ALL ON FUNCTION public.read_owned_order_for_payment(target_id uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_owned_order_for_payment(target_id uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.read_payment_runtime(provider text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_payment_runtime(provider text) TO service_role;

REVOKE ALL ON FUNCTION public.read_storefront_config(requested_keys text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_storefront_config(requested_keys text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_storefront_config(requested_keys text[]) TO anon;
GRANT EXECUTE ON FUNCTION public.read_storefront_config(requested_keys text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.record_commerce_pickup(target_id uuid, selected jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_commerce_pickup(target_id uuid, selected jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_commerce_pickup(target_id uuid, selected jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.record_gen3_admin_login(agent text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_gen3_admin_login(agent text) TO service_role;
GRANT EXECUTE ON FUNCTION public.record_gen3_admin_login(agent text) TO authenticated;

REVOKE ALL ON FUNCTION public.record_order_payment(target_id uuid, payment_provider text, event_ref text, payment_ref text, captured_amount numeric, captured_currency text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_order_payment(target_id uuid, payment_provider text, event_ref text, payment_ref text, captured_amount numeric, captured_currency text) TO service_role;

REVOKE ALL ON FUNCTION public.record_visitor_activity(activity jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_visitor_activity(activity jsonb) TO anon;
GRANT EXECUTE ON FUNCTION public.record_visitor_activity(activity jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.register_signup_referral(invite_code text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_signup_referral(invite_code text) TO service_role;
GRANT EXECUTE ON FUNCTION public.register_signup_referral(invite_code text) TO authenticated;

REVOKE ALL ON FUNCTION public.replace_promotion_daily_stats(stat_date date, rows jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.replace_promotion_daily_stats(stat_date date, rows jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.reply_gen3_support_ticket(target_ticket uuid, request_id uuid, message_body text, attachments text[], as_admin boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reply_gen3_support_ticket(target_ticket uuid, request_id uuid, message_body text, attachments text[], as_admin boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.reprice_unpaid_commerce_order(target_id uuid, lines jsonb, next_shipping_fee numeric, shipping_reason text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reprice_unpaid_commerce_order(target_id uuid, lines jsonb, next_shipping_fee numeric, shipping_reason text) TO service_role;
GRANT EXECUTE ON FUNCTION public.reprice_unpaid_commerce_order(target_id uuid, lines jsonb, next_shipping_fee numeric, shipping_reason text) TO authenticated;

REVOKE ALL ON FUNCTION public.request_commerce_return(target_order uuid, request uuid, selected jsonb, reason_code text, explanation text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_commerce_return(target_order uuid, request uuid, selected jsonb, reason_code text, explanation text) TO authenticated;

REVOKE ALL ON FUNCTION public.request_referral_payout(payout_amount numeric, payout_method text, payout_details jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.request_referral_payout(payout_amount numeric, payout_method text, payout_details jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.reserve_mail_attempt(bucket text, ip_digest text, recipient_digest text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.reserve_mail_attempt(bucket text, ip_digest text, recipient_digest text) TO service_role;

REVOKE ALL ON FUNCTION public.resolve_gen3_admin_payment_review(target_order uuid, capture_provider text, capture_reference text, note text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.resolve_gen3_admin_payment_review(target_order uuid, capture_provider text, capture_reference text, note text) TO service_role;
GRANT EXECUTE ON FUNCTION public.resolve_gen3_admin_payment_review(target_order uuid, capture_provider text, capture_reference text, note text) TO authenticated;

REVOKE ALL ON FUNCTION public.save_catalog_brand(mode text, brand jsonb, group_ids uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_catalog_brand(mode text, brand jsonb, group_ids uuid[]) TO authenticated;

REVOKE ALL ON FUNCTION public.save_catalog_product(mode text, product jsonb, variants jsonb, tag_slugs text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_catalog_product(mode text, product jsonb, variants jsonb, tag_slugs text[]) TO authenticated;

REVOKE ALL ON FUNCTION public.save_catalog_product_with_settings(mode text, product jsonb, variants jsonb, tag_slugs text[], settings jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_catalog_product_with_settings(mode text, product jsonb, variants jsonb, tag_slugs text[], settings jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.save_customer_address(target_id uuid, address_fields jsonb, default_shipping boolean, default_billing boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_customer_address(target_id uuid, address_fields jsonb, default_shipping boolean, default_billing boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.save_gen3_config_entries(settings jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_gen3_config_entries(settings jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_gen3_config_entries(settings jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.save_gen3_email_settings(settings jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_gen3_email_settings(settings jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_gen3_email_settings(settings jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.save_storefront_config(config_key text, config_value text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_storefront_config(config_key text, config_value text) TO service_role;
GRANT EXECUTE ON FUNCTION public.save_storefront_config(config_key text, config_value text) TO authenticated;

REVOKE ALL ON FUNCTION public.send_admin_notification(request_id uuid, target_owner text, target_group text, notification_type text, message_title text, message_body text, message_link text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.send_admin_notification(request_id uuid, target_owner text, target_group text, notification_type text, message_title text, message_body text, message_link text) TO service_role;
GRANT EXECUTE ON FUNCTION public.send_admin_notification(request_id uuid, target_owner text, target_group text, notification_type text, message_title text, message_body text, message_link text) TO authenticated;

REVOKE ALL ON FUNCTION public.set_commerce_order_archived(target_id uuid, archive_order boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_commerce_order_archived(target_id uuid, archive_order boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.set_default_variant_offer(target_id uuid, rule_type text, rule_value numeric, expected_rule jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_default_variant_offer(target_id uuid, rule_type text, rule_value numeric, expected_rule jsonb) TO authenticated;

REVOKE ALL ON FUNCTION public.set_gen3_support_ticket_status(target_ticket uuid, next_status text, as_admin boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_gen3_support_ticket_status(target_ticket uuid, next_status text, as_admin boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.set_pending_order_payment_method(target_id uuid, method text, access_token text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_pending_order_payment_method(target_id uuid, method text, access_token text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_pending_order_payment_method(target_id uuid, method text, access_token text) TO anon;
GRANT EXECUTE ON FUNCTION public.set_pending_order_payment_method(target_id uuid, method text, access_token text) TO authenticated;

REVOKE ALL ON FUNCTION public.set_storefront_role(target_user text, next_role text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_storefront_role(target_user text, next_role text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_storefront_role(target_user text, next_role text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_commerce_order_status(target_id uuid, next_status text, next_fulfillment text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_commerce_order_status(target_id uuid, next_status text, next_fulfillment text) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_commerce_order_status(target_id uuid, next_status text, next_fulfillment text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_commerce_return(target_return uuid, action text, response_note text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_commerce_return(target_return uuid, action text, response_note text) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_commerce_return(target_return uuid, action text, response_note text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_referral_payout(target_id uuid, next_status text, payout_note text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_referral_payout(target_id uuid, next_status text, payout_note text) TO authenticated;

REVOKE ALL ON FUNCTION public.update_visitor_session_note(target_visitor text, note text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.update_visitor_session_note(target_visitor text, note text) TO authenticated;

REVOKE ALL ON FUNCTION public.user_directory_details(user_ids text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.user_directory_details(user_ids text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.user_directory_details(user_ids text[]) TO authenticated;

notify pgrst, 'reload schema';

REVOKE ALL ON FUNCTION commerce_private.assign_commerce_return_number() FROM PUBLIC;
CREATE TRIGGER assign_commerce_return_number
  before insert on public.commerce_returns
  for each row execute function commerce_private.assign_commerce_return_number();
