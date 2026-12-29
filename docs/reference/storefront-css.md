# Style the Zivo storefront

Storefront class names use a rewritten `zivo-` vocabulary. The layout root is `.zivo-shell[data-theme="zivo"]`. Blocks follow BEM with new stems, for example `zivo-shelf-tile`, `zivo-shelf-tile__photo`, and `zivo-base-bar`. Shared CSS files under this theme use PascalCase names such as `ProductCard.css` and `ZivoDialog.css`.

To change the main buttons across the shop, add these variables to [overrides.css](../../src/styles/frontend/default/zivo/overrides.css). The storefront selector covers the page. The root values reach dialogs mounted directly under `body`.

```css
:root,
.zivo-shell[data-theme="zivo"] {
  --zivo-tone-main: #305d53;
  --zivo-look-ctl-mainish-wording: #fff;
  --zivo-corner-sml: 4px;
}
```

Cart buttons inherit the primary color. For a different cart color, set `--zivo-look-ctl-bag-fillbg`. Scope component rules to `.zivo-shell[data-theme="zivo"]` and reserve `:root` for values needed outside it.

## Find the right file

Use this map inside the [Zivo theme](../../src/styles/frontend/default/zivo).

| Change | File |
| --- | --- |
| Palette, spacing, sizes, surfaces, borders, shadows and breakpoints | [tokens.css](../../src/styles/frontend/default/zivo/tokens.css) |
| Heading, menu, card and price typography | [typography.css](../../src/styles/frontend/default/zivo/typography.css) |
| Self-hosted fonts, reset, shared page layout | `globals.css` |
| Shared entry and import order | `index.css` |
| Navigation and product cards | `components/user/Navigation.css`, `components/user/ProductCard.css` |
| Home zivo-reel, quick navigation and feature sections | `pages/user/home/Home.css` and its imports |
| Profile overview, addresses, orders, support, notifications, referrals, coupons and responsive rules | [profile directory](../../src/styles/frontend/default/zivo/pages/user/profile), ordered by `Profile.css` |
| Address and account form dialogs | `components/common/ProfileFormDialog.css`, loaded by profile and checkout |
| Store-specific token changes | `overrides.css`, the final import in the shared entry |

For a change limited to the referral balance card, follow `.zivo-inviteflow-metric-tile--highlight` from [ReferralManagement.tsx](../../src/components/profile/ReferralManagement.tsx) to [Referral.css](../../src/styles/frontend/default/zivo/pages/user/profile/Referral.css). Edit the [shop dictionaries](../guide/customization/02-storefront-copy.md) for its label.

## Why did my change disappear?

Inspect the computed variable on the element. A published Theme Studio selection can override stylesheet defaults, and previews can set inline values. Try the default theme and the published one. Keep token names stable when editing [presets](../../src/lib/theme/themePresets.ts) so saved themes still resolve.

A route can load CSS after the shared entry and keep it mounted across navigation. Use a feature-specific prefix and import page rules from the owning page or [layout](../../src/app/[locale]/profile/layout.tsx). Related files can use relative imports. Shared components may load their own CSS. PostCSS supports nesting here. This build doesn't generate Tailwind utilities.

## Check the result

Run `node scripts/dev/check-css-imports.mjs` for syntax, missing imports and cycles. Its byte count includes source comments and imports. Measure transfer size on a cold production load after [building](../../README.md#work-on-the-code). See [Next.js stylesheet ordering](https://nextjs.org/docs/app/getting-started/css#ordering-and-merging).

Navigate between pages at desktop and phone widths. Check long translations, loading placeholders, dialog colors and button contrast on hover, keyboard focus and disabled states.
