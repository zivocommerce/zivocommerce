import { getSitemapEntries } from "@/lib/seo/sitemapEntries";
import { renderSitemapXml } from "@/lib/seo/renderSitemapXml";

// Site settings read the storefront revision uncached, so this cannot be ISR.
// The CDN still holds the response via s-maxage below.
export const dynamic = "force-dynamic";

const STYLESHEET_HREF = "/sitemap.css";

export async function GET() {
  const entries = await getSitemapEntries();
  const xml = renderSitemapXml(entries, { stylesheetHref: STYLESHEET_HREF });

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // The CDN is not purged on admin saves, so keep its copy short.
      "Cache-Control":
        "public, max-age=0, must-revalidate, s-maxage=300, stale-while-revalidate=600",
    },
  });
}
