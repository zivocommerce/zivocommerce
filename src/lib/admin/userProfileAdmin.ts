export type AdminUserRow = {
  profileOwner: string;
  email?: string | null;
  userName?: string | null;
  isEnabled?: boolean | null;
  createdAt?: string | null;
};

export async function lookupUserProfileByExactEmail(
  email: string,
): Promise<AdminUserRow | null> {
  const trimmed = email.trim();
  if (!trimmed.includes("@")) return null;
  const response = await fetch(
    `/api/admin/users?email=${encodeURIComponent(trimmed)}`,
  );
  if (!response.ok) throw new Error("LOOKUP_USER_FAILED");
  const body = (await response.json()) as { items?: AdminUserRow[] };
  const items = Array.isArray(body.items) ? body.items : [];
  return (
    items.find(
      (item) => item.email?.trim().toLowerCase() === trimmed.toLowerCase(),
    ) ?? null
  );
}
