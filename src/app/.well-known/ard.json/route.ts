import { siteConfig } from "@/config/site.config";
import { buildArdManifest } from "@/lib/seo/ardManifest";
import { getSiteSettings } from "@/lib/site/getSiteSettings";

export async function GET() {
  const settings = await getSiteSettings();
  const body = JSON.stringify(
    buildArdManifest({
      name: settings.name || siteConfig.name,
      url: settings.url || siteConfig.url,
    }),
  );

  return new Response(body, {
    headers: {
      "Content-Type": "application/ard+json; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
