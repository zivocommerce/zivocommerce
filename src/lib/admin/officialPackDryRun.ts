import { isSvgFile, richTextProblems } from "../richText/policy";
import { validPromotionSlug } from "./promotionSlug";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  OFFICIAL_PACK_FILENAME,
  OFFICIAL_PACK_IDS,
  isOfficialPackFolderName,
  parseOfficialPackManifest,
  type OfficialPackId,
} from "../../utils/validateOfficialPack";
import {
  BANNER_POSITION_HOME,
  isLayoutBannerPosition,
} from "../banners/positions";
import {
  isOfficialShippingPack,
  normalizeOfficialSkus,
  parseOfficialShippingPack,
} from "./parseOfficialShippingPack";
import {
  officialExternalVariantsHaveLinks,
  officialProductNeedsExternalLinks,
  readBrandCategoryNames,
} from "../../utils/officialImportHelpers";
import { normalizeFulfillmentType } from "../../config/fulfillment";
import {
  brandSlugFromMenuImageKey,
  collectMenuImageKeys,
  parseMenuPack,
} from "../navigation/menuPack";

export type DryRunIssue = {
  level: "error" | "warn";
  pack: string;
  path: string;
  message: string;
};

export type OfficialPackDryRunResult = {
  themeRoot: string;
  expectedTheme: string;
  packsChecked: number;
  records: number;
  issues: DryRunIssue[];
};

const IMAGE_NAME = /\.(jpg|jpeg|png|webp|ico|svg)$/i;
const BLOG_DATA_FILE = /^data(?:_[\w-]+)?\.json$/i;

function bareImageFilename(name: string): string {
  return decodeURIComponent(name.split("/").pop()?.split("?")[0] || name);
}

function collectHtmlImageFilenames(html: string): string[] {
  if (!html) return [];
  const names: string[] = [];
  const seen = new Set<string>();
  const re = /<img\b[^>]*?\bsrc=(["'])([^"']+)\1/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const bare = bareImageFilename(match[2]).trim();
    if (!bare || seen.has(bare)) continue;
    if (
      /^https?:\/\//i.test(match[2].trim()) ||
      match[2].trim().startsWith("data:")
    ) {
      continue;
    }
    seen.add(bare);
    names.push(bare);
  }
  return names;
}

function variantImageFilenamesFromJson(variant: {
  images?: unknown;
}): string[] {
  const names: string[] = [];
  if (Array.isArray(variant.images)) {
    for (const item of variant.images) {
      if (typeof item === "string" && item.trim()) names.push(item.trim());
    }
  }
  return names.map(bareImageFilename);
}

export type DryRunOptions = {
  expectedTheme: string;
  /** Localized maps should include at least these langs (missing extras = warn). */
  contentLangs?: readonly string[];
  onlyPacks?: readonly OfficialPackId[];
  onPack?: (pack: OfficialPackId) => void;
  /** When true, enforce stricter rules for customer sample packs. */
  isSamplePack?: boolean;
};

export function isSamplePackRoot(themeRoot: string): boolean {
  const normalized = themeRoot.replace(/\\/g, "/").replace(/\/$/, "");
  return (
    /\/samples\/examples\/[^/]+$/.test(normalized) ||
    /\/samples\/[^/]+$/.test(normalized) ||
    /\/examples\/[^/]+$/.test(normalized)
  );
}

function issue(
  issues: DryRunIssue[],
  level: DryRunIssue["level"],
  pack: string,
  path: string,
  message: string,
) {
  issues.push({ level, pack, path, message });
}

function readJson(file: string): { ok: true; data: unknown } | { ok: false } {
  try {
    return { ok: true, data: JSON.parse(readFileSync(file, "utf8")) };
  } catch {
    return { ok: false };
  }
}

function asBlogPostRecords(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") return [data];
  return [];
}

function listDirs(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => {
    if (name.startsWith(".") || name.startsWith("_")) return false;
    try {
      return statSync(join(dir, name)).isDirectory();
    } catch {
      return false;
    }
  });
}

function listImageNames(dir: string): Set<string> {
  const names = new Set<string>();
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return names;
  for (const name of readdirSync(dir)) {
    if (IMAGE_NAME.test(name)) names.add(name);
  }
  return names;
}

