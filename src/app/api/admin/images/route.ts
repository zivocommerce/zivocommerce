import { staticSvg } from "@/lib/media/staticSvg.server";
import { mediaFileName } from "@/lib/media/mediaName";
import { boundedBody } from "@/lib/media/boundedBody.server";
import { mediaStorage } from "@/lib/media/storage.server";
import { readGen3RequestAdmin } from "@/lib/admin/gen3AdminAccess.server";
import {
  ADMIN_IMAGE_MAX_BYTES,
  isAdminImagePrefix,
  isManagedAdminImageKey,
} from "@/lib/media/adminImages";

import { imageTypes, matchesImage } from "@/lib/media/adminImageFormats.server";
export const runtime = "nodejs";

async function authorize(request: Request): Promise<Response | null> {
  try {
    const { access } = await readGen3RequestAdmin(request);
    if (access === "admin") return null;
    return Response.json(
      { message: "Administrator required" },
      {
        status: access === "signed-out" ? 401 : 403,
      },
    );
  } catch {
    return Response.json(
      { message: "Authorization unavailable" },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  const prefix = new URL(request.url).searchParams.get("prefix");
  const type = (request.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!isAdminImagePrefix(prefix) || !Object.hasOwn(imageTypes, type)) {
    return Response.json(
      { message: "Select a JPEG, PNG, WebP, GIF, or SVG image" },
      { status: 400 },
    );
  }
  const contentType = type as keyof typeof imageTypes;
  if (
    imageTypes[contentType] === "ico" &&
    prefix !== "zivo-gallery/storefrontsite"
  ) {
    return Response.json(
      { message: "ICO files are allowed for site assets only" },
      { status: 400 },
    );
  }
  const target = mediaStorage();
  if (!target)
    return Response.json(
      { message: "Media storage is not configured" },
      { status: 503 },
    );

  try {
    let bytes = await boundedBody(request, ADMIN_IMAGE_MAX_BYTES);
    if (!bytes)
      return Response.json(
        { message: "Image is larger than 4 MiB" },
        { status: 413 },
      );
    if (contentType === "image/svg+xml") {
      if (
        ![
          "zivo-gallery/storefrontsite",
          "zivo-gallery/makers",
          "zivo-gallery/pennants",
        ].includes(prefix)
      )
        return Response.json(
          {
            message:
              "SVG is only supported for site, brand and placement artwork",
          },
          { status: 400 },
        );
      bytes = staticSvg(bytes);
    }
    if (
      !bytes ||
      (contentType !== "image/svg+xml" && !matchesImage(bytes, contentType))
    ) {
      return Response.json(
        { message: "Invalid image format" },
        { status: 400 },
      );
    }
    const key = `${prefix}/${mediaFileName(new URL(request.url).searchParams.get("name"), imageTypes[contentType])}`;
    await target.putImage(key, bytes, contentType);
    return Response.json({ key }, { status: 201 });
  } catch {
    return Response.json({ message: "Image upload failed" }, { status: 502 });
  } finally {
    target.close();
  }
}

export async function DELETE(request: Request) {
  const denied = await authorize(request);
  if (denied) return denied;
  let body: unknown;
  try {
    const bytes = await boundedBody(request, 32_768);
    body = bytes ? JSON.parse(bytes.toString("utf8")) : null;
  } catch {
    body = null;
  }
  if (
    !Array.isArray(body) ||
    body.length === 0 ||
    body.length > 100 ||
    !body.every((key) => typeof key === "string" && isManagedAdminImageKey(key))
  ) {
    return Response.json({ message: "Invalid media keys" }, { status: 400 });
  }
  const target = mediaStorage();
  if (!target)
    return Response.json(
      { message: "Media storage is not configured" },
      { status: 503 },
    );

  try {
    await target.remove(body as string[]);
    return new Response(null, { status: 204 });
  } catch {
    return Response.json({ message: "Media cleanup failed" }, { status: 502 });
  } finally {
    target.close();
  }
}
