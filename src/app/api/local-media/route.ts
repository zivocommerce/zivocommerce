import { boundedBody } from "@/lib/media/boundedBody.server";
import {
  inspectLocal,
  verifyLocalGrant,
  writePrivate,
} from "@/lib/media/localGrants.server";
import { matchesImage, imageTypes } from "@/lib/media/adminImageFormats.server";

export async function PUT(request: Request) {
  const grant = await verifyLocalGrant(request);
  if (!grant?.size) return new Response(null, { status: 403 });
  const bytes = await boundedBody(request, grant.size);
  if (bytes?.length !== grant.size) return new Response(null, { status: 400 });
  if (
    grant.key.startsWith("helpdesk-sealed/") &&
    !matchesImage(bytes, grant.type as keyof typeof imageTypes)
  )
    return new Response(null, { status: 415 });
  try {
    await writePrivate(grant.key, bytes);
    return new Response(null, { status: 204 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST")
      return new Response(null, { status: 412 });
    throw error;
  }
}

export async function GET(request: Request) {
  const grant = await verifyLocalGrant(request);
  if (!grant) return new Response(null, { status: 403 });
  const media = await inspectLocal(grant.key).catch(() => null);
  if (
    !media ||
    media.contentType !== grant.type ||
    !matchesImage(media.bytes, grant.type as keyof typeof imageTypes)
  )
    return new Response(null, { status: 404 });
  return new Response(new Uint8Array(media.bytes), {
    headers: {
      "Content-Type": grant.type,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
