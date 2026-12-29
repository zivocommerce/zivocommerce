import { deleteAdminImages } from "@/lib/media/adminImageClient";
import { gen3StorefrontBanners } from "@/lib/admin/gen3StorefrontBanners";
import { MODEL_LIST_PAGE_SIZE, listAllModelPages } from "@/lib/data/listAll";
import { toStorageImageKey } from "@/lib/blog/storageCleanup";

/**
 * Delete a banner image from Storage only when no other Banner row still
 * references the same key (best-effort; storage failures are logged).
 */
export async function deleteBannerImageIfOrphan(
  imageKey: string | null | undefined,
  options?: { excludeBannerId?: string },
): Promise<void> {
  const key = toStorageImageKey(imageKey);
  if (!key) return;

  try {
    const data = await listAllModelPages((nextToken) =>
      gen3StorefrontBanners.list({
        filter: { imageKey: { eq: key } },
        limit: MODEL_LIST_PAGE_SIZE,
        nextToken,
      }),
    );
    const stillUsed = (data ?? []).some(
      (row) => row && row.id && row.id !== options?.excludeBannerId,
    );
    if (stillUsed) return;
  } catch (error) {
    console.error("Failed to check banner image refs:", error);
    return;
  }

  await deleteAdminImages([key]);
}
