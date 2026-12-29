export const generateSlug = (text: string): string => {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();

  if (cleaned.length < 3) {
    return `post-${Date.now()}`;
  }
  return cleaned;
};

type BlogPostSlugRef = {
  slug: string;
  language: string;
};

export const ensureUniqueSlug = (
  baseSlug: string,
  language: string,
  existingPosts: BlogPostSlugRef[],
  exclude?: BlogPostSlugRef,
): string => {
  let finalSlug = baseSlug;
  const isTaken = (slug: string) =>
    existingPosts.some(
      (p) =>
        p.slug === slug &&
        p.language === language &&
        !(
          exclude &&
          p.slug === exclude.slug &&
          p.language === exclude.language
        ),
    );

  let counter = 1;
  while (isTaken(finalSlug)) {
    finalSlug = `${baseSlug}-${counter}`;
    counter++;
  }

  return finalSlug;
};
