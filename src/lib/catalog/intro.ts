/** Split catalog/blog intro copy stored with blank lines between paragraphs. */
export function splitCatalogParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** First paragraph of the intro — for compact cards that must not dump a full intro. */
export function firstCatalogParagraph(text: string): string {
  return splitCatalogParagraphs(text)[0] ?? "";
}
