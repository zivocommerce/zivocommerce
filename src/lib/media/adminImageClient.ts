import { mediaStem } from "./mediaName";
import {
  ADMIN_IMAGE_MAX_BYTES,
  adminImageContentType,
  isManagedAdminImageKey,
  type AdminImagePrefix,
} from "./adminImages";

export async function uploadAdminImage(
  file: File,
  prefix: AdminImagePrefix,
): Promise<string> {
  if (file.size > ADMIN_IMAGE_MAX_BYTES)
    throw new Error("Image is larger than 4 MiB");
  const contentType = adminImageContentType(file.name, file.type);
  const response = await fetch(
    `/api/admin/images?prefix=${encodeURIComponent(prefix)}&name=${encodeURIComponent(mediaStem(file.name))}`,
    {
      method: "POST",
      body: file,
      headers: {
        "content-type": contentType,
      },
    },
  );
  const body = await response.json().catch(() => null);
  if (
    !response.ok ||
    typeof body?.key !== "string" ||
    !isManagedAdminImageKey(body.key)
  ) {
    console.error("POST /api/admin/images failed", {
      status: response.status,
      contentType: response.headers.get("content-type"),
    });
    throw new Error(
      typeof body?.message === "string" ? body.message : "Image upload failed",
    );
  }
  return body.key;
}

export async function deleteAdminImages(keys: string[]) {
  const managed = [...new Set(keys.filter(isManagedAdminImageKey))];
  if (!managed.length) return;
  try {
    for (let offset = 0; offset < managed.length; offset += 100) {
      const response = await fetch("/api/admin/images", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(managed.slice(offset, offset + 100)),
      });
      if (!response.ok)
        console.error("Could not remove some admin images", response.status);
    }
  } catch (error) {
    console.error("Could not remove admin images", error);
  }
}