function recordSlug(obj: unknown): string {
  if (!obj || typeof obj !== "object") return "";
  const slug = (obj as { slug?: unknown }).slug;
  return typeof slug === "string" ? slug.trim() : "";
}

function localizedKeys(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  return Object.keys(value as Record<string, unknown>);
}

function checkNameMap(
  issues: DryRunIssue[],
  pack: string,
  path: string,
  name: unknown,
  contentLangs: readonly string[],
) {
  const keys = localizedKeys(name);
  if (keys.length === 0) {
    issue(issues, "error", pack, path, "missing localized name map");
    return;
  }
  if (!keys.includes("en")) {
    issue(issues, "error", pack, path, "name map missing en");
  }
  const missing = contentLangs.filter((lang) => !keys.includes(lang));
  if (missing.length > 0) {
    issue(
      issues,
      "warn",
      pack,
      path,
      `name map missing langs: ${missing.join(", ")}`,
    );
  }
}

function requireImages(
  issues: DryRunIssue[],
  pack: string,
  path: string,
  wanted: string[],
  available: Set<string>,
  level: DryRunIssue["level"] = "warn",
) {
  for (const name of wanted) {
    const bare = name.split("/").pop()?.split("?")[0] || name;
    if (!bare) continue;
    if (!available.has(bare)) {
      issue(issues, level, pack, path, `missing image ${bare}`);
    }
  }
}

function loadSidecar(
  packDir: string,
  pack: OfficialPackId,
  expectedTheme: string,
  issues: DryRunIssue[],
): boolean {
  const sidecar = join(packDir, OFFICIAL_PACK_FILENAME);
  if (!existsSync(sidecar)) {
    issue(issues, "error", pack, sidecar, `missing ${OFFICIAL_PACK_FILENAME}`);
    return false;
  }
  const parsed = readJson(sidecar);
  if (!parsed.ok) {
    issue(issues, "error", pack, sidecar, "invalid JSON");
    return false;
  }
  const manifest = parseOfficialPackManifest(parsed.data);
  if (!manifest) {
    issue(issues, "error", pack, sidecar, "invalid official-pack.json");
    return false;
  }
  if (manifest.pack !== pack) {
    issue(
      issues,
      "error",
      pack,
      sidecar,
      `pack id ${manifest.pack} does not match folder ${pack}`,
    );
  }
  if (manifest.theme !== expectedTheme) {
    issue(
      issues,
      "error",
      pack,
      sidecar,
      `theme ${manifest.theme} does not match ${expectedTheme}`,
    );
  }
  return true;
}

function loadDataJson(
  packDir: string,
  pack: string,
  issues: DryRunIssue[],
): unknown | undefined {
  const file = join(packDir, "data.json");
  if (!existsSync(file)) {
    issue(issues, "error", pack, file, "missing data.json");
    return undefined;
  }
  const parsed = readJson(file);
  if (!parsed.ok) {
    issue(issues, "error", pack, file, "invalid JSON");
    return undefined;
  }
  return parsed.data;
}

function checkSlugList(
  issues: DryRunIssue[],
  pack: string,
  items: unknown[],
  pathPrefix: string,
): Set<string> {
  const slugs = new Set<string>();
  items.forEach((item, index) => {
    const path = `${pathPrefix}[${index}]`;
    const slug = recordSlug(item);
    if (!slug) {
      issue(issues, "error", pack, path, "missing slug");
      return;
    }
    if (slugs.has(slug)) {
      issue(issues, "error", pack, path, `duplicate slug ${slug}`);
    }
    slugs.add(slug);
  });
  return slugs;
}

type CrossRefs = {
  productSlugs: Set<string>;
  variantSkus: Set<string>;
  tagSlugs: Set<string>;
  categorySlugs: Set<string>;
  brandSlugs: Set<string>;
  brandCategoryNames: Set<string>;
  brandCategoryRefs: Array<{ path: string; name: string }>;
  productTagSlugs: Map<string, string[]>;
  productCategory: Map<string, string>;
  productBrand: Map<string, string>;
  promotionProductSlugs: string[][];
  shippingTemplateSkus: Array<{ path: string; sku: string }>;
};

function emptyCross(): CrossRefs {
  return {
    productSlugs: new Set(),
    variantSkus: new Set(),
    tagSlugs: new Set(),
    categorySlugs: new Set(),
    brandSlugs: new Set(),
    brandCategoryNames: new Set(),
    brandCategoryRefs: [],
    productTagSlugs: new Map(),
    productCategory: new Map(),
    productBrand: new Map(),
    promotionProductSlugs: [],
    shippingTemplateSkus: [],
  };
}

