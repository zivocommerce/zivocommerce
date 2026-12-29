import type { MetadataRoute } from "next";
import { getSiteSettings } from "@/lib/site/getSiteSettings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSiteSettings();
  const siteUrl = settings.url.replace(/\/$/, "");

  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/api/"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
