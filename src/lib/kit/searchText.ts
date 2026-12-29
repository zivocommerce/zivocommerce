/** Treat common separators as whitespace so H.UPMANN ≈ H. Upmann */
const SEARCH_PUNCTUATION_RE = /[.,·・‧\-_/\\'"’‘“”()[\]{}|:;!?~`@#$%^&*=+<>]+/g;

/** Normalize query/haystack for tolerant matching. */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(SEARCH_PUNCTUATION_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Token AND: every normalized token must appear in the haystack. */
export function matchesSearchQuery(haystack: string, query: string): boolean {
  const tokens = normalizeSearchText(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return false;
  const normalizedHaystack = normalizeSearchText(haystack);
  return tokens.every((token) => normalizedHaystack.includes(token));
}
