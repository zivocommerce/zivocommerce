# How storefront languages work

A shopper visiting `/jp` reads Japanese content stored under `ja`. This distinction matters when editing dictionaries, importing products or calling the [publishing API](blog-content-api.md).

| Language | URL locale | Content code | Default product list URL when enabled |
| --- | --- | --- | --- |
| English | en | en | `/products` |
| Simplified Chinese | cn | zh | `/cn/products` |
| Japanese | jp | ja | `/jp/products` |
| Korean | kr | ko | `/kr/products` |

## Choose what shoppers see

Only English is active on a fresh store. **System → Language settings** lets you enable installed languages. The selection in `site.locales.enabled` controls the switcher, public links, sitemap, hreflang and editor tabs. Translate interface labels in the [message files](../guide/customization/02-storefront-copy.md).

The primary locale stays enabled and has no URL prefix. Visiting `/` keeps that language regardless of browser preferences. A redundant primary prefix or a disabled prefix redirects to the unprefixed page with status 308.

Admin stays at `/admin`. A localized admin URL redirects there. The `admin_lang` cookie remembers the interface choice for a year. Without it, Chinese browsers get Simplified Chinese and other browsers get English.

## Why did English appear on a Japanese page?

[localeConfig.ts](../../src/lib/kit/localeConfig.ts) answers two questions.

- `DEFAULT_URL_LOCALE` sets the primary language for an unknown preference, including the root page, root 404, SEO x-default, new profiles and orders without a language.
- `FALLBACK_LANGUAGES` lists alternatives when the requested translation is missing. Lookup tries the requested language, the listed alternatives in order, the primary language and finally available nonempty content.

Both settings start with English. If you switch the primary to `cn` and leave English as fallback, a Japanese product page tries Japanese, English and then Simplified Chinese.

## Add a language to the build

1. Extend `LOCALE_DEFINITIONS` and `INSTALLED_LOCALES` in the configuration above. Use the same code for URLs and content for new languages. Keep the existing aliases for older links.
2. Add shop and bill dictionaries. Register both static imports in the [message catalog](../../src/i18n/frontendMessageCatalog.ts). Missing required packs cause a load error. [Request handling](../../src/i18n/request.ts) selects the messages.
3. Check order email, SEO and address translations. Every fallback needs complete shop, bill and order email packs.
4. Deploy and enable the language when the catalog is ready. The [Blog Content API](blog-content-api.md) checks [defined languages](../../src/lib/kit/contentLanguages.ts) independently of the storefront selection.

## Build links without a double prefix

Use `localizedPath` or `adminHref` for plain URL strings. Give next-intl links and routers the unprefixed path because they handle localization themselves.

The locale layout generates parameters for installed locales. Product, post, category, brand and tag pages render on the first request for a slug. Admin routes internally use the primary locale.
