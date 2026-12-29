function uniqueUrls(
  urls: readonly (string | null | undefined)[] | null | undefined,
): string[] {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const url of urls ?? []) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    unique.push(url);
  }
  return unique;
}

/**
 * Multi-variant products follow the selected variant photos.
 * Single-SKU products use the product gallery; the variant photo is only
 * the cover fallback when that gallery is empty.
 */
export function galleryForSelection(
  variantUrls: readonly (string | null | undefined)[] | null | undefined,
  productUrls: readonly (string | null | undefined)[] | null | undefined,
  followVariant = false,
): string[] {
  const variantGallery = uniqueUrls(variantUrls);
  const productGallery = uniqueUrls(productUrls);
  if (followVariant && variantGallery.length > 0) return variantGallery;
  if (productGallery.length > 0) return productGallery;
  return variantGallery;
}
