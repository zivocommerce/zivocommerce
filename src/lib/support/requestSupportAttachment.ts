export async function requestSupportAttachment(
  body: object,
): Promise<{ url: string; key: string }> {
  const response = await fetch("/api/support/attachments", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Attachment unavailable");
  const result = await response.json();
  if (typeof result.url !== "string" || typeof result.key !== "string")
    throw new Error("Invalid attachment response");
  return result;
}
