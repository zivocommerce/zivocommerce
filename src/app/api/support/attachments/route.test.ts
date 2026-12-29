import { afterEach, expect, it, vi } from "vitest";
import { POST } from "./route";

const { send, sign, read } = vi.hoisted(() => ({
  send: vi.fn(),
  sign: vi.fn(),
  read: vi.fn(),
}));
vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...(await original<typeof import("@aws-sdk/client-s3")>()),
  S3Client: class {
    send = send;
    destroy() {}
  },
}));
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: sign }));
vi.mock("@/lib/admin/gen3AdminAccess.server", () => ({
  readGen3SessionToken: async () => "a.b.c",
  getGen3AuthenticatedServerClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ contains: () => ({ maybeSingle: read }) }),
      }),
    }),
  }),
}));
afterEach(() => vi.unstubAllEnvs());
it("checks message access and stored bytes before signing a private S3 download", async () => {
  vi.stubEnv("BUCKET_NAME", "test-media");
  vi.stubEnv("BUCKET_REGION", "us-east-1");
  const key =
    "helpdesk-sealed/" +
    crypto.randomUUID() +
    "/" +
    crypto.randomUUID() +
    ".png";
  const messageId = crypto.randomUUID();
  const request = () =>
    POST(
      new Request("http://localhost", {
        method: "POST",
        headers: { authorization: "Bearer a.b.c" },
        body: JSON.stringify({ action: "read", key, messageId }),
      }),
    );
  read
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValue({ data: { id: messageId } });
  expect((await request()).status).toBe(404);
  expect(send).not.toHaveBeenCalled();
  const media = (bytes: Buffer) => ({
    ContentType: "image/png",
    ContentRange: "bytes 0-15/123",
    Body: { transformToByteArray: async () => bytes },
  });
  send
    .mockResolvedValueOnce(media(Buffer.alloc(16)))
    .mockResolvedValueOnce(media(Buffer.from("89504e470d0a1a0a", "hex")));
  expect((await request()).status).toBe(415);
  expect(sign).not.toHaveBeenCalled();
  sign.mockResolvedValue("https://example.com/attachment");
  expect((await request()).status).toBe(200);
  expect(send.mock.calls[0][0].input).toMatchObject({
    Key: key,
    Range: "bytes=0-15",
  });
  expect(sign.mock.calls[0][1].input).toMatchObject({
    Key: key,
    ResponseCacheControl: "private, no-store",
  });
  expect(sign.mock.calls[0][2]).toEqual({ expiresIn: 300 });
});