function checkProductData(
  packDir: string,
  issues: DryRunIssue[],
  langs: readonly string[],
  cross: CrossRefs,
): number {
  const pack = "productData";
  let records = 0;
  const slugs = new Set<string>();
  for (const folder of listDirs(packDir)) {
    const dir = join(packDir, folder);
    const jsonPath = join(dir, "data.json");
    records += 1;
    if (!existsSync(jsonPath)) {
      issue(issues, "error", pack, jsonPath, "missing data.json");
      continue;
    }
    const parsed = readJson(jsonPath);
    if (!parsed.ok) {
      issue(issues, "error", pack, jsonPath, "invalid JSON");
      continue;
    }
    const product = parsed.data as Record<string, unknown>;
    const slug = recordSlug(product);
    if (!slug) {
      issue(issues, "error", pack, jsonPath, "missing slug");
    } else if (slugs.has(slug)) {
      issue(issues, "error", pack, jsonPath, `duplicate slug ${slug}`);
    } else {
      slugs.add(slug);
      cross.productSlugs.add(slug);
    }
    checkNameMap(issues, pack, jsonPath, product.name, langs);
    const gallery = listImageNames(join(dir, "img"));
    // Match the filename maps built by ProductBatchImportSection.
    const variantImages = new Set([
      ...gallery,
      ...listImageNames(join(dir, "variants")),
      ...listImageNames(join(dir, "variant")),
    ]);
    const detailImages = new Set([
      ...variantImages,
      ...listImageNames(join(dir, "detail")),
    ]);
    for (const file of detailImages) {
      if (isSvgFile(file))
        issue(
          issues,
          "error",
          pack,
          jsonPath,
          "Unsupported product SVG: " + file,
        );
    }
    if (gallery.size === 0) {
      issue(issues, "warn", pack, join(dir, "img"), "no gallery images");
    }
    const variants = Array.isArray(product.variants) ? product.variants : [];
    for (const variant of variants) {
      if (!variant || typeof variant !== "object") continue;
      const sku =
        typeof (variant as { sku?: unknown }).sku === "string"
          ? (variant as { sku: string }).sku.trim()
          : "";
      if (sku) cross.variantSkus.add(sku);
      requireImages(
        issues,
        pack,
        jsonPath,
        variantImageFilenamesFromJson(variant as { images?: unknown }),
        variantImages,
      );
    }
    const problems = richTextProblems(product.detailContent);
    if (problems)
      issue(
        issues,
        "error",
        pack,
        jsonPath,
        "Gen 3 HTML / XSS prevention: remove unsupported markup: " + problems,
      );
    const detailContent = product.detailContent;
    const htmlChunks: string[] = [];
    if (typeof detailContent === "string") htmlChunks.push(detailContent);
    else if (detailContent && typeof detailContent === "object") {
      for (const value of Object.values(
        detailContent as Record<string, unknown>,
      )) {
        if (typeof value === "string") htmlChunks.push(value);
      }
    }
    requireImages(
      issues,
      pack,
      jsonPath,
      htmlChunks.flatMap((html) => collectHtmlImageFilenames(html)),
      detailImages,
    );
    const tagSlugs = Array.isArray(product.tagSlugs)
      ? product.tagSlugs.filter(
          (item): item is string => typeof item === "string",
        )
      : [];
    if (slug) cross.productTagSlugs.set(slug, tagSlugs);
    if (slug && typeof product.categorySlug === "string") {
      cross.productCategory.set(slug, product.categorySlug.trim());
    }
    if (slug && typeof product.brandSlug === "string") {
      cross.productBrand.set(slug, product.brandSlug.trim());
    }
    const rawFulfillment =
      typeof product.fulfillmentType === "string"
        ? product.fulfillmentType.trim()
        : "";
    if (!rawFulfillment) {
      issue(
        issues,
        "warn",
        pack,
        jsonPath,
        "missing fulfillmentType (defaults to PHYSICAL)",
      );
    } else {
      const normalized = normalizeFulfillmentType(rawFulfillment);
      if (
        normalized === "PHYSICAL" &&
        rawFulfillment.toUpperCase() !== "PHYSICAL"
      ) {
        issue(
          issues,
          "error",
          pack,
          jsonPath,
          `invalid fulfillmentType ${rawFulfillment}`,
        );
      }
    }
    if (
      officialProductNeedsExternalLinks(product.fulfillmentType) &&
      !officialExternalVariantsHaveLinks(product.variants)
    ) {
      issue(
        issues,
        "error",
        pack,
        jsonPath,
        "EXTERNAL products need a valid http(s) externalLink on every variant",
      );
    }
  }
  if (records === 0) {
    issue(issues, "error", pack, packDir, "no product folders");
  }
  return records;
}

