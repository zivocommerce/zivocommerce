import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, PUT } from "./route";
import {
  POST as library,
  DELETE as remove,
} from "../admin/media-library/route";
import { POST as support } from "../support/attachments/route";
import { GET as publicMedia } from "../../media/[...key]/route";
import { removeLocalStage, inspectLocal } from "@/lib/media/localGrants.server";
import { mediaStorage } from "@/lib/media/storage.server";
import { handleGen3BlogContentApi } from "@/lib/blog/gen3BlogContentApi.server";
import { deleteLocalAdminImages } from "@/lib/media/localAdminImages.server";

const { rpc, read, upsert } = vi.hoisted(() => ({
  rpc: vi.fn(),
  read: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClientFromEnv: () => ({ rpc }),
}));
vi.mock("@/lib/admin/gen3AdminAccess.server", () => ({
  readGen3RequestAdmin: async () => ({ access: "admin", token: "a.b.c" }),
  readGen3SessionToken: async () => "a.b.c",
  getGen3AuthenticatedServerClient: () => ({
    rpc,
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: read,
          contains: () => ({ maybeSingle: read }),
        }),
      }),
      upsert,
      delete: () => ({ eq: () => ({ eq: async () => ({ error: null }) }) }),
    }),
  }),
}));
const png = Buffer.from("89504e470d0a1a0a", "hex");
const origin = "http://localhost";
const metadata = { contentType: "image/png", size: png.length };
function request(body: object) {
  return new Request(origin, {
    method: "POST",
    headers: {
      authorization: "Bearer a.b.c",
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
function put(url: string, bytes = png) {
  return PUT(
    new Request(origin + url, {
      method: "PUT",
      headers: { "content-type": "image/png", "if-none-match": "*" },
      body: new Uint8Array(bytes),
    }),
  );
}
function published(key: string) {
  return publicMedia(new Request(origin), {
    params: Promise.resolve({ key: key.split("/") }),
  });
}
beforeEach(() => {
  vi.stubEnv("BUCKET_NAME", "");
  vi.stubEnv("BUCKET_REGION", "");
  vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "");
  rpc.mockResolvedValue({ data: true });
  read.mockResolvedValue({ data: null });
  upsert.mockResolvedValue({ error: null });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it("publishes a local library upload only after validation and deletes it", async () => {
  const { key, url } = await (
    await library(
      request({ action: "prepare", fileName: "春季.png", ...metadata }),
    )
  ).json();
  const staged = key.replace("/vault/", "/vault-hold/");
  try {
    expect((await put(url, Buffer.alloc(7))).status).toBe(400);
    expect((await put(url)).status).toBe(204);
    expect((await put(url)).status).toBe(412);
    expect((await published(staged)).status).toBe(404);
    expect((await published(key)).status).toBe(404);
    upsert.mockResolvedValueOnce({
      error: new Error("Metadata temporarily unavailable"),
    });
    expect(
      (await library(request({ action: "commit", key, fileName: "春季.png" })))
        .status,
    ).toBe(502);
    expect(
      (await library(request({ action: "commit", key, fileName: "春季.png" })))
        .status,
    ).toBe(201);
    expect(upsert).toHaveBeenCalledTimes(2);
    await expect(inspectLocal(staged)).rejects.toMatchObject({
      code: "ENOENT",
    });
    expect(Buffer.from(await (await published(key)).arrayBuffer())).toEqual(
      png,
    );
    expect((await remove(request({ key }))).status).toBe(200);
    expect((await published(key)).status).toBe(404);
  } finally {
    await removeLocalStage(staged);
    await deleteLocalAdminImages([key]);
  }
});
it("requires a valid ticket message and expiring signed read grant for local attachments", async () => {
  const ticketId = crypto.randomUUID();
  const key =
    "helpdesk-sealed/" + ticketId + "/" + crypto.randomUUID() + ".png";
  rpc.mockResolvedValue({ data: key });
  const { url } = await (
    await support(request({ action: "upload", ticketId, ...metadata }))
  ).json();
  try {
    expect((await put(url.replace("grant=e", "grant=a"))).status).toBe(403);
    expect((await put(url, Buffer.alloc(8))).status).toBe(415);
    expect((await put(url)).status).toBe(204);
    expect((await published(key)).status).toBe(404);
    expect((await GET(new Request(origin + url))).status).toBe(403);
    const body = { action: "read", messageId: crypto.randomUUID(), key };
    expect((await support(request(body))).status).toBe(404);
    read.mockResolvedValue({ data: { id: body.messageId } });
    const grant = await (await support(request(body))).json();
    const get = () => GET(new Request(origin + grant.url));
    expect((await get()).headers.get("cache-control")).toBe(
      "private, no-store",
    );
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 301000);
    expect((await get()).status).toBe(403);
  } finally {
    await removeLocalStage(key);
  }
});
it("returns a readable local Blog API URL", async () => {
  vi.stubEnv("BLOG_API_TOKEN", "a.b.c");
  const response = await handleGen3BlogContentApi(
    request({
      contentType: "image/png",
      filename: "花.png",
      data: png.toString("base64"),
    }),
    ["media", "upload"],
  );
  const { key, url } = await response.json();
  try {
    expect(url).toBe("/media/" + encodeURI(key));
    expect((await published(key)).status).toBe(200);
  } finally {
    await deleteLocalAdminImages([key]);
  }
});
it("disables local storage in production or with a partial integration", async () => {
  vi.stubEnv("BUCKET_REGION", "us-east-1");
  expect(mediaStorage()).toBeNull();
  vi.stubEnv("BUCKET_REGION", "");
  vi.stubEnv("NODE_ENV", "production");
  expect(mediaStorage()).toBeNull();
  expect((await GET(new Request(origin))).status).toBe(403);
});
