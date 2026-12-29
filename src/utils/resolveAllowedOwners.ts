export type UserProfileLookup = {
  email?: string | null;
  profileOwner?: string | null;
  userName?: string | null;
};

export function parseAllowedOwnerInput(text: string): string[] {
  return text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function findProfileOwnerByEmail(
  email: string,
  users: UserProfileLookup[],
): string | undefined {
  const normalized = email.trim().toLowerCase();
  const match = users.find(
    (user) => user.email?.trim().toLowerCase() === normalized,
  );
  return match?.profileOwner ?? match?.userName ?? undefined;
}

export function resolveAllowedOwners(
  entries: string[],
  users: UserProfileLookup[],
): { owners: string[]; unresolved: string[] } {
  const owners: string[] = [];
  const unresolved: string[] = [];

  const ownerByEmail = new Map<string, string>();
  const ownerKeys = new Map<string, string>();

  for (const user of users) {
    const owner = user.profileOwner ?? user.userName;
    if (!owner) continue;
    ownerKeys.set(owner.toLowerCase(), owner);
    if (user.email) {
      ownerByEmail.set(user.email.trim().toLowerCase(), owner);
    }
  }

  for (const entry of entries) {
    const trimmed = entry.trim();
    if (!trimmed) continue;

    if (trimmed.includes("@")) {
      const owner = ownerByEmail.get(trimmed.toLowerCase());
      if (!owner) {
        unresolved.push(trimmed);
        continue;
      }
      if (!owners.includes(owner)) owners.push(owner);
      continue;
    }

    const knownOwner = ownerKeys.get(trimmed.toLowerCase());
    const owner = knownOwner ?? trimmed;
    if (!owners.includes(owner)) owners.push(owner);
  }

  return { owners, unresolved };
}

export function formatAllowedOwnersForDisplay(
  owners: string[],
  users: UserProfileLookup[],
): string {
  return owners
    .map((owner) => {
      const user = users.find(
        (item) => item.profileOwner === owner || item.userName === owner,
      );
      return user?.email?.trim() || owner;
    })
    .join("\n");
}
