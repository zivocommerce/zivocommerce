import { SITEMAP_CSS } from "@/lib/seo/sitemapCss";

export const dynamic = "force-static";

export function GET() {
  return new Response(SITEMAP_CSS, {
    headers: {
      "Content-Type": "text/css; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}
