import { beforeEach, expect, it, vi } from "vitest";
import { POST as mail, GET as checkReturn } from "./auth-mail/route";
import { POST as guest } from "./guest-checkout/route";
import { mailIP } from "@/lib/auth/mailLimit.server";

const { rpc, signup, resend, forgot, client } = vi.hoisted(() => ({
  rpc: vi.fn(),
  signup: vi.fn(),
  resend: vi.fn(),
  forgot: vi.fn(),
  client: vi.fn(),
}));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClient: client,
  createClientFromEnv: () => ({ rpc }),
}));
const origin = "https://shop.example.com";
const email = "test@example.org";
function post(body: object) {
  return new Request(origin, {
    method: "POST",
    headers: {
      origin,
      "content-type": "application/json",
      "x-forwarded-for": "192.0.2.8, 192.0.2.9",
    },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  client.mockReturnValue({
    auth: {
      signUp: { email: signup },
      resendVerificationEmail: resend,
      requestPasswordReset: forgot,
    },
  });
  rpc.mockResolvedValue({ data: 0 });
  for (const call of [signup, resend, forgot])
    call.mockResolvedValue({ data: {}, error: null });
});
it("uses the trusted proxy end of the chain", () => {
  expect(mailIP(post({}).headers)).toBe("192.0.2.9");
});
it.each([
  ["en", "en", ""],
  ["cn", "zh", "/cn"],
  ["jp", "ja", "/jp"],
  ["kr", "ko", "/kr"],
])(
  "localizes native signup and preserves referral in %s",
  async (locale, lang, prefix) => {
    const callbackURL = origin + prefix + "/login?signupRef=abc12345";
    rpc
      .mockResolvedValueOnce({ data: 0 })
      .mockResolvedValueOnce({ data: "receipt" });
    const response = await mail(
      post({
        action: "signup",
        email,
        locale,
        callbackURL,
        password: "Example123",
      }),
    );
    expect(response.status).toBe(200);
    expect(client.mock.calls[0][2].auth.locale).toBe(lang);
    expect(signup).toHaveBeenCalledWith(
      expect.objectContaining({
        email,
        callbackURL: callbackURL + "&verification=receipt",
      }),
    );
    expect(rpc.mock.calls[0][1].recipient_digest).toMatch(/^[0-9a-f]{64}$/);
  },
);
it("blocks a throttled resend before invoking auth", async () => {
  rpc.mockResolvedValue({ data: 42 });
  const response = await mail(
    post({
      action: "resend",
      email,
      locale: "en",
      callbackURL: origin + "/login",
    }),
  );
  expect(response.status).toBe(429);
  expect(response.headers.get("retry-after")).toBe("42");
  expect(resend).not.toHaveBeenCalled();
});
it("only sends reset links to the reset page", async () => {
  const body = { action: "forgot", email, locale: "cn" };
  expect(
    (
      await mail(
        post({
          ...body,
          callbackURL: "https://other.example/cn/reset-password",
        }),
      )
    ).status,
  ).toBe(400);
  await mail(post({ ...body, callbackURL: origin + "/cn/reset-password" }));
  expect(forgot).toHaveBeenCalledWith({
    email,
    redirectTo: origin + "/cn/reset-password",
  });
});
const order = {
  guest: email,
  request_id: "test",
  selected: { item: 1 },
  referral_code: "abc12345",
};
it("does not create an order if verification is missing", async () => {
  rpc.mockResolvedValue({ data: { enabled: "true", secret: "test" } });
  expect((await guest(post(order))).status).toBe(403);
  expect(rpc).toHaveBeenCalledTimes(1);
});
it("keeps referral attribution and never forwards unlisted parameters", async () => {
  rpc
    .mockResolvedValueOnce({ data: { enabled: null, secret: null } })
    .mockResolvedValueOnce({ data: 0 })
    .mockResolvedValueOnce({ data: { orderId: "test" } });
  expect(
    (await guest(post({ ...order, token: "bad", admin: true }))).status,
  ).toBe(200);
  expect(rpc.mock.calls[2][0]).toBe("checkout_guest_cart");
  expect(JSON.parse(JSON.stringify(rpc.mock.calls[2][1]))).toEqual(order);
});

it("only reports verified when Gen 3 confirms the receipt", async () => {
  const url =
    origin + "/api/gen3/auth-mail?verification=" + crypto.randomUUID();
  for (const verified of [false, true]) {
    rpc.mockResolvedValueOnce({ data: verified });
    expect(await (await checkReturn(new Request(url))).json()).toEqual({
      verified,
    });
  }
  expect(
    (await checkReturn(new Request(origin + "/?verification=true"))).status,
  ).toBe(400);
});

it.each(["abcABC1", "abcdefgh1", "ABCDEFGH1", "Abcdefgh"])(
  "rejects a weak signup password before reserving mail: %s",
  async (password) => {
    const response = await mail(
      post({
        action: "signup",
        email,
        password,
        locale: "en",
        callbackURL: origin + "/login",
      }),
    );
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("PASSWORD_POLICY");
    expect(rpc).not.toHaveBeenCalled();
    expect(signup).not.toHaveBeenCalled();
  },
);
