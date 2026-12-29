import { matchesImage } from "@/lib/media/adminImageFormats.server";
import { mediaFileName } from "@/lib/media/mediaName";
import { mediaStorage } from "@/lib/media/storage.server";
import {
  getGen3AuthenticatedServerClient,
  readGen3RequestAdmin,
} from "@/lib/admin/gen3AdminAccess.server";
import { LIBRARY_ASSET_PREFIX } from "@/lib/blog/storageCleanup";
import {
  isLibraryContentType,
  isManagedLibraryKey,
  LIBRARY_MEDIA_EXTENSIONS,
  MAX_LIBRARY_FILE_BYTES,
  type LibraryContentType,
} from "@/lib/media/mediaLibraryTypes";

export const runtime = "nodejs";

function stagingKey(key: string): string {
  return `zivo-gallery/vault-hold/${key.slice(LIBRARY_ASSET_PREFIX.length)}`;
}

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

async function withMediaStorage(
  request: Request,
  action: (context: {
    client: ReturnType<typeof getGen3AuthenticatedServerClient>;
    storage: NonNullable<ReturnType<typeof mediaStorage>>;
    body: Record<string, unknown>;
  }) => Promise<Response>,
) {
  try {
    const { access, token } = await readGen3RequestAdmin(request);
    if (access !== "admin" || !token)
      return failure("Administrator required", access === "denied" ? 403 : 401);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body))
      return failure("Invalid media request", 400);

    const client = getGen3AuthenticatedServerClient(token);
    const storage = mediaStorage();
    if (!storage) return failure("Media storage is not configured", 503);
    try {
      return await action({ client, storage, body });
    } finally {
      storage.close();
    }
  } catch (error) {
    console.error(
      "Media library request failed",
      error instanceof Error ? error.name : "backend error",
    );
    return failure("Media library operation failed", 502);
  }
}

function matchesMedia(bytes: Buffer, type: LibraryContentType): boolean {
  switch (type) {
    case "image/jpeg":
    case "image/gif":
    case "image/webp":
    case "image/png":
      return matchesImage(bytes, type);
    case "video/mp4":
      return bytes.toString("latin1", 4, 8) === "ftyp";
    case "video/webm":
      return bytes.subarray(0, 4).equals(Buffer.from("1a45dfa3", "hex"));
  }
}

function dimension(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= 100_000
    ? value
    : null;
}

export async function POST(request: Request) {
  return withMediaStorage(request, async ({ client, storage, body }) => {
    if (body.action === "prepare") {
      const { contentType, size } = body;
      if (
        !isLibraryContentType(contentType) ||
        typeof size !== "number" ||
        !Number.isInteger(size) ||
        size <= 0 ||
        size > MAX_LIBRARY_FILE_BYTES
      ) {
        return failure("Unsupported media type or size", 400);
      }
      const key = `${LIBRARY_ASSET_PREFIX}${mediaFileName(contentType.startsWith("image/") ? body.fileName : undefined, LIBRARY_MEDIA_EXTENSIONS[contentType])}`;
      const url = await storage.uploadUrl(stagingKey(key), contentType, size);
      return Response.json({ key, url });
    }

    const { key, fileName } = body;
    if (
      body.action !== "commit" ||
      !isManagedLibraryKey(key) ||
      typeof fileName !== "string" ||
      !fileName.trim() ||
      fileName.length > 255
    ) {
      return failure("Invalid media metadata", 400);
    }
    const { data: known, error: readError } = await client
      .from("media_assets")
      .select("storage_key")
      .eq("storage_key", key)
      .maybeSingle();
    if (readError) throw readError;
    if (known) return Response.json({ key });

    const pendingKey = stagingKey(key);
    const media = await storage.inspect(pendingKey);
    const { contentType, size, bytes } = media;
    if (
      !isLibraryContentType(contentType) ||
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > MAX_LIBRARY_FILE_BYTES ||
      !key.endsWith("." + LIBRARY_MEDIA_EXTENSIONS[contentType]) ||
      !matchesMedia(bytes, contentType)
    ) {
      await storage.discardStage(pendingKey);
      return failure("Invalid media format", 400);
    }
    await storage.publish(pendingKey, key, media);
    const kind = contentType.startsWith("video/") ? "video" : "image";
    const { error } = await client.from("media_assets").upsert(
      {
        storage_key: key,
        file_name: fileName.trim(),
        content_type: contentType,
        kind,
        byte_size: size,
        width: kind === "image" ? dimension(body.width) : null,
        height: kind === "image" ? dimension(body.height) : null,
      },
      { onConflict: "storage_key", ignoreDuplicates: true },
    );
    if (error) throw error;
    await storage.discardStage(pendingKey).catch(() => {
      console.warn("Could not remove staged media after registration");
    });
    return Response.json({ key }, { status: 201 });
  });
}

export async function DELETE(request: Request) {
  return withMediaStorage(request, async ({ client, storage, body }) => {
    const { key } = body;
    if (!isManagedLibraryKey(key)) return failure("Invalid media key", 400);
    const { data, error } = await client.rpc("begin_media_library_delete", {
      asset_key: key,
    });
    if (error) throw error;
    if (data !== true)
      return failure("Media is referenced or unavailable", 409);

    // Keep the row for a retry if either the storage delete or metadata delete fails.
    await storage.remove([key]);
    const { error: deleteError } = await client
      .from("media_assets")
      .delete()
      .eq("storage_key", key)
      .eq("is_deleting", true);
    if (deleteError) throw deleteError;
    return Response.json({ deleted: true });
  });
}
