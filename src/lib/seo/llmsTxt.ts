import { localizedPath } from "@/i18n/localizedPath";

export type LlmsLocale = {
  url: string;
  lang: string;
  name: string;
};

export type LlmsBlogPost = {
  slug: string;
  title: string;
};

export type LlmsTxtInput = {
  name: string;
  url: string;
  tagline: string;
  defaultLocale: string;
  locales: readonly LlmsLocale[];
  posts?: readonly LlmsBlogPost[];
};

const PUBLIC_PATHS = [
  ["Catalog", "/products"],
  ["Makers", "/brands"],
  ["Collections", "/categories"],
  ["Notebook", "/blog"],
] as const;

function oneLine(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function siteOrigin(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * Markdown file at /llms.txt. Must start with an H1 so agents can read the site name.
 * URL segments stay as they are; language codes are the BCP-47 values.
 */
export function buildLlmsTxt(input: LlmsTxtInput): string {
  const origin = siteOrigin(input.url);
  const name = oneLine(input.name) || hostFromOrigin(origin) || "Store";
  const tagline = oneLine(input.tagline);
  const locales = input.locales.filter((locale) => locale.url && locale.lang);
  const defaultLocale =
    locales.find((locale) => locale.url === input.defaultLocale)?.url ??
    locales[0]?.url ??
    input.defaultLocale;

  const languageLines = locales.map((locale) => {
    const home = localizedPath(locale.url, "/");
    return `- [${locale.name}](${origin}${home}): ${locale.lang}`;
  });
  const pageLines = PUBLIC_PATHS.map(([label, path]) => {
    const href = localizedPath(defaultLocale, path);
    return `- [${label}](${origin}${href})`;
  });
  const postLines = (input.posts ?? [])
    .filter((post) => post.slug && post.title)
    .map((post) => {
      const href = localizedPath(defaultLocale, `/post/${post.slug}`);
      return `- [${oneLine(post.title)}](${origin}${href})`;
    });

  const summary = tagline
    ? `> ${tagline}`
    : `> Open catalog and notes from ${name}.`;

  return [
    `# ${name}`,
    "",
    summary,
    "",
    `${name} lists catalog, brand, category, and journal pages for anyone to read. Account, cart, checkout, order, and admin paths stay closed.`,
    "",
    "## Languages",
    "",
    ...languageLines,
    "",
    "## Main pages",
    "",
    ...pageLines,
    ...postLines,
    "",
    `- [Sitemap](${origin}/sitemap.xml)`,
    "",
  ].join("\n");
}

function hostFromOrigin(origin: string): string {
  try {
    return new URL(origin).hostname;
  } catch {
    return "";
  }
}
