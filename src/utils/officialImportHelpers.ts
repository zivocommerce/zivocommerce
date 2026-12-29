import { adminImageContentType } from "@/lib/media/adminImages";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { addAdminBrandGroups } from "@/lib/admin/gen3Taxonomy";
import { listAdminProductIndex } from "@/lib/admin/gen3Products";
import {
  isExternalFulfillment,
  normalizeFulfillmentType,
  sanitizeExternalLink,
  type FulfillmentType,
} from "@/config/fulfillment";

export function officialProductFulfillmentType(
  value: unknown,
): FulfillmentType {
  return normalizeFulfillmentType(value);
}

export function officialVariantExternalLink(
  value: unknown,
): string | undefined {
  return sanitizeExternalLink(value) ?? undefined;
}

export function officialExternalVariantsHaveLinks(variants: unknown): boolean {
  if (!Array.isArray(variants) || variants.length === 0) return false;
  return variants.every((variant) => {
    if (!variant || typeof variant !== "object") return false;
    return Boolean(
      sanitizeExternalLink(
        (variant as { externalLink?: unknown }).externalLink,
      ),
    );
  });
}

export function officialProductNeedsExternalLinks(value: unknown): boolean {
  return isExternalFulfillment(value);
}

/** Optional product-level shipping template name in official product JSON. */
export function resolveShippingTemplateId(
  shippingTemplateName: string | undefined,
  templateNameMap: Map<string, string>,
): string | undefined {
  const name = shippingTemplateName?.trim();
  if (!name) return undefined;
  return templateNameMap.get(name);
}

export function buildShippingTemplateNameMap(
  templates: { id?: string | null; name?: string | null }[],
): Map<string, string> {
  const map = new Map<string, string>();
  for (const template of templates) {
    const name = template.name?.trim();
    if (name && template.id) {
      map.set(name, template.id);
    }
  }
  return map;
}

function packImageBasename(name: string): string {
  return decodeURIComponent(name.split(/[\\/]/).pop()?.split("?")[0] || name);
}

/** Pack `logo` filename, else `{slug}-logo.*`, else the first image in the folder. */
export function findBrandLogoFile<T extends { name: string }>(
  images: readonly T[],
  logoName: unknown,
  slug: string,
): { file?: T; missingName?: string } {
  const named =
    typeof logoName === "string"
      ? packImageBasename(logoName.trim()).trim()
      : "";
  if (named) {
    const file = images.find((item) => item.name === named);
    return file ? { file } : { missingName: named };
  }
  const slugLogo = `${slug}-logo`.toLowerCase();
  const matched = images.find(
    (item) => item.name.replace(/\.[^.]+$/, "").toLowerCase() === slugLogo,
  );
  return { file: matched ?? images[0] };
}

/**
 * Brand categories have no slug. Official packs name them by English `name.en`,
 * the same key brand-category import uses to skip duplicates.
 */
export function readBrandCategoryNames(value: unknown): {
  names: string[];
  invalid: boolean;
} {
  if (value == null) return { names: [], invalid: false };
  const list = typeof value === "string" ? [value] : value;
  if (!Array.isArray(list)) return { names: [], invalid: true };
  const names: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item !== "string" || !item.trim()) {
      return { names: [], invalid: true };
    }
    const name = item.trim();
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return { names, invalid: false };
}

export class BrandCategoryLinkError extends Error {
  constructor(
    readonly categoryName: string,
    readonly reason: "notFound" | "invalid",
  ) {
    super(categoryName || reason);
    this.name = "BrandCategoryLinkError";
  }
}

/** Link brand categories after brand import. Names must already exist. */
export async function linkBrandCategories(
  brandSlug: string,
  categoryNames: readonly string[],
  categoryIdByName: Map<string, string>,
  linkedCategoryIds: string[] = [],
): Promise<void> {
  for (const categoryName of categoryNames) {
    const brandCategoryId = categoryIdByName.get(categoryName);
    if (!brandCategoryId) {
      throw new BrandCategoryLinkError(categoryName, "notFound");
    }
    try {
      await addAdminBrandGroups(brandSlug, [brandCategoryId]);
    } catch (error) {
      if (isDuplicateRecordError(error)) continue;
      throw error;
    }
    linkedCategoryIds.push(brandCategoryId);
  }
}

/** Link tags after product import (tagSlugs must already exist in Tag table) */
export async function linkProductTags(
  productSlug: string,
  tagSlugs: string[] | undefined,
  validTagSlugs: Set<string>,
  linkedTagSlugs: string[] = [],
): Promise<void> {
  if (!tagSlugs?.length) return;

  for (const rawSlug of tagSlugs) {
    const tagSlug = rawSlug.trim();
    if (!tagSlug || !validTagSlugs.has(tagSlug)) continue;

    const { error } = await getGen3BrowserClient()
      .from("catalog_product_tags")
      .insert({ product_slug: productSlug, tag_slug: tagSlug });
    if (error && !isDuplicateRecordError(error)) throw error;
    linkedTagSlugs.push(tagSlug);
  }
}

