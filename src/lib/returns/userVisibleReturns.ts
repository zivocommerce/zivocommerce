/** Return statuses hidden on the storefront (still visible in admin) */
export const USER_HIDDEN_RETURN_STATUSES = ["CANCELLED"] as const;

export function isUserVisibleReturnRequest(status: string): boolean {
  return !USER_HIDDEN_RETURN_STATUSES.includes(
    status as (typeof USER_HIDDEN_RETURN_STATUSES)[number],
  );
}

export function filterUserVisibleReturnRequests<
  T extends { status: string | null | undefined },
>(requests: T[]): T[] {
  return requests.filter(
    (request) => request?.status && isUserVisibleReturnRequest(request.status),
  );
}
