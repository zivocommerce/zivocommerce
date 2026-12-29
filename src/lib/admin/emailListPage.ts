export type EmailListPage<T> = {
  items: T[];
  nextCursor: string | null;
};

export type EmailUnreadCount = {
  count: number;
  truncated: boolean;
};
