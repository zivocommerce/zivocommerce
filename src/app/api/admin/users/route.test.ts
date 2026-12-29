import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const mock = vi.hoisted(() => ({
  access: vi.fn(),
  session: vi.fn(),
  groups: vi.fn(),
  audit: vi.fn(),
  buildAuth: vi.fn(),
  listUsers: vi.fn(),
  banUser: vi.fn(),
  unbanUser: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock("@aws-amplifygen3/auth-js/server", () => ({
  createServerAdmin: mock.buildAuth,
}));
vi.mock("@/lib/admin/gen3AdminAccess.server", () => ({
  readGen3RequestAdmin: mock.session,
  getGen3AuthenticatedServerClient: () => ({ rpc: mock.groups }),
}));

vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClientFromEnv: () => ({ rpc: mock.audit }),
}));

function request(
  method: "GET" | "POST",
  suffix = "",
  body?: object,
  signed = true,
) {
  return new Request(`https://shop.example/api/admin/users${suffix}`, {
    method,
    headers: signed ? { cookie: "session=admin" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example/");
  mock.access.mockResolvedValue("admin");
  mock.session.mockImplementation(async (request: Request) => {
    if (!request.headers.get("cookie"))
      return { access: "signed-out", token: null };
    return { access: await mock.access(), token: "a.b.c" };
  });
  mock.groups.mockImplementation(async (name: string) => ({
    data: name === "get_gen3_admin_actor" ? "admin-fixture" : [],
    error: null,
  }));
  mock.audit.mockImplementation(async (name: string) => ({
    data: name === "begin_gen3_account_audit" ? "audit-fixture" : null,
    error: null,
  }));
  mock.buildAuth.mockReturnValue({
    listUsers: mock.listUsers,
    banUser: mock.banUser,
    unbanUser: mock.unbanUser,
    deleteUser: mock.deleteUser,
  });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Gen 3 admin user directory", () => {
  it("authorizes the storefront admin before using privileged Auth", async () => {
    expect((await GET(request("GET", "", undefined, false))).status).toBe(401);
    mock.access.mockResolvedValue("denied");
    expect((await GET(request("GET"))).status).toBe(403);
    expect(mock.buildAuth).not.toHaveBeenCalled();
  });

  it("pages and filters members, omitting privileged Auth fields", async () => {
    mock.listUsers.mockResolvedValue({
      data: {
        total: 53,
        users: [
          {
            id: "admin-fixture",
            email: "admin@example.test",
            banned: true,
            banReason: "private",
          },
        ],
      },
      error: null,
    });
    const stats = { referredSignups: 1, activeReferrers: 1, referredToday: 0 };
    const details = {
      userGroup: "Admins",
      isSelf: true,
      referralCode: "12345678",
      referredBy: null,
      referrerCode: null,
      referredUsers: [
        {
          profileOwner: "child",
          email: "child@example.test",
          createdAt: "2026-01-01",
        },
      ],
    };
    mock.groups.mockResolvedValue({
      data: { stats, members: { "admin-fixture": details } },
      error: null,
    });

    const response = await GET(request("GET", "?page=1&email=example.test"));
    expect(response.status).toBe(200);
    expect(mock.listUsers).toHaveBeenCalledWith({
      limit: 25,
      offset: 25,
      sortBy: "email",
      sortDirection: "asc",
      search: { field: "email", operator: "contains", value: "example.test" },
    });
    expect(await response.json()).toEqual({
      total: 53,
      stats,
      items: [
        {
          profileOwner: "admin-fixture",
          email: "admin@example.test",
          userName: null,
          createdAt: "",
          isEnabled: false,
          emailVerified: null,
          ...details,
        },
      ],
    });
  });

  it.each([true, false])(
    "preserves emailVerified=%s separately from account access",
    async (emailVerified) => {
      mock.listUsers.mockResolvedValue({
        data: {
          total: 1,
          users: [{ id: "member", banned: false, emailVerified }],
        },
      });
      mock.groups.mockResolvedValue({
        data: { members: { member: { userGroup: "Users" } }, stats: {} },
      });
      const response = await GET(request("GET"));
      expect((await response.json()).items[0]).toMatchObject({
        emailVerified,
        isEnabled: true,
      });
    },
  );

  it.each(["customer", "affiliate", "admin"])(
    "sets an explicit %s role",
    async (action) => {
      const response = await POST(
        request("POST", "", { userId: "member", action }),
      );
      expect(response.status).toBe(200);
      expect(mock.groups).toHaveBeenCalledWith("set_storefront_role", {
        target_user: "member",
        next_role: action,
      });
    },
  );
  it("refuses role changes by non-admins", async () => {
    mock.access.mockResolvedValue("denied");
    expect(
      (await POST(request("POST", "", { userId: "member", action: "admin" })))
        .status,
    ).toBe(403);
    expect(mock.groups).not.toHaveBeenCalled();
  });
  it("protects administrators from disabling and deletion", async () => {
    mock.groups.mockResolvedValue({
      data: [{ user_id: "admin-fixture" }],
      error: null,
    });
    for (const action of ["disable", "enable", "delete"]) {
      expect(
        (await POST(request("POST", "", { userId: "admin-fixture", action })))
          .status,
      ).toBe(403);
    }
    expect(mock.banUser).not.toHaveBeenCalled();
    expect(mock.unbanUser).not.toHaveBeenCalled();
    expect(mock.deleteUser).not.toHaveBeenCalled();
  });

  it("changes normal accounts through the managed Auth service", async () => {
    mock.banUser.mockResolvedValue({ error: null });
    mock.unbanUser.mockResolvedValue({ error: null });
    mock.deleteUser.mockResolvedValue({ error: { status: 409 } });

    expect(
      (await POST(request("POST", "", { userId: "member", action: "disable" })))
        .status,
    ).toBe(200);
    expect(
      (await POST(request("POST", "", { userId: "member", action: "enable" })))
        .status,
    ).toBe(200);
    expect(
      (await POST(request("POST", "", { userId: "member", action: "delete" })))
        .status,
    ).toBe(409);
    expect(mock.audit).toHaveBeenNthCalledWith(1, "begin_gen3_account_audit", {
      actor: "admin-fixture",
      target_user: "member",
      account_action: "disable",
    });
    expect(mock.audit).toHaveBeenNthCalledWith(2, "finish_gen3_account_audit", {
      audit_id: "audit-fixture",
      outcome: "SUCCEEDED",
    });
    expect(mock.audit).toHaveBeenLastCalledWith("finish_gen3_account_audit", {
      audit_id: "audit-fixture",
      outcome: "FAILED",
    });
    expect(mock.banUser).toHaveBeenCalledWith({ userId: "member" });
    expect(mock.unbanUser).toHaveBeenCalledWith({ userId: "member" });
    expect(mock.deleteUser).toHaveBeenCalledWith({ userId: "member" });
  });
  it("keeps an uncertain operation pending", async () => {
    mock.banUser.mockResolvedValue({ error: { status: 503 } });
    const response = await POST(
      request("POST", "", { userId: "member", action: "disable" }),
    );
    expect(response.status).toBe(502);
    expect(mock.audit).toHaveBeenCalledTimes(1);
  });
});
