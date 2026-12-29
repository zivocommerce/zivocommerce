import { mediaFileName } from "@/lib/media/mediaName";

/** Build a product image key using the same naming convention as the upload API. */
export function buildProductImageStoragePath(fileName: string): string {
  const extension = fileName.split(".").pop()?.toLowerCase();
  if (
    !extension ||
    !["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(extension)
  ) {
    throw new Error("Unsupported product image extension");
  }
  return `zivo-gallery/shelfitems/${mediaFileName(fileName, extension === "jpeg" ? "jpg" : extension)}`;
}
