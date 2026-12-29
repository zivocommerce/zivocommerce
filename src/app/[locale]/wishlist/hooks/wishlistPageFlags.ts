export function wishlistPageFlags(
  loading: boolean,
  itemCount: number,
  hasMore: boolean,
) {
  return {
    showEmpty: !loading && itemCount === 0 && !hasMore,
    showCount: !loading && itemCount > 0,
    showMore: !loading && itemCount > 0 && hasMore,
  };
}
