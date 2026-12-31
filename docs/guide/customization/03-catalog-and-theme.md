# Start a catalog or bring your own pack

For a small range, [add products in Admin](../running-the-admin.md#catalog). Bulk imports are useful when you already have a set of products and images to reuse across stores. The optional Zivo samples live outside this repository. Clone that repository into `samples/`, then import from `samples/examples/zivo/`. Starter packs are under `samples/templates/`.

## Prepare an import

Open a pack folder and look for `official-pack.json` beside `data.json`. The manifest's `theme` must match `officialImportTheme` in [site.config.ts](../../../src/config/site.config.ts). This project starts with `zivo`.

Keep the product images with their data in the pack's `img/`, `variants/` and `detail/` directories. You can also upload pictures later from the product editor.

If you rename the theme, update the configuration, the key in `THEME_ASSETS` and each manifest together. A [different logo or asset folder](01-brand-and-assets.md) alone doesn't require a new theme ID.

## Check the result

Follow the [import sequence](../running-the-admin.md#import-a-pack). Visit `/products` and `/brands`, open a product and choose a variant. Compare the price and picture against the source data. Add that variant to the cart and check that the same selection reaches checkout.
