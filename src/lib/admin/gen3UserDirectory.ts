import type {
  Gen3DirectoryUser,
  DirectoryAction,
  ReferralStats,
} from "./gen3UserDirectoryTypes";

type UserDirectoryPage = {
  items: Gen3DirectoryUser[];
  total: number;
  stats: ReferralStats;
};

async function requestUsers(path: string, init?: RequestInit) {
  const response = await fetch(`/api/admin/users${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
    },
    cache: "no-store",
  });
  const body = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(body.message || "User management failed"), {
      status: response.status,
    });
  return body;
}

export async function listGen3DirectoryUsers(
  page: number,
  search: string,
): Promise<UserDirectoryPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (search.trim()) params.set("email", search.trim());
  return requestUsers(`?${params}`);
}

export async function changeGen3DirectoryUser(
  userId: string,
  action: DirectoryAction,
): Promise<void> {
  await requestUsers("", {
    method: "POST",
    body: JSON.stringify({ userId, action }),
  });
}
