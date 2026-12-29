# What price does the shopper pay?

Suppose a variant normally costs $100. One offer takes 20% off and another sets the price at $75. The shopper pays $75 for the item. The percentage applies to the original $100, so the two candidate prices are $80 and $75.

## Item offers

The product editor and **Marketing → Product Discounts** update the same offers. The lowest active price wins, including the base price. Higher `priority` breaks a tie. Check `isActive`, `startDate` and `endDate` if a sale is missing. An open-ended offer runs through the end of year 9999 UTC.

An `ITEM_PERCENTAGE` campaign needs `productSlugs` and `variantRules`. Select every participating SKU, including new ones. A rule can take off a percentage or amount, or set a price. See the [campaign migration](../../migrations/20261228170925_create_promotions.sql).

## Spend thresholds and coupons

For `ORDER_THRESHOLD`, compare the eligible subtotal with `minOrderAmount`. An empty product list covers the catalog. The largest qualifying discount wins, with priority settling ties. Campaign-level `discountType` and `discountValue` support percentages, fixed item prices and fixed amounts for thresholds.

The [checkout client](../../src/lib/commerce/gen3Checkout.ts) passes a coupon code to `checkout_cart_with_coupon`. The database checks the shopper, usage limits and whether the discounts can combine. See the [campaign and coupon migration](../../migrations/20261228170925_create_promotions.sql).

## Order total (conceptually)

Start with the merchandise subtotal after item offers. Add shipping, then subtract the winning threshold discount and the accepted coupon. For example, a $75 item with $5 shipping, a $10 threshold discount and an eligible $3 coupon comes to **$67**.

The [cart](../../src/app/[locale]/cart/CartPageClient.tsx) may show a fixed tax estimate on discounted merchandise. [Checkout](../../migrations/20261228170924_create_orders.sql) leaves that estimate out of the order.

When investigating an older order, use its saved `threshold_discount`, `threshold_promotion`, `coupon_discount` and `coupon_snapshot`. Today's offers may have changed.
