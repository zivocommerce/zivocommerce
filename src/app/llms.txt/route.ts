import { siteConfig } from "@/config/site.config";
import { getLocaleDefinition } from "@/i18n/localeRegistry";
import { listPublishedBlogPosts } from "@/lib/data/content";
import { fetchEnabledLocales } from "@/lib/i18n/fetchEnabledLocales";
import { buildLlmsTxt } from "@/lib/seo/llmsTxt";
import { getSiteSettings } from "@/lib/site/getSiteSettings";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";

export async function GET() {
  const [settings, enabled] = await Promise.all([
    getSiteSettings(),
    fetchEnabledLocales(),
  ]);
  const posts = await listPublishedBlogPosts(siteConfig.defaultLocale).catch(
    (error) => {
      rethrowStorefrontCacheSignal(error);
      return [];
    },
  );
  const locales = enabled.flatMap((url) => {
    const definition = getLocaleDefinition(url);
    return definition
      ? [{ url: definition.url, lang: definition.lang, name: definition.name }]
      : [];
  });

  const body = buildLlmsTxt({
    name: settings.name || siteConfig.name,
    url: settings.url || siteConfig.url,
    tagline: settings.tagline,
    defaultLocale: siteConfig.defaultLocale,
    locales,
    posts: posts.map((post) => ({ slug: post.slug, title: post.title })),
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
