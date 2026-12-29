import { mediaStorage } from "@/lib/media/storage.server";
import { matchesImage } from "@/lib/media/adminImageFormats.server";
import { supportKey as keyPattern } from "@/lib/media/localGrants.server";
import {
  getGen3AuthenticatedServerClient,
  readGen3SessionToken,
} from "@/lib/admin/gen3AdminAccess.server";

export const runtime = "nodejs";

const types = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
} as const;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function failure(status: number) {
  return Response.json({ message: "Attachment unavailable" }, { status });
}

export async function POST(request: Request) {
  const token = await readGen3SessionToken(request).catch(() => null);
  if (!token) return failure(401);
  const body = await request.json().catch(() => null);
  if (!body || !["upload", "read"].includes(body.action)) return failure(400);
  const storage = mediaStorage();
  if (!storage) return failure(503);
  try {
    const client = getGen3AuthenticatedServerClient(token);
    if (body.action === "upload") {
      const { ticketId, contentType, size } = body;
      if (
        typeof ticketId !== "string" ||
        !uuid.test(ticketId) ||
        typeof contentType !== "string" ||
        !Object.hasOwn(types, contentType) ||
        !Number.isSafeInteger(size) ||
        size <= 0 ||
        size > 5 * 1024 * 1024
      )
        return failure(400);
      const {
        data: key,
        error,
        status,
      } = await client.rpc("prepare_gen3_support_attachment", {
        target_ticket: ticketId,
        extension: types[contentType as keyof typeof types],
      });
      if (error || typeof key !== "string" || !keyPattern.test(key))
        return failure(status === 401 ? 401 : 403);
      const url = await storage.uploadUrl(key, contentType, size);
      return Response.json({ key, url });
    }

    const { key, messageId } = body;
    if (
      typeof key !== "string" ||
      !keyPattern.test(key) ||
      typeof messageId !== "string" ||
      !uuid.test(messageId)
    )
      return failure(400);
    const { data, error, status } = await client
      .from("support_ticket_messages")
      .select("id")
      .eq("id", messageId)
      .contains("attachment_keys", [key])
      .maybeSingle();
    if (error || !data) return failure(status === 401 ? 401 : 404);
    const contentType = Object.entries(types).find(([, ext]) =>
      key.endsWith("." + ext),
    )?.[0];
    if (!contentType) return failure(400);
    const media = await storage.inspect(key);
    if (
      media.contentType !== contentType ||
      !Number.isSafeInteger(media.size) ||
      media.size <= 0 ||
      media.size > 5 * 1024 * 1024 ||
      !matchesImage(media.bytes, contentType as keyof typeof types)
    )
      return failure(415);
    const url = await storage.readUrl(key, contentType);
    return Response.json(
      { key, url },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (error) {
    console.error(
      "Support attachment request failed",
      error instanceof Error ? error.name : "backend error",
    );
    return failure(502);
  } finally {
    storage.close();
  }
}
