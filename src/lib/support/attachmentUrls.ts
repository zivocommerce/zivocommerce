import { requestSupportAttachment } from "./requestSupportAttachment";

export function normalizeAttachmentKeys(keys: unknown): string[] {
  if (!keys) return [];
  if (Array.isArray(keys)) {
    return keys.filter(
      (key): key is string => typeof key === "string" && !!key,
    );
  }
  if (typeof keys === "string") {
    try {
      const parsed = JSON.parse(keys);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (key): key is string => typeof key === "string" && !!key,
        );
      }
    } catch {
      return keys.trim() ? [keys.trim()] : [];
    }
  }
  return [];
}

export async function getSupportAttachmentPresignedUrl(
  messageId: string,
  key: string,
): Promise<string> {
  const { url } = await requestSupportAttachment({
    action: "read",
    messageId,
    key,
  });
  return url;
}
