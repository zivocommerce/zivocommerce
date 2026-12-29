import { requestSupportAttachment } from "./requestSupportAttachment";

export const SUPPORT_ATTACHMENT_MAX_COUNT = 3;
export const SUPPORT_ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024;
export const SUPPORT_ATTACHMENT_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif";

export type SupportAttachmentError = "invalidType" | "tooLarge" | "tooMany";

export function validateSupportAttachment(
  file: File,
  currentCount: number,
): SupportAttachmentError | null {
  if (currentCount >= SUPPORT_ATTACHMENT_MAX_COUNT) return "tooMany";
  if (!SUPPORT_ATTACHMENT_ACCEPT.split(",").includes(file.type))
    return "invalidType";
  if (file.size > SUPPORT_ATTACHMENT_MAX_BYTES) return "tooLarge";
  return null;
}

export async function uploadSupportAttachments(
  files: File[],
  ticketId: string,
): Promise<string[]> {
  if (files.length > SUPPORT_ATTACHMENT_MAX_COUNT) throw new Error("tooMany");
  return Promise.all(
    files.map(async (file) => {
      const invalid = validateSupportAttachment(file, 0);
      if (invalid) throw new Error(invalid);
      const { url, key } = await requestSupportAttachment({
        action: "upload",
        ticketId,
        contentType: file.type,
        size: file.size,
      });
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": file.type, "If-None-Match": "*" },
        body: file,
      });
      if (!response.ok) throw new Error("attachment_upload_failed");
      return key;
    }),
  );
}
