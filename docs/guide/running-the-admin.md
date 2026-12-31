# Run the store from Admin

Sign in at `/admin`. If this is a new installation, [create the first administrator](getting-started.md#first-administrator). For a new shop, set the [name and branding](customization/01-brand-and-assets.md) and pick the [languages](../reference/locales.md) before entering product descriptions.

## Catalog

In **Products → Add**, enter a name, add a picture and give at least one variant a price. Choose how customers will receive the item.

| Fulfillment | What to prepare |
| --- | --- |
| `PHYSICAL` (default) | Stock and a shipping option for the customer's address |
| `DIGITAL` | A purchasable variant. Checkout skips the shipping address for digital-only orders. |
| `EXTERNAL` | The partner's purchase link on the variant |

Use categories and tags to help shoppers narrow the product list. Brands get their own pages, and brand categories organize the brand index. After publishing, check the product page in each enabled language.

### Product details and blog articles

Both editors use the same HTML rules. Visual paste removes unsupported formatting. In HTML mode, review the warning and edit the source or choose **Remove unsupported markup** before saving. Check the preview after cleanup.

Use headings, paragraphs, lists, figures, links, tables and images. Use PNG, JPEG or WebP for product and article images. The store rejects embedded frames other than YouTube, custom IDs, inline styles, scripts, style tags, inline SVG, event handlers and unapproved classes.

| Theme class | Suggested use |
| --- | --- |
| `zivo-note`, `zivo-warning` | A paragraph or section with a note or warning |
| `zivo-highlight` | A highlighted span |
| `zivo-columns`, `zivo-gallery` | A container with responsive columns or images |
| `zivo-button` | A link styled as a button |
| `zivo-table` | A table with a tinted header and alternating row bands |
| `zivo-text-center` | A centered heading or paragraph |
| `zivo-youtube` | A wrapper holding one YouTube link that is shown as a video player |

To add a YouTube video, use **Insert YouTube video** in the visual editor and enter the video URL or embed code. You can also paste the embed code into either editor. The AWS Amplify Gen 3 firewall blocks requests that contain `<iframe>`, so the store saves the video in this form and builds the player when the page is shown:

```html
<div class="zivo-youtube"><a href="https://www.youtube.com/watch?v=VIDEO_ID">YouTube</a></div>
```

Replace `VIDEO_ID` with the 11-character video ID. Add `&amp;t=90` to start at 90 seconds. The player uses a responsive 16:9 frame. Import packs can use either form.

The rules apply to product `detailContent` and article `content` in import packs. Fix any flagged records in the source files before retrying. These compatibility checks reflect the store's Gen 3 deployment. Existing database records stay intact, but unsupported formatting is filtered during display.

### Import a pack

In **System → Import Official Data**, choose the type and select one [pack folder](customization/03-catalog-and-theme.md) at a time. Sample packs live under `samples/examples/zivo/` after you clone the samples repository into `samples/`. Start with categories, brands and tags. Load products next, then any promotions that refer to them.

Read the confirmation carefully when importing again. The result depends on the content.

- By default, existing product and promotion text stays in place. The importer fills gaps in enabled languages.
- Turn on **Update existing records** to rewrite matching catalog rows from the pack, including copy, images, prices and sale prices. Shop-only records stay. Existing orders and carts keep the original SKU IDs.
- Product stock stays at the shop value unless **Overwrite existing stock with pack values** is also on. New SKUs always take stock from the pack.
- A brand import can replace its logo. Carousel and layout imports replace matching banner rows.
- Site settings update only nonblank values and explicitly named images. A blank URL keeps the current public URL. Localized names merge by enabled language. A named image missing from the folder fails the import.
- Page SEO and menus can overwrite localized content.

## Delivery

If checkout offers no shipping options, follow the customer's address through **Delivery**.

1. Is the destination listed in **Deliverable Countries**?
2. Does a **Shipping Template** cover the region and the product? Check weight bands, flat rates and free shipping thresholds against the actual cart.
3. For collection, open **Pickup Points** and verify the location, hours and eligibility.

## Marketing

Use **Product Discounts** for an item or variant, **Spend & Save** for a minimum basket amount and **Coupons** for a code. Check the dates, usage limits and intended audience before advertising a code. You can target first orders or specific customers. See [pricing rules](../reference/promotions.md) for overlapping offers.

## Orders and fulfillment

Find the purchase in **Orders → Order List** using its date, status or payment state. Open it to compare the items, address and [payment reference](payments.md#reconcile-a-payment). A paid order still needs fulfillment. Record each parcel and tracking number as it leaves.

For a return, open **Orders → Returns**, review the request and explain the decision in the notes. If money is due, [issue the refund](payments.md#refunds) and record the outcome.

### Referrals

Enable commissions at `/admin/referrals`. A member's signup referrer is recorded once at the first verified sign-in. A purchase follows the last checkout referral cookie, so the two can differ. Eligible commissions appear after payment. Check **Orders → Referral Commission** for payout requests.

Developers can test repeated payment events, eligibility and self-referrals locally with `aws amplifygen3 local db query --file scripts/dev/check-referral-payment.sql`. The script rolls back its changes.

## Users and access

Each account has one role. At `/admin/users`, administrators can change roles and disable, restore or delete customer accounts. Administrator accounts are protected from those actions. Granting admin access also grants affiliate capabilities, including payout requests.

Guest checkout starts off. To accept guest orders, review **System → Currency & tax** and the [human verification settings](../architecture/auth-mail.md#limits-and-verification).

## Content

Publish About, Contact and policy pages as posts in the Official journal category. The footer uses these posts. Keep slugs stable so existing links keep working.

Use **Content → Posts** for translations and categories, or connect an editor through the [Blog Content API](../reference/blog-content-api.md). Manage shared images and video at `/admin/media`. See [media storage](../../infra/media/README.md) for upload limits.

## Support and communication

Use **Support → Tickets** to discuss a case privately with a member and attach images. Use **Site Messages** to reach one verified member or broadcast an update. For email, run `npm run setup:secrets` to deploy the SMTP group, check readiness in **System → Email Settings** and send yourself a message from **Support → Email**.

### Order notifications and unpaid orders

Save the public site URL, test SMTP with **Compose Email**, then turn on **System → Email Settings → Order emails** and select the events you want. Check that the [order schedule](background-jobs.md#deploy-or-upgrade-the-jobs-stack) is active. Look in **Support → Email Outbox** after the next run.

Turning off delivery leaves order expiration running. Queued messages for disabled events can be skipped permanently. Review [delivery behavior](background-jobs.md#order-email) before changing the switch. For account verification and resets, see [Amplify Auth](../architecture/auth-mail.md).

### Read incoming mail

Choose **Support → Email → Inbox → Sync new mail**. Configure the IMAP group with `npm run setup:secrets` and enable inbox sync in Email Settings. IMAP uses the SMTP credentials and needs a public IPv4 host with TLS or STARTTLS. The first sync starts with recent mail. Each run imports up to 25 messages and saves its position. Messages over 1 MiB show headers only.

## Analytics and audit history

**Customer analytics → Visitor Sessions** helps trace a visit. Carts and wishlists show signed-in shoppers' current selections in read-only views. Add a measurement ID in **System → Google Analytics** if you also collect browser events there.

For a change to an order, shipment, payment, account or setting, open **System → Audit Logs**. Search the roughly 90-day window by action, resource, order ID or the full actor email. Guest entries begin with `guest:`. The display window doesn't tell you when records are deleted.
