export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number.parseInt(raw ?? "1", 10);
  if (!Number.isFinite(page) || page < 1) return 1;
  return page;
}

export function paginateItems<T>(
  items: T[],
  page: number,
  perPage: number,
): {
  items: T[];
  currentPage: number;
  totalItems: number;
  itemsPerPage: number;
} {
  const totalItems = items.length;
  const itemsPerPage = Math.max(1, perPage);
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * itemsPerPage;

  return {
    items: items.slice(start, start + itemsPerPage),
    currentPage,
    totalItems,
    itemsPerPage,
  };
}
