export function sortWishlistValidFirst<T extends { isInvalid?: boolean }>(
  items: T[],
): T[] {
  return [...items].sort(
    (a, b) => Number(Boolean(a.isInvalid)) - Number(Boolean(b.isInvalid)),
  );
}