function brandCategoryKey(name: unknown): string {
  if (!name || typeof name !== "object" || Array.isArray(name)) return "";
  const map = name as Record<string, unknown>;
  const en = map.en;
  if (typeof en === "string" && en.trim()) return en.trim();
  const first = Object.values(map).find((value): value is string => {
    return typeof value === "string" && Boolean(value.trim());
  });
  return first?.trim() ?? "";
}

function checkFolderRecords(
  packDir: string,
  pack: OfficialPackId,
  issues: DryRunIssue[],
  langs: readonly string[],
  slugSink: Set<string>,
  cross?: CrossRefs,
): number {
  let records = 0;
  const slugs = new Set<string>();
  for (const folder of listDirs(packDir)) {
    const dir = join(packDir, folder);
    const jsonPath = join(dir, "data.json");
    records += 1;
    if (!existsSync(jsonPath)) {
      issue(issues, "error", pack, jsonPath, "missing data.json");
      continue;
    }
    const parsed = readJson(jsonPath);
    if (!parsed.ok) {
      issue(issues, "error", pack, jsonPath, "invalid JSON");
      continue;
    }
    const row = parsed.data as Record<string, unknown>;
    const slug = recordSlug(row) || folder;
    if (slugs.has(slug)) {
      issue(issues, "error", pack, jsonPath, `duplicate slug ${slug}`);
    }
    slugs.add(slug);
    slugSink.add(slug);
    checkNameMap(issues, pack, jsonPath, row.name, langs);
    if (pack === "brandsData" && cross) {
      const categoryNames = readBrandCategoryNames(row.categoryNames);
      if (categoryNames.invalid) {
        issue(
          issues,
          "error",
          pack,
          jsonPath,
          "categoryNames must be a list of brand-category English names",
        );
      } else {
        for (const name of categoryNames.names) {
          cross.brandCategoryRefs.push({ path: jsonPath, name });
        }
      }
    }
  }
  if (records === 0) {
    issue(issues, "error", pack, packDir, "no record folders");
  }
  return records;
}

function checkBlogPosts(
  packDir: string,
  issues: DryRunIssue[],
  langs: readonly string[],
): number {
  const pack = "blogPosts";
  let records = 0;
  for (const folder of listDirs(packDir)) {
    const dir = join(packDir, folder);
    const images = listImageNames(join(dir, "img"));
    const dataFiles = existsSync(dir)
      ? readdirSync(dir).filter((name) => BLOG_DATA_FILE.test(name))
      : [];
    if (dataFiles.length === 0) {
      issue(issues, "error", pack, dir, "no data.json / data_<lang>.json");
      continue;
    }
    for (const fileName of dataFiles) {
      const jsonPath = join(dir, fileName);
      const parsed = readJson(jsonPath);
      if (!parsed.ok) {
        issue(issues, "error", pack, jsonPath, "invalid JSON");
        continue;
      }
      for (const raw of asBlogPostRecords(parsed.data)) {
        records += 1;
        const post = raw as Record<string, unknown>;
        const slug = recordSlug(post);
        if (!slug) issue(issues, "error", pack, jsonPath, "missing slug");
        const language =
          typeof post.language === "string" ? post.language.trim() : "";
        if (!language) {
          issue(issues, "error", pack, jsonPath, "missing language");
        } else if (langs.length > 0 && !langs.includes(language)) {
          issue(
            issues,
            "warn",
            pack,
            jsonPath,
            `language ${language} is not an installed content lang`,
          );
        }
        const cover =
          typeof post.coverImage === "string" ? post.coverImage.trim() : "";
        const problems = richTextProblems(post.content);
        if (problems)
          issue(
            issues,
            "error",
            pack,
            jsonPath,
            "Gen 3 HTML / XSS prevention: remove unsupported markup: " +
              problems,
          );
        const html = typeof post.content === "string" ? post.content : "";
        const wanted = [
          ...(cover ? [cover] : []),
          ...collectHtmlImageFilenames(html),
        ];
        if (cover && isSvgFile(cover))
          issue(
            issues,
            "error",
            pack,
            jsonPath,
            "Unsupported cover SVG: " + cover,
          );
        requireImages(issues, pack, jsonPath, wanted, images);
      }
    }
  }
  if (records === 0) {
    issue(issues, "warn", pack, packDir, "no blog post records");
  }
  return records;
}

