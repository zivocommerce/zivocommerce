# Find the text you want to change

Suppose the homepage says “Picked for you” and you'd prefer “New arrivals”. Open [shop/en.json](../../../src/i18n/locales/frontend/default/shop/en.json), find `start.shelfTitle` and change its value. Reload the storefront to check the result.

The neighboring `start.dealTitle` controls the sale tab. If that tab is missing, check the catalog first. The default theme waits for two discounted products.

## Which editor should I use?

| Text | Where to edit it |
| --- | --- |
| Navigation labels | `mast` in the shop dictionary. Change the menu entries themselves at `/admin/menus`. |
| Product descriptions and posts | The item's language tabs in Admin |
| Feature banner button, description or title | The banner row in **Appearance → Layout** |
| Inner-page tagline or footer band | The corresponding Layout row. The page supplies its own main heading. |
| Payment and billing messages | `src/i18n/locales/frontend/default/bill/` |
| Search titles and descriptions | **System → Page SEO** where available, otherwise `src/i18n/seo/` |

## Translate the change

Use the same key in every dictionary and preserve placeholders. The file names use `en`, `zh`, `ja` and `ko`. Check the [URL and language mapping](../../reference/locales.md) if you're translating a page under `/cn`, `/jp` or `/kr`.

Try a longer translation on a narrow screen and check the checkout buttons as well as the homepage.
