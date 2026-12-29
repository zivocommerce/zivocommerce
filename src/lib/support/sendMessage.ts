import { replyGen3SupportTicket } from "./gen3Support";
import { uploadSupportAttachments } from "./attachments";

export async function sendTicketMessage({
  asAdmin = false,
  ticketId,
  body,
  files,
  imageOnlyFallback,
}: {
  asAdmin?: boolean;
  ticketId: string;
  body: string;
  files: File[];
  imageOnlyFallback: string;
}) {
  const trimmed = body.trim();
  if (!trimmed && files.length === 0) throw new Error("empty_message");
  const attachmentKeys = await uploadSupportAttachments(files, ticketId);
  await replyGen3SupportTicket(
    ticketId,
    trimmed || imageOnlyFallback,
    attachmentKeys,
    asAdmin,
  );
}