function checkMenus(
  packDir: string,
  data: unknown,
  issues: DryRunIssue[],
  langs: readonly string[],
): number {
  const parsed = parseMenuPack(data);
  if (!parsed.ok) {
    const message =
      parsed.error.code === "badTree"
        ? `invalid menu tree for ${parsed.error.language}`
        : parsed.error.code === "badLanguage"
          ? `unknown menu language ${parsed.error.language}`
          : parsed.error.code === "empty"
            ? "no menu languages"
            : "invalid menu pack";
    issue(issues, "error", "menus", "data.json", message);
    return 0;
  }

  const themeRoot = join(packDir, "..");
  const seenImages = new Set<string>();
  for (const language of parsed.languages) {
    if (!langs.includes(language.language)) {
      issue(
        issues,
        "warn",
        "menus",
        language.language,
        `language ${language.language} is not an installed content lang`,
      );
    }
    for (const imageKey of collectMenuImageKeys(language.items)) {
      if (seenImages.has(imageKey)) continue;
      seenImages.add(imageKey);
      const inPack =
        existsSync(join(packDir, imageKey)) ||
        existsSync(join(packDir, "img", imageKey.split("/").pop() || imageKey));
      const inTheme = existsSync(join(themeRoot, imageKey));
      if (inPack || inTheme) continue;
      if (brandSlugFromMenuImageKey(imageKey)) {
        issue(
          issues,
          "warn",
          "menus",
          imageKey,
          "brand logo file is not in this theme; import uses the saved brand logo",
        );
        continue;
      }
      issue(issues, "warn", "menus", imageKey, `missing image ${imageKey}`);
    }
  }
  return parsed.languages.length;
}

