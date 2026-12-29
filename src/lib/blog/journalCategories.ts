/** Store-policy and about posts. Hidden from the journal home and homepage. */
export const OFFICIAL_BLOG_CATEGORY_SLUG = "official";

/** Short journal notes. */
export const NOTES_BLOG_CATEGORY_SLUG = "notes";

export const FOOTER_OFFICIAL_SLUGS = [
  "about-us",
  "contact-us",
  "orders-shipping",
  "return-policy",
] as const;

export type FooterPostLink = {
  slug: string;
  title: string;
};
