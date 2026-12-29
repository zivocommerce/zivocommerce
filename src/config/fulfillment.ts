export const FULFILLMENT_PHYSICAL = "PHYSICAL";
export const FULFILLMENT_DIGITAL = "DIGITAL";
export const FULFILLMENT_EXTERNAL = "EXTERNAL";

export type FulfillmentType =
  | typeof FULFILLMENT_PHYSICAL
  | typeof FULFILLMENT_DIGITAL
  | typeof FULFILLMENT_EXTERNAL;

function asFulfillmentToken(value: unknown): string {
  return String(value || "")
    .trim()
    .toUpperCase();
}

export function isDigitalFulfillment(value: unknown): boolean {
  return asFulfillmentToken(value) === FULFILLMENT_DIGITAL;
}

export function isExternalFulfillment(value: unknown): boolean {
  return asFulfillmentToken(value) === FULFILLMENT_EXTERNAL;
}

export function normalizeFulfillmentType(value: unknown): FulfillmentType {
  const token = asFulfillmentToken(value);
  if (token === FULFILLMENT_DIGITAL) return FULFILLMENT_DIGITAL;
  if (token === FULFILLMENT_EXTERNAL) return FULFILLMENT_EXTERNAL;
  return FULFILLMENT_PHYSICAL;
}

export function areAllDigitalFulfillment(values: unknown[]): boolean {
  return values.length > 0 && values.every(isDigitalFulfillment);
}

const EXTERNAL_LINK_SCHEME_RE = /^(?:https?:\/\/)+/i;

/** Visible input rest: drop one or more leading http(s):// prefixes. */
export function stripExternalLinkSchemes(value: unknown): string {
  return String(value || "")
    .trim()
    .replace(EXTERNAL_LINK_SCHEME_RE, "");
}

/** Only http(s) affiliate / partner URLs. Accepts a host/path and prepends https. */
export function sanitizeExternalLink(value: unknown): string | null {
  const raw = String(value || "").trim();
  if (!raw) return null;
  const firstScheme = raw.match(/^(https?):\/\//i)?.[1]?.toLowerCase();
  const rest = stripExternalLinkSchemes(raw);
  if (!rest || rest.startsWith("/") || rest.startsWith("\\")) return null;
  if (/^(javascript|data|vbscript|file|about|blob):/i.test(rest)) return null;
  const composed = `${firstScheme === "http" ? "http" : "https"}://${rest}`;
  try {
    const url = new URL(composed);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function externalLinkInputIssue(
  value: unknown,
): "empty" | "invalid" | null {
  if (!stripExternalLinkSchemes(value)) return "empty";
  if (!sanitizeExternalLink(value)) return "invalid";
  return null;
}