function checkJsonArrayPack(
  packDir: string,
  pack: OfficialPackId,
  issues: DryRunIssue[],
  langs: readonly string[],
  cross: CrossRefs,
  options: DryRunOptions,
): number {
  const data = loadDataJson(packDir, pack, issues);
  if (data === undefined) return 0;
  if (pack === "menus") {
    return checkMenus(packDir, data, issues, langs);
  }
  if (pack === "shipping-templates") {
    if (!isOfficialShippingPack(data)) {
      issue(
        issues,
        "error",
        pack,
        "data.json",
        "shipping pack must be { templates, pickupPoints }",
      );
      return 0;
    }
    const packData = parseOfficialShippingPack(data);
    packData.templates.forEach((item, index) => {
      const name = item.name;
      if (typeof name !== "string" || !name.trim()) {
        issue(issues, "error", pack, `templates[${index}]`, "missing name");
      }
      for (const sku of normalizeOfficialSkus(item.skus)) {
        cross.shippingTemplateSkus.push({
          path: `templates[${index}]`,
          sku,
        });
      }
    });
    packData.pickupPoints.forEach((point, index) => {
      if (typeof point.name !== "string" || !point.name.trim()) {
        issue(issues, "error", pack, `pickupPoints[${index}]`, "missing name");
      }
      if (typeof point.country !== "string" || !point.country.trim()) {
        issue(
          issues,
          "error",
          pack,
          `pickupPoints[${index}]`,
          "missing country",
        );
      }
      if (
        typeof point.addressLine1 !== "string" ||
        !point.addressLine1.trim()
      ) {
        issue(
          issues,
          "error",
          pack,
          `pickupPoints[${index}]`,
          "missing addressLine1",
        );
      }
    });
    return packData.templates.length + packData.pickupPoints.length;
  }
  if (pack === "seo-pages") {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      issue(issues, "error", pack, "data.json", "data.json must be an object");
      return 0;
    }
    const pages = (data as { pages?: unknown }).pages;
    if (!pages || typeof pages !== "object" || Array.isArray(pages)) {
      issue(issues, "error", pack, "data.json", "data.json must include pages");
      return 0;
    }
    return Object.keys(pages as object).length;
  }
  if (pack === "site-settings") {
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      issue(issues, "error", pack, "data.json", "data.json must be an object");
      return 0;
    }
  } else if (!Array.isArray(data)) {
    issue(issues, "error", pack, "data.json", "data.json must be an array");
    return 0;
  }
  const items = Array.isArray(data) ? data : [];
  const images = listImageNames(join(packDir, "img"));

  if (pack === "tags") {
    const slugs = checkSlugList(issues, pack, items, "data.json");
    slugs.forEach((slug) => cross.tagSlugs.add(slug));
    items.forEach((item, index) => {
      checkNameMap(
        issues,
        pack,
        `data.json[${index}]`,
        (item as { name?: unknown }).name,
        langs,
      );
    });
    return items.length;
  }

  if (pack === "categories" || pack === "blogCategories") {
    const slugs = checkSlugList(issues, pack, items, "data.json");
    if (pack === "categories") {
      slugs.forEach((slug) => cross.categorySlugs.add(slug));
    }
    items.forEach((item, index) => {
      const row = item as { name?: unknown; image?: unknown };
      checkNameMap(issues, pack, `data.json[${index}]`, row.name, langs);
      if (typeof row.image === "string" && row.image.trim()) {
        requireImages(issues, pack, `data.json[${index}]`, [row.image], images);
      }
    });
    return items.length;
  }

  if (pack === "carousel" || pack === "layout") {
    items.forEach((item, index) => {
      const row = item as {
        slug?: unknown;
        image?: unknown;
        backgroundColor?: unknown;
        locale?: unknown;
        position?: unknown;
      };
      if (typeof row.slug !== "string" || !row.slug.trim()) {
        issue(issues, "error", pack, `data.json[${index}]`, "missing slug");
      }
      if (typeof row.locale !== "string" || !row.locale.trim()) {
        issue(issues, "error", pack, `data.json[${index}]`, "missing locale");
      }
      if (
        pack === "carousel" &&
        row.position &&
        row.position !== BANNER_POSITION_HOME
      ) {
        issue(
          issues,
          "error",
          pack,
          `data.json[${index}]`,
          "position must be HOME",
        );
      }
      if (
        pack === "layout" &&
        !isLayoutBannerPosition(
          typeof row.position === "string" ? row.position : undefined,
        )
      ) {
        issue(
          issues,
          "error",
          pack,
          `data.json[${index}]`,
          "position must be BLOCK, PAGE_HERO, or CTA",
        );
      }
      const colorCapable =
        row.position === "PAGE_HERO" || row.position === "CTA";
      const color =
        typeof row.backgroundColor === "string"
          ? row.backgroundColor.trim()
          : "";
      if (typeof row.image === "string" && row.image.trim()) {
        requireImages(issues, pack, `data.json[${index}]`, [row.image], images);
      } else if (
        colorCapable &&
        /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)
      ) {
        // Color-only page hero or footer band.
      } else if (colorCapable) {
        issue(
          issues,
          "error",
          pack,
          `data.json[${index}]`,
          "missing image or backgroundColor",
        );
      } else {
        issue(issues, "error", pack, `data.json[${index}]`, "missing image");
      }
      if (color && !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) {
        issue(
          issues,
          "error",
          pack,
          `data.json[${index}]`,
          "backgroundColor must be a hex color",
        );
      }
    });
    return items.length;
  }

  if (pack === "promotions") {
    const seen = new Set<string>();
    items.forEach((item, index) => {
      const row = item as {
        name?: unknown;
        productSlugs?: unknown;
        slug?: unknown;
        promotionType?: string;
        discountType?: string;
        variantRules?: unknown;
      };
      if (row.promotionType !== "ORDER_THRESHOLD") {
        if (!validPromotionSlug(row.slug) || seen.has(row.slug)) {
          issue(
            issues,
            "error",
            pack,
            `data.json[${index}].slug`,
            "invalid or duplicate promotion slug",
          );
        } else seen.add(row.slug);
      }
      checkNameMap(issues, pack, `data.json[${index}]`, row.name, langs);
      if (row.promotionType !== "ORDER_THRESHOLD") {
        if (row.discountType !== "ITEM_RULES") {
          issue(
            issues,
            "error",
            pack,
            `data.json[${index}].discountType`,
            "item campaigns must use ITEM_RULES",
          );
        }
        if (
          !row.variantRules ||
          typeof row.variantRules !== "object" ||
          Array.isArray(row.variantRules) ||
          Object.keys(row.variantRules as object).length === 0
        ) {
          issue(
            issues,
            "error",
            pack,
            `data.json[${index}].variantRules`,
            "item campaigns must include variantRules",
          );
        }
      }
      const slugs = Array.isArray(row.productSlugs)
        ? row.productSlugs.filter(
            (value): value is string => typeof value === "string",
          )
        : [];
      cross.promotionProductSlugs.push(slugs);
    });
    return items.length;
  }

  if (pack === "brandCategories") {
    items.forEach((item, index) => {
      const name = (item as { name?: unknown }).name;
      checkNameMap(issues, pack, `data.json[${index}]`, name, langs);
      const key = brandCategoryKey(name);
      if (key) cross.brandCategoryNames.add(key);
    });
    return items.length;
  }

  if (pack === "site-settings") {
    const body = data as {
      site?: { url?: unknown; name?: unknown };
      email?: {
        smtpPassword?: unknown;
        smtpHost?: unknown;
        smtpUsername?: unknown;
      };
      assets?: Record<string, unknown>;
    };
    const email = body.email ?? {};
    if (typeof email.smtpPassword === "string" && email.smtpPassword.trim()) {
      issue(
        issues,
        options.isSamplePack ? "error" : "warn",
        pack,
        "email.smtpPassword",
        options.isSamplePack
          ? "sample packs must not include SMTP passwords"
          : "remove smtpPassword from pack data before sharing",
      );
    }
    if (options.isSamplePack) {
      const url =
        typeof body.site?.url === "string" ? body.site.url.trim() : "";
      const name =
        typeof body.site?.name === "string" ? body.site.name.trim() : "";
      const officialDemo =
        options.expectedTheme === "zivo" &&
        /(?:^|\/)examples\/zivo\/site-settings$/.test(
          packDir.replace(/\\/g, "/"),
        ) &&
        name === "Zivo Devices" &&
        url === "https://demo.zivocommerce.com";
      if (url && !officialDemo) {
        issue(
          issues,
          "error",
          pack,
          "site.url",
          "leave site.url empty so buyers set their own domain",
        );
      }
      if (name && !officialDemo) {
        issue(
          issues,
          "error",
          pack,
          "site.name",
          "leave site.name empty so buyers set their own store name",
        );
      }
    }
    const assets = body.assets || {};
    for (const [key, value] of Object.entries(assets)) {
      if (typeof value === "string" && value.trim()) {
        requireImages(issues, pack, `assets.${key}`, [value], images);
      }
    }
    return 1;
  }

  return items.length;
}

