import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { isManagedLibraryKey, type MediaAsset } from "./mediaLibraryTypes";

const fields =
  "storageKey:storage_key,fileName:file_name,contentType:content_type,kind,byteSize:byte_size,width,height,alt,title,description,posterUrl:poster_url,isDeleting:is_deleting,createdAt:created_at";

export async function listGen3MediaAssets(
  includeDeleting = false,
): Promise<MediaAsset[]> {
  const client = getGen3BrowserClient();
  const assets: MediaAsset[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const query = client
      .from("media_assets")
      .select(fields)
      .order("created_at", { ascending: false })
      .order("storage_key")
      .range(offset, offset + size - 1);
    if (!includeDeleting) query.eq("is_deleting", false);
    const { data, error } = await query.overrideTypes<
      MediaAsset[],
      { merge: false }
    >();
    if (error) throw error;
    assets.push(...data);
    if (data.length < size) return assets;
  }
}

export async function updateGen3MediaAsset(
  key: string,
  {
    fileName,
    alt,
    title,
    description,
    posterUrl,
  }: Pick<
    MediaAsset,
    "fileName" | "alt" | "title" | "description" | "posterUrl"
  >,
) {
  const { error } = await getGen3BrowserClient()
    .from("media_assets")
    .update({
      file_name: fileName,
      alt,
      title,
      description,
      poster_url: posterUrl,
    })
    .eq("storage_key", key)
    .eq("is_deleting", false)
    .select("storage_key")
    .single();
  if (error) throw error;
}

async function mediaRequest(method: "POST" | "DELETE", body: object) {
  const response = await fetch("/api/admin/media-library", {
    method,
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message ?? "Media request failed");
  return data;
}

export async function uploadGen3LibraryObject(
  file: File,
  dimensions: { width?: number; height?: number },
) {
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.NEXT_PUBLIC_MEDIA_BASE_URL
  )
    throw new Error("Public media URL is not configured");
  const grant = await mediaRequest("POST", {
    action: "prepare",
    fileName: file.name,
    contentType: file.type,
    size: file.size,
  });
  if (!isManagedLibraryKey(grant.key) || typeof grant.url !== "string") {
    throw new Error("Invalid media upload grant");
  }

  const upload = await fetch(grant.url, {
    method: "PUT",
    headers: { "content-type": file.type, "if-none-match": "*" },
    body: file,
  });
  if (!upload.ok) throw new Error("Media upload failed");
  await mediaRequest("POST", {
    action: "commit",
    key: grant.key,
    fileName: file.name,
    ...dimensions,
  });
  return grant.key;
}

export async function deleteGen3MediaAsset(key: string) {
  await mediaRequest("DELETE", { key });
}
