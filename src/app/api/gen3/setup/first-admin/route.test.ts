import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const mock = vi.hoisted(() => ({
  rpc: vi.fn(),
  createUser: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock("@aws-sdk/credential-providers", () => ({
  fromNodeProviderChain: () => ({}),
}));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClientFromEnv: () => ({ rpc: mock.rpc }),
}));
vi.mock("@aws-amplifygen3/auth-js/server", () => ({
  createServerAdmin: () => ({
    createUser: mock.createUser,
    deleteUser: mock.deleteUser,
  }),
}));

const secret = "install-secret-fixture";

function request(body: object) {
  return new Request("https://shop.example/api/gen3/setup/first-admin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validBody = {
  email: "owner@example.com",
  password: "ValidPass1",
  secret,
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example/");
  vi.stubEnv("GEN3_SETUP_BOOTSTRAP_SECRET", secret);
  mock.rpc.mockImplementation(async (name: string) => {
    if (name === "first_catalog_admin_available") {
      return { data: true, error: null };
    }
    if (name === "grant_first_catalog_admin") {
      return { data: "claimed", error: null };
    }
    return { data: null, error: { message: "unexpected rpc" } };
  });
  mock.createUser.mockResolvedValue({
    data: { user: { id: "user-1" } },
    error: null,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

it("refuses to claim an administrator when the install secret is missing", async () => {
  vi.stubEnv("GEN3_SETUP_BOOTSTRAP_SECRET", "");
  const response = await POST(request(validBody));
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "SETUP_SECRET_UNCONFIGURED" });
  expect(mock.rpc).not.toHaveBeenCalled();
  expect(mock.createUser).not.toHaveBeenCalled();
});

it("rejects a wrong install secret before creating a user", async () => {
  const response = await POST(
    request({ ...validBody, secret: "wrong-secret" }),
  );
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error: "INVALID_SETUP_SECRET" });
  expect(mock.rpc).not.toHaveBeenCalled();
  expect(mock.createUser).not.toHaveBeenCalled();
});

it("creates the first administrator only after the install secret matches", async () => {
  const response = await POST(request(validBody));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  expect(mock.createUser).toHaveBeenCalledOnce();
  expect(mock.rpc).toHaveBeenCalledWith("grant_first_catalog_admin", {
    target_user: "user-1",
  });
});