const PRODUCT_IMAGE_EXT = /\.(jpg|jpeg|png|webp|svg)$/i;
const LOCAL_PACK_IMAGE_EXT = /\.(avif|gif|ico|jpe?g|png|svg|webp)$/i;

/** Image file was named in the pack, but the bytes were not confirmed in storage. */
export class OfficialImageCommitError extends Error {
  constructor(readonly imageName: string) {
    super(imageName);
    this.name = "OfficialImageCommitError";
  }
}

/** Referenced pack image is missing, so the record must not be written. */
export class OfficialImagesMissingError extends Error {
  constructor(readonly images: string[]) {
    super(images.join(", "));
    this.name = "OfficialImagesMissingError";
  }
}

/** Prefer a real image MIME type. Folder picks often report an empty or generic type. */
export function officialImageContentType(
  fileName: string,
  browserType?: string,
): string {
  return adminImageContentType(fileName, browserType);
}

/** Empty metadata is allowed. A non-image type means the object must not be saved on a record. */
export function isAcceptableOfficialImageType(
  contentType: string | undefined,
): boolean {
  if (!contentType?.trim()) return true;
  return contentType.split(";")[0].trim().toLowerCase().startsWith("image/");
}

/** Public CDN objects must live under zivo-gallery/. */
export function assertOfficialImageKey(
  path: string | null | undefined,
): string {
  const key = path?.trim() ?? "";
  if (!key.startsWith("zivo-gallery/")) {
    throw new Error("Official image upload did not return a public image key");
  }
  return key;
}

/** Local pack file, not an absolute URL or an already-uploaded storage key. */
export function isPackLocalImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return false;
  if (trimmed.replace(/^\/+/, "").startsWith("zivo-gallery/")) return false;
  return LOCAL_PACK_IMAGE_EXT.test(bareImageFilename(trimmed));
}

/** Main images in img/, variant images in variants/, detail images in detail/; other subdirs ignored */
export function resolveProductImageKind(
  relativePath: string,
): "img" | "detail" | "variants" | null {
  const parts = relativePath.replace(/\\/g, "/").split("/");
  if (parts.length < 3) return null;
  const parent = parts[parts.length - 2]?.toLowerCase();
  if (parent === "img") return "img";
  if (parent === "detail") return "detail";
  if (parent === "variants" || parent === "variant") return "variants";
  return null;
}

function bareImageFilename(name: string): string {
  return decodeURIComponent(name.split("/").pop()?.split("?")[0] || name);
}

