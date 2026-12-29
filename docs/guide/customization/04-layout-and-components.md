# Change a page layout

Before editing a component, try changing the content it renders. Header links come from `/admin/menus`. The footer reads [published posts](../running-the-admin.md#content). For the hero image or a missing homepage banner, check the [layout positions](01-brand-and-assets.md).

## Follow a page through the source

Start under `src/`. For example, to move a row of products, open `app/[locale]/page.tsx`. To rearrange the price and image inside every card, open `components/user/ProductCard.tsx`.

| Area | Source |
| --- | --- |
| Header and footer | `components/user/SiteNavigation.tsx` and `components/user/SiteFooter.tsx` |
| A section shared by several pages | `components/common/` |
| Checkout steps | `app/[locale]/checkout/page.tsx` and `components/checkout/` |
| Back office | `app/[locale]/admin/` |

For colors, spacing or typography, follow the [CSS guide](../../reference/storefront-css.md). Keep translated labels in the [message dictionaries](02-storefront-copy.md).

## Check the change

Open the edited route directly, navigate to a different page and come back without reloading. Check the mobile menu and keyboard focus. Run the [project checks](../../../README.md#work-on-the-code) before publishing.
