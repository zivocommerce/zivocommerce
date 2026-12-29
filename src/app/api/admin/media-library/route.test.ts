import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  CopyObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { DELETE, POST } from "./route";

const mock = vi.hoisted(() => ({
  access: vi.fn(),
  signs: vi.fn(),
  send: vi.fn(),
  rpc: vi.fn(),
  read: vi.fn(),
  upsert: vi.fn(),
  finishDelete: vi.fn(),
}));

vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...(await original<typeof import("@aws-sdk/client-s3")>()),
  S3Client: class {
    send = mock.send;
    destroy() {}
  },
}));
vi.mock("@aws-sdk/s3-request-presigner", () => ({ getSignedUrl: mock.signs }));
vi.mock("@/lib/admin/gen3AdminAccess.server", () => ({
  readGen3RequestAdmin: async () => ({
    access: await mock.access(),
    token: "one.two.three",
  }),
  getGen3AuthenticatedServerClient: () => ({
    rpc: mock.rpc,
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mock.read }) }),
      upsert: mock.upsert,
      delete: () => ({ eq: () => ({ eq: mock.finishDelete }) }),
    }),
  }),
}));

function request(method: string, body: object) {
  return new Request("https://shop.example/api/admin/media-library", {
    method,
    headers: { authorization: "Bearer one.two.three" },
    body: JSON.stringify(body),
  });
}

const key = "zivo-gallery/vault/01234567-1234-1234-1234-123456789abc.png";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("BUCKET_NAME", "test-media");
  vi.stubEnv("BUCKET_REGION", "us-east-1");
  mock.access.mockResolvedValue("admin");
  mock.send.mockResolvedValue({});
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Gen 3 media library API", () => {
  it("signs an upload into a private staging prefix for administrators", async () => {
    mock.signs.mockResolvedValue("https://s3.example/put");
    const body = { action: "prepare", contentType: "video/mp4", size: 2048 };
    const response = await POST(request("POST", body));
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(mock.signs.mock.calls[0][1].input).toMatchObject({
      Key: data.key.replace("/vault/", "/vault-hold/"),
      IfNoneMatch: "*",
      ContentLength: 2048,
      ContentType: "video/mp4",
    });

    mock.access.mockResolvedValue("denied");
    expect((await POST(request("POST", body))).status).toBe(403);
    expect(mock.signs).toHaveBeenCalledTimes(1);
  });

  it("uses the original image name for the signed staging key", async () => {
    mock.signs.mockResolvedValue("https://s3.example/put");
    const response = await POST(
      request("POST", {
        action: "prepare",
        contentType: "image/png",
        size: 2048,
        fileName: "夏季 Banner.png",
      }),
    );
    const data = await response.json();
    expect(data.key).toMatch(
      /^zivo-gallery\/vault\/夏季-banner-[a-f0-9-]{36}\.png$/,
    );
    expect(mock.signs.mock.calls[0][1].input.Key).toBe(
      data.key.replace("/vault/", "/vault-hold/"),
    );
  });

  it.each([key, key.replace("/vault/", "/vault/示例商品-")])(
    "verifies a staged image before publishing %s",
    async (key) => {
      const staged = key.replace("/vault/", "/vault-hold/");
      mock.read.mockResolvedValue({ data: null, error: null });
      mock.send.mockResolvedValueOnce({
        Body: {
          transformToByteArray: async () =>
            Buffer.from("89504e470d0a1a0a", "hex"),
        },
        ContentType: "image/png",
        ContentRange: "bytes 0-15/58",
        ETag: '"test"',
      });
      mock.upsert.mockResolvedValue({ error: null });
      const response = await POST(
        request("POST", { action: "commit", key, fileName: "sample.png" }),
      );

      expect(response.status).toBe(201);
      expect(
        mock.send.mock.calls.map(([command]) => command.constructor),
      ).toEqual([GetObjectCommand, CopyObjectCommand, DeleteObjectCommand]);
      expect(mock.send.mock.calls[0][0].input.Key).toBe(staged);
      expect(mock.send.mock.calls[1][0].input).toMatchObject({
        Key: key,
        CopySource: "test-media/" + encodeURI(staged),
      });
      expect(mock.send.mock.calls[2][0].input.Key).toBe(staged);
      expect(mock.upsert.mock.calls[0][0]).toMatchObject({
        storage_key: key,
        byte_size: 58,
      });
    },
  );

  it("keeps metadata for retry when deleting the S3 object fails", async () => {
    mock.rpc.mockResolvedValue({ data: true, error: null });
    mock.send.mockRejectedValue(new Error("S3 unavailable"));

    expect((await DELETE(request("DELETE", { key }))).status).toBe(502);
    expect(mock.rpc).toHaveBeenCalledWith("begin_media_library_delete", {
      asset_key: key,
    });
    expect(mock.finishDelete).not.toHaveBeenCalled();
  });

  it("leaves referenced objects untouched", async () => {
    mock.rpc.mockResolvedValue({ data: false, error: null });
    expect((await DELETE(request("DELETE", { key }))).status).toBe(409);
    expect(mock.send).not.toHaveBeenCalled();
  });
});
