# Change the branding

## Put your name on the store

In **System → Site Settings**, save the shop name, public URL without a trailing slash, logo and favicon. Refresh the shop and check both the header and browser tab. A saved logo takes precedence over the one in the source tree.

## Fill the empty image slots

A fresh installation has no slides. Open **Appearance → Carousel** to add one per language. The Zivo sample uses 1672 × 941 images. Check the crop on a phone before preparing a whole set.

Use **Appearance → Layout** for the remaining artwork. Each language has its own rows.

| Position | Where shoppers see it |
| --- | --- |
| Feature banner | The first two rows sit side by side. The third spans the page below the catalog. A dashed box means the language still needs a row. |
| Page hero (`PAGE_HERO`) | Across the top of an inner page |
| Footer band (`CTA`) | Above the footer, at the same height as the page hero |

Both the hero and footer band accept a background color, a photo or both. You can also load these positions from a `layout/` pack and slides from `zivo-reel/`.

## Ship different defaults

Look up `brandLogo`, `brandLogoWhite` and `favicon` in [themeAssets.ts](../../../src/config/themeAssets.ts). Replace the corresponding files in `public/frontend/zivo/other/` or point the entries to your own folder under `public/frontend/`. Test the light and dark versions against their actual backgrounds.

Changing filenames leaves the [catalog import identifier](03-catalog-and-theme.md) alone.