/** Variant image filenames in data.json: `images: ["sample-product.jpg"]`. */
export function variantImageFilenamesFromJson(variant: {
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

export function mapFilenamesToStorageKeys(
  filenames: string[],
  filenameToKey: Map<string, string>,
): string[] {
  const keys: string[] = [];
  for (const name of filenames) {
    const bare = bareImageFilename(name);
    const key = filenameToKey.get(bare) || filenameToKey.get(name);
    if (key) keys.push(key);
  }
  return keys;
}

export function isProductImageFile(fileName: string): boolean {
  return PRODUCT_IMAGE_EXT.test(fileName);
}

/** Local image filenames referenced by product detail HTML, per language. */
export function collectDetailContentImageFilenames(
  detailContent: unknown,
): string[] {
  const htmlParts: string[] = [];
  if (typeof detailContent === "string") {
    htmlParts.push(detailContent);
  } else if (
    detailContent &&
    typeof detailContent === "object" &&
    !Array.isArray(detailContent)
  ) {
    for (const value of Object.values(
      detailContent as Record<string, unknown>,
    )) {
      if (typeof value === "string") htmlParts.push(value);
    }
  }

  const names: string[] = [];
  const seen = new Set<string>();
  const re = /<img\b[^>]*?\bsrc=(["'])([^"']+)\1/gi;
  for (const html of htmlParts) {
    re.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = re.exec(html))) {
      const src = match[2];
      if (!isPackLocalImageSrc(src)) continue;
      const bare = bareImageFilename(src).trim();
      if (!bare || seen.has(bare)) continue;
      seen.add(bare);
      names.push(bare);
    }
  }
  return names;
}

/** Required pack filenames that are not in the selected folder. */
export function missingImageNames(
  required: string[],
  available: Iterable<string>,
): string[] {
  const have = new Set(available);
  const missing: string[] = [];
  const seen = new Set<string>();
  for (const name of required) {
    const bare = bareImageFilename(name).trim();
    if (!bare || seen.has(bare)) continue;
    seen.add(bare);
    if (!have.has(bare) && !have.has(name)) missing.push(bare);
  }
  return missing;
}

/** Local filenames from body <img src> (path and query stripped) */
export function collectHtmlImageFilenames(html: string): string[] {
  if (!html) return [];

  const names: string[] = [];
  const seen = new Set<string>();
  const re = /<img\b[^>]*?\bsrc=(["'])([^"']+)\1/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const bare = bareImageFilename(match[2]).trim();
    if (!bare || seen.has(bare)) continue;
    seen.add(bare);
    names.push(bare);
  }
  return names;
}

/** Cover plus body-referenced image filenames (deduped, cover first) */
export function collectBlogPostImageFilenames(
  coverImage: string | undefined,
  content: string | undefined,
): string[] {
  const names: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string | undefined) => {
    const bare = bareImageFilename(raw?.trim() || "").trim();
    if (!bare || seen.has(bare)) return;
    seen.add(bare);
    names.push(bare);
  };
  add(coverImage);
  for (const name of collectHtmlImageFilenames(content || "")) {
    add(name);
  }
  return names;
}

function imageBasename(imageName: string): { base: string; ext: string } {
  const ext = imageName.split(".").pop()?.toLowerCase() || "jpg";
  const base = imageName.replace(/\.[^.]+$/, "");
  return { base, ext };
}

/** First 8 hex chars of SHA-256 so same pack filename + new bytes get a new CDN path. */
export async function shortFileContentHash(
  data: Blob | ArrayBuffer,
): Promise<string> {
  const buffer = data instanceof Blob ? await data.arrayBuffer() : data;
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  return Array.from(new Uint8Array(digest).subarray(0, 4))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function appendContentHash(fileName: string, hash: string): string {
  const { base, ext } = imageBasename(fileName);
  return `${base}-${hash}.${ext}`;
}

/** Official-pack blog image names: {slug}-{lang}-{basename}.ext */
export function buildOfficialBlogImageFileName(
  slug: string,
  language: string,
  imageName: string,
): string {
  const { base, ext } = imageBasename(imageName);
  return `${slug}-${language}-${base}.${ext}`;
}

/**
 * Include the pack filename so two themes do not share `{slug}.jpg`.
 * Callers should also append a content hash — CloudFront ignores `?v=`.
 */
export function buildOfficialBlogCategoryImageFileName(
  slug: string,
  imageName: string,
): string {
  const { base, ext } = imageBasename(imageName);
  return `${slug}-${base}.${ext}`;
}

export function isBlogPostImageForSlug(
  relativePath: string,
  slug: string,
): boolean {
  const path = relativePath.replace(/\\/g, "/");
  return path.includes(`/${slug}/img/`);
}

/** Replace local filename src values in detail HTML with uploaded storage keys */
export function rewriteHtmlImageSrcs(
  html: string,
  filenameToKey: Map<string, string>,
): string {
  if (!html || filenameToKey.size === 0) return html;

  return html.replace(
    /(<img\b[^>]*?\bsrc=(["']))([^"']+)(\2)/gi,
    (match, prefix: string, quote: string, src: string) => {
      const bare = bareImageFilename(src);
      const key = filenameToKey.get(bare) || filenameToKey.get(src);
      if (!key) return match;
      return `${prefix}${key}${quote}`;
    },
  );
}

/**
 * Rewrite detail image src values in product detailContent (per-language string or full HTML).
 * filenameToKey keys are local filenames (e.g. zivo-device-detail-1.jpg).
 */
export function rewriteProductDetailContentImages(
  detailContent: unknown,
  filenameToKey: Map<string, string>,
): unknown {
  if (!detailContent || filenameToKey.size === 0) return detailContent;

  if (typeof detailContent === "string") {
    return rewriteHtmlImageSrcs(detailContent, filenameToKey);
  }

  if (typeof detailContent === "object" && !Array.isArray(detailContent)) {
    const out: Record<string, string> = {};
    for (const [lang, html] of Object.entries(
      detailContent as Record<string, unknown>,
    )) {
      out[lang] =
        typeof html === "string"
          ? rewriteHtmlImageSrcs(html, filenameToKey)
          : String(html ?? "");
    }
    return out;
  }

  return detailContent;
}

export async function listAllProductSlugs(): Promise<Set<string>> {
  const items = await listAdminProductIndex();
  return new Set(items.map((item) => item.slug).filter(Boolean));
}

function collectErrorText(error: unknown): string {
  const parts: string[] = [];
  if (error instanceof Error) parts.push(error.message, error.name);
  if (typeof error === "string") parts.push(error);
  try {
    parts.push(JSON.stringify(error));
  } catch {
    parts.push(String(error));
  }
  return parts.join(" ");
}

/** Treat identifier conflicts as skip, not import failure. */
export function isDuplicateRecordError(error: unknown): boolean {
  return /already exists|conditional(?:check| request)|duplicate|conflict/i.test(
    collectErrorText(error),
  );
}