function checkCrossRefs(issues: DryRunIssue[], cross: CrossRefs) {
  for (const [slug, tags] of cross.productTagSlugs) {
    for (const tag of tags) {
      if (cross.tagSlugs.size > 0 && !cross.tagSlugs.has(tag)) {
        issue(
          issues,
          "warn",
          "productData",
          slug,
          `tagSlugs references unknown tag ${tag}`,
        );
      }
    }
  }
  for (const [slug, category] of cross.productCategory) {
    if (
      category &&
      cross.categorySlugs.size > 0 &&
      !cross.categorySlugs.has(category)
    ) {
      issue(
        issues,
        "warn",
        "productData",
        slug,
        `categorySlug ${category} is not in categories pack`,
      );
    }
  }
  for (const ref of cross.brandCategoryRefs) {
    if (
      cross.brandCategoryNames.size > 0 &&
      !cross.brandCategoryNames.has(ref.name)
    ) {
      issue(
        issues,
        "warn",
        "brandsData",
        ref.path,
        `categoryNames references unknown brand category ${ref.name}`,
      );
    }
  }
  for (const [slug, brand] of cross.productBrand) {
    if (brand && cross.brandSlugs.size > 0 && !cross.brandSlugs.has(brand)) {
      issue(
        issues,
        "warn",
        "productData",
        slug,
        `brandSlug ${brand} is not in brandsData pack`,
      );
    }
  }
  cross.promotionProductSlugs.forEach((slugs, index) => {
    for (const slug of slugs) {
      if (cross.productSlugs.size > 0 && !cross.productSlugs.has(slug)) {
        issue(
          issues,
          "warn",
          "promotions",
          `data.json[${index}]`,
          `productSlugs references unknown product ${slug}`,
        );
      }
    }
  });
  const boundSkus = new Set<string>();
  for (const row of cross.shippingTemplateSkus) {
    if (boundSkus.has(row.sku)) {
      issue(
        issues,
        "warn",
        "shipping-templates",
        row.path,
        `duplicate sku ${row.sku} across templates`,
      );
    }
    boundSkus.add(row.sku);
    if (cross.variantSkus.size > 0 && !cross.variantSkus.has(row.sku)) {
      issue(
        issues,
        "warn",
        "shipping-templates",
        row.path,
        `skus references unknown variant ${row.sku}`,
      );
    }
  }
  if (cross.shippingTemplateSkus.length > 0 && cross.variantSkus.size > 0) {
    for (const sku of cross.variantSkus) {
      if (!boundSkus.has(sku)) {
        issue(
          issues,
          "warn",
          "productData",
          sku,
          `variant sku ${sku} is not listed on any shipping template`,
        );
      }
    }
  }
}

