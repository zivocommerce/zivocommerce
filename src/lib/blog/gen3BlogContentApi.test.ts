import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { handleGen3BlogContentApi } from "./gen3BlogContentApi.server";

const { rpc, from } = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClientFromEnv: () => ({ rpc, from }),
}));

const send = vi.hoisted(() => vi.fn());
vi.mock("@aws-sdk/client-s3", async (original) => ({
  ...(await original<typeof import("@aws-sdk/client-s3")>()),
  S3Client: class {
    send = send;
    destroy() {}
  },
}));

it("publishes a blog image using its filename and an encoded CDN path", async () => {
  vi.stubEnv("BUCKET_NAME", "test-media");
  vi.stubEnv("BUCKET_REGION", "us-east-1");
  vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "https://cdn.example.test");
  try {
    vi.stubEnv("BLOG_API_TOKEN", "test");
    const response = await handleGen3BlogContentApi(
      new Request("https://shop.example/api/blog-content/media/upload", {
        method: "POST",
        headers: {
          authorization: "Bearer test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          filename: "春季 Sale.png",
          contentType: "image/png",
          data: Buffer.from("89504e470d0a1a0a", "hex").toString("base64"),
        }),
      }),
      ["media", "upload"],
    );
    const result = await response.json();
    expect(result.key).toMatch(
      /^zivo-gallery\/notes\/春季-sale-[a-f0-9-]{36}\.png$/,
    );
    expect(send.mock.calls[0][0].input.Key).toBe(result.key);
    expect(result.url).toBe(
      "https://cdn.example.test/" + encodeURI(result.key),
    );
  } finally {
    vi.unstubAllEnvs();
  }
});

describe("Gen 3 blog API authentication", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });
  beforeEach(() => {
    rpc.mockReset();
    from.mockReset();
  });

  it("rejects restricted article markup before looking up or writing records", async () => {
    vi.stubEnv("BLOG_API_TOKEN", "test");
    const response = await handleGen3BlogContentApi(
      new Request("https://shop.example/api/blog-content/posts/draft/en", {
        method: "PUT",
        headers: {
          authorization: "Bearer test",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          title: "Draft",
          categorySlug: "news",
          content: '<p id="custom">Hi</p>',
        }),
      }),
      ["posts", "draft", "en"],
    );
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("Gen 3 HTML restrictions");
    expect(from).not.toHaveBeenCalled();
  });

  it("rejects a request without a token before accessing the backend", async () => {
    const request = new Request(
      "https://shop.example/api/blog-content/categories",
    );
    const response = await handleGen3BlogContentApi(request, ["categories"]);
    expect(response.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("rejects bearer tokens when the server secret is unset", async () => {
    vi.stubEnv("BLOG_API_TOKEN", undefined);
    const response = await handleGen3BlogContentApi(
      new Request("https://shop.example/api/blog-content/categories", {
        headers: { authorization: "Bearer test" },
      }),
      ["categories"],
    );
    expect(response.status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it("does not query drafts when token verification fails", async () => {
    vi.stubEnv("BLOG_API_TOKEN", "new-token");
    const request = new Request(
      "https://shop.example/api/blog-content/posts/draft/en",
      {
        headers: { authorization: "Bearer old-token" },
      },
    );
    const response = await handleGen3BlogContentApi(request, [
      "posts",
      "draft",
      "en",
    ]);
    expect(response.status).toBe(401);
    expect(rpc).not.toHaveBeenCalled();
    expect(from).not.toHaveBeenCalled();
  });
});
