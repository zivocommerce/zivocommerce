import type { SitemapEntry } from "@/lib/seo/sitemapEntries";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatLastModified(date: Date): string {
  return date.toISOString();
}

function formatPriority(priority: number): string {
  if (Number.isInteger(priority)) return String(priority);
  return String(priority);
}

export function renderSitemapXml(
  entries: SitemapEntry[],
  options?: { stylesheetHref?: string },
): string {
  const urls = entries
    .map((entry) => {
      const lines = [`  <url>`, `    <loc>${escapeXml(entry.url)}</loc>`];

      if (entry.alternates?.languages) {
        for (const [hreflang, href] of Object.entries(
          entry.alternates.languages,
        )) {
          lines.push(
            `    <xhtml:link rel="alternate" hreflang="${escapeXml(hreflang)}" href="${escapeXml(href)}"/>`,
          );
        }
      }

      if (entry.lastModified) {
        lines.push(
          `    <lastmod>${formatLastModified(entry.lastModified)}</lastmod>`,
        );
      }

      if (entry.changeFrequency) {
        lines.push(
          `    <changefreq>${escapeXml(entry.changeFrequency)}</changefreq>`,
        );
      }

      if (typeof entry.priority === "number") {
        lines.push(
          `    <priority>${formatPriority(entry.priority)}</priority>`,
        );
      }

      lines.push(`  </url>`);
      return lines.join("\n");
    })
    .join("\n");

  const stylesheet = options?.stylesheetHref
    ? `<?xml-stylesheet type="text/css" href="${escapeXml(options.stylesheetHref)}"?>\n`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
${stylesheet}<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
}
