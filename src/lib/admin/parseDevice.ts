export type DeviceCategory = "mobile" | "desktop" | "unknown";

/** Classify a stored device label or raw UA into mobile / desktop. */
export function classifyDeviceCategory(
  deviceOrUserAgent?: string | null,
): DeviceCategory {
  const raw = deviceOrUserAgent?.trim();
  if (!raw) return "unknown";

  // Stored form is "iPhone · Safari"; also accept raw UA.
  const devicePart = raw.includes("·") ? raw.split("·")[0]!.trim() : raw;

  if (
    /iPhone|iPod|iPad|Android phone|Android tablet|^Mobile$/i.test(
      devicePart,
    ) ||
    (/Android/i.test(devicePart) && /Mobile/i.test(raw)) ||
    (/Mobile/i.test(raw) && !/Windows/i.test(raw))
  ) {
    return "mobile";
  }

  if (/Desktop|Windows|macOS|Linux|Mac OS X/i.test(devicePart)) {
    return "desktop";
  }

  if (/iPhone|iPod|iPad|Android|Mobile/i.test(raw)) return "mobile";
  if (/Windows|Mac OS X|Linux|CrOS/i.test(raw)) return "desktop";

  return "unknown";
}

/** Parse a short device label from User-Agent (keep in sync with backend parseDevice). */
export function parseDeviceLabel(userAgent?: string | null): string | null {
  if (!userAgent?.trim()) return null;

  const ua = userAgent.trim();

  let device = "Desktop";
  if (/iPhone|iPod/i.test(ua)) device = "iPhone";
  else if (/iPad/i.test(ua)) device = "iPad";
  else if (/Android/i.test(ua)) {
    device = /Mobile/i.test(ua) ? "Android phone" : "Android tablet";
  } else if (/Mobile/i.test(ua)) device = "Mobile";
  else if (/Windows/i.test(ua)) device = "Windows";
  else if (/Mac OS X/i.test(ua)) device = "macOS";
  else if (/Linux/i.test(ua)) device = "Linux";

  let browser = "Unknown browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Edg/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/MSIE|Trident/i.test(ua)) browser = "IE";

  return `${device} · ${browser}`;
}

export function formatSessionDeviceLabel(session: {
  device?: string | null;
  userAgent?: string | null;
}): string {
  return session.device?.trim() || parseDeviceLabel(session.userAgent) || "-";
}