/** Read-only scan of websiteData/official/<theme>. Never writes to storage. */
export function dryRunOfficialTheme(
  themeRoot: string,
  options: DryRunOptions,
): OfficialPackDryRunResult {
  const issues: DryRunIssue[] = [];
  const langs = options.contentLangs ?? ["en"];
  const cross = emptyCross();
  const samplePack = options.isSamplePack ?? isSamplePackRoot(themeRoot);
  const runOptions: DryRunOptions = { ...options, isSamplePack: samplePack };
  let packsChecked = 0;
  let records = 0;

  if (!existsSync(themeRoot) || !statSync(themeRoot).isDirectory()) {
    issue(issues, "error", "*", themeRoot, "theme root is not a directory");
    return {
      themeRoot,
      expectedTheme: options.expectedTheme,
      packsChecked: 0,
      records: 0,
      issues,
    };
  }

  for (const name of readdirSync(themeRoot)) {
    const full = join(themeRoot, name);
    if (!statSync(full).isDirectory()) continue;
    if (name.startsWith(".") || name.startsWith("_")) continue;
    if (!isOfficialPackFolderName(name)) {
      issue(
        issues,
        "warn",
        name,
        full,
        "folder is not an official pack id (ignored)",
      );
    }
  }

  const packsToCheck = options.onlyPacks ?? OFFICIAL_PACK_IDS;

  for (const pack of packsToCheck) {
    const packDir = join(themeRoot, pack);
    options.onPack?.(pack);
    if (!existsSync(packDir)) {
      issue(
        issues,
        pack === "menus" ? "warn" : "error",
        pack,
        packDir,
        "missing pack folder",
      );
      continue;
    }
    packsChecked += 1;
    loadSidecar(packDir, pack, options.expectedTheme, issues);

    if (pack === "productData") {
      records += checkProductData(packDir, issues, langs, cross);
    } else if (pack === "brandsData") {
      records += checkFolderRecords(
        packDir,
        pack,
        issues,
        langs,
        cross.brandSlugs,
        cross,
      );
    } else if (pack === "blogPosts") {
      records += checkBlogPosts(packDir, issues, langs);
    } else {
      records += checkJsonArrayPack(
        packDir,
        pack,
        issues,
        langs,
        cross,
        runOptions,
      );
    }
  }

  checkCrossRefs(issues, cross);

  return {
    themeRoot,
    expectedTheme: options.expectedTheme,
    packsChecked,
    records,
    issues,
  };
}

export function defaultOfficialThemeRoots(
  repoRoot: string,
  theme: string,
): string[] {
  return [
    join(repoRoot, "samples", "examples", theme),
    join(repoRoot, "..", "samples", "examples", theme),
    join(repoRoot, "samples", theme),
    join(repoRoot, "websiteData", "official", theme),
    join(repoRoot, "..", "websiteData", "official", theme),
  ];
}

export function resolveOfficialThemeRoot(
  repoRoot: string,
  theme: string,
  explicit?: string,
): string | null {
  if (explicit) return explicit;
  for (const candidate of defaultOfficialThemeRoots(repoRoot, theme)) {
    if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      return candidate;
    }
  }
  return null;
}
