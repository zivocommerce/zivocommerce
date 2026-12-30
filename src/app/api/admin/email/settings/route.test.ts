import { expect, it, vi, afterEach } from "vitest";
import { GET } from "./route";
const { access, rpc } = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/admin/gen3AdminAccess.server", () => ({
  readGen3RequestAdmin: access,
  getGen3AuthenticatedServerClient: () => ({ rpc }),
}));
const request = new Request("https://example.org/api/admin/email/settings");
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("blocks users without admin access", async () => {
  access.mockResolvedValue({ access: "denied" });
  expect((await GET(request)).status).toBe(403);
  expect(rpc).not.toHaveBeenCalled();
});
it("reports effective mail readiness without returning credentials", async () => {
  access.mockResolvedValue({ access: "admin", token: "session" });
  rpc.mockResolvedValue({
    data: {
      values: { "email.smtpUsername": "legacy", "email.imap.enabled": "true" },
    },
  });
  vi.stubEnv("SMTP_HOST", "mail.example.org");
  vi.stubEnv("SMTP_USERNAME", "sender@example.org");
  vi.stubEnv("SMTP_PASSWORD", "never-return");
  const result = await (await GET(request)).json();
  expect(result).toMatchObject({
    issue: null,
    flags: { smtpHost: true, smtpUsername: true, smtpPassword: true },
    values: { "email.imap.enabled": "true" },
  });
  expect(JSON.stringify(result)).not.toMatch(/legacy|never-return|example.org/);
});
