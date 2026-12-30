import { requireRichText, richTextProblems } from "@/lib/richText/policy";
import { createHash, timingSafeEqual } from "node:crypto";
import { readRuntimeSecret } from "@/lib/config/runtimeSecrets.server";
import { mediaFileName } from "@/lib/media/mediaName";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { mediaStorage } from "@/lib/media/storage.server";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { CONTENT_LANGUAGE_SET } from "@/lib/kit/contentLanguages";
import { ADMIN_IMAGE_MAX_BYTES } from "@/lib/media/adminImages";
import { imageTypes, matchesImage } from "@/lib/media/adminImageFormats.server";

function tokenDigest(value: string) {
  return createHash("sha256").update(value).digest();
}

type Client = ReturnType<typeof createClientFromEnv>;
type Body = Record<string, unknown>;

const listFields =
  "slug,language,title,excerpt,coverImageKey:cover_image_key,tags,isPublished:is_published,publishedAt:published_at,updatedAt:updated_at,viewCount:view_count,category:blog_categories(slug)";
const postFields =
  listFields +
  ",content,seoTitle:seo_title,seoDescription:seo_description,createdAt:created_at";

function json(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    },
  });
}

class BlogRequestError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function invalid(message: string): never {
  throw new BlogRequestError(400, "VALIDATION_ERROR", message);
}

function optionalString(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function timestamp(value: unknown) {
  const text = optionalString(value);
  if (!text) return null;
  const date = new Date(text);
  if (!Number.isFinite(date.getTime())) invalid("Invalid timestamp");
  return date.toISOString();
}

async function readBody(request: Request, limit: number): Promise<Body> {
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw new BlogRequestError(
          413,
          "VALIDATION_ERROR",
          "Request is too large",
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size === 0) return {};
  try {
    const data = JSON.parse(Buffer.concat(chunks, size).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    invalid("Invalid JSON body");
  }
  return invalid("Expected a JSON object");
}

function presentPost<T extends { category?: { slug: string } | null }>(row: T) {
  const { category, ...post } = row;
  return { ...post, categorySlug: category?.slug ?? null };
}

type PostRow = {
  category?: { slug: string } | null;
  updatedAt: string;
  tags: string[];
  isPublished: boolean;
  publishedAt: string | null;
  coverImageKey: string | null;
};

async function getPost(client: Client, slug: string, language: string) {
  const { data, error } = await client
    .from("blog_posts")
    .select(postFields)
    .eq("slug", slug)
    .eq("language", language)
    .maybeSingle()
    .overrideTypes<PostRow | null, { merge: false }>();
  if (error) throw error;
  return data;
}

async function listPosts(
  client: Client,
  language: string,
  params: URLSearchParams,
) {
  const limit = Math.min(
    Math.max(Number.parseInt(params.get("limit") ?? "", 10) || 50, 1),
    100,
  );
  const token = params.get("nextToken");
  const rawOffset = token
    ? Buffer.from(token, "base64url").toString("utf8")
    : "0";
  if (!/^\d{1,8}$/.test(rawOffset)) invalid("Invalid nextToken");
  const offset = Number(rawOffset);
  const query = client
    .from("blog_posts")
    .select(listFields)
    .eq("language", language)
    .order("updated_at", { ascending: false })
    .order("slug")
    .range(offset, offset + limit);
  const published = params.get("isPublished");
  if (published === "true" || published === "false") {
    query.eq("is_published", published === "true");
  }
  const { data, error } = await query.overrideTypes<
    PostRow[],
    { merge: false }
  >();
  if (error) throw error;
  return json({
    language,
    items: data.slice(0, limit).map(presentPost),
    nextToken:
      data.length > limit
        ? Buffer.from(String(offset + limit)).toString("base64url")
        : null,
  });
}

function parseTags(value: unknown, fallback: string[]) {
  const entries = typeof value === "string" ? value.split(/[,，]/) : value;
  if (!Array.isArray(entries)) return fallback;
  const keys = new Set<string>();
  return entries.flatMap((entry) => {
    const text = optionalString(entry);
    if (!text || keys.has(text.toLowerCase())) return [];
    keys.add(text.toLowerCase());
    return [text];
  });
}

async function savePost(
  client: Client,
  slug: string,
  language: string,
  body: Body,
) {
  const title = optionalString(body.title);
  const source = typeof body.content === "string" ? body.content : "";
  const mediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.replace(/\/+$/, "");
  const submitted = mediaBase
    ? source.replaceAll(`${mediaBase}/zivo-gallery/`, "zivo-gallery/")
    : source.replaceAll("/media/zivo-gallery/", "zivo-gallery/");
  const categorySlug = optionalString(body.categorySlug);
  if (!title || !submitted || !categorySlug)
    invalid("title, content, and categorySlug are required");
  const issues = richTextProblems(submitted);
  if (issues) invalid("Gen 3 HTML restrictions: " + issues);
  const content = requireRichText(submitted);
  const { data: category, error: categoryError } = await client
    .from("blog_categories")
    .select("id")
    .eq("slug", categorySlug)
    .eq("is_active", true)
    .maybeSingle();
  if (categoryError) throw categoryError;
  if (!category)
    throw new BlogRequestError(
      400,
      "INVALID_CATEGORY",
      "Blog category not found",
    );

  const existing = await getPost(client, slug, language);
  const isPublished =
    typeof body.isPublished === "boolean"
      ? body.isPublished
      : (existing?.isPublished ?? false);
  const publishedAt =
    timestamp(body.publishedAt) ??
    existing?.publishedAt ??
    (isPublished ? new Date().toISOString() : null);
  const row = {
    title,
    content,
    category_id: category.id,
    excerpt: optionalString(body.excerpt),
    cover_image_key:
      body.coverImageKey === undefined
        ? (existing?.coverImageKey ?? null)
        : optionalString(body.coverImageKey),
    tags: parseTags(body.tags, existing?.tags ?? []),
    seo_title: optionalString(body.seoTitle),
    seo_description: optionalString(body.seoDescription),
    is_published: isPublished,
    published_at: publishedAt,
  };
  const table = client.from("blog_posts");
  const query = existing
    ? table
        .update(row)
        .eq("slug", slug)
        .eq("language", language)
        .eq("updated_at", existing.updatedAt)
    : table.insert({ slug, language, ...row });
  const { data, error } = await query.select("slug").maybeSingle();
  if (error?.code === "23505" || (!error && !data)) {
    throw new BlogRequestError(
      409,
      "CONFLICT",
      "Post changed during the request. Retry with the latest version.",
    );
  }
  if (error) throw error;
  return json({
    slug,
    language,
    created: !existing,
    isPublished,
    publishedAt,
    categorySlug,
    tags: row.tags,
    orphanedUploadsDeleted: [],
  });
}

async function upload(body: Body) {
  const type = optionalString(body.contentType) as
    | keyof typeof imageTypes
    | null;
  const data = optionalString(body.data);
  if (
    !optionalString(body.filename) ||
    !type ||
    !Object.hasOwn(imageTypes, type) ||
    ["ico", "svg"].includes(imageTypes[type]) ||
    !data ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(data)
  ) {
    invalid(
      "filename, supported image contentType, and base64 data are required",
    );
  }
  const bytes = Buffer.from(data, "base64");
  if (bytes.length > ADMIN_IMAGE_MAX_BYTES)
    throw new BlogRequestError(
      413,
      "VALIDATION_ERROR",
      "Image is larger than 4 MiB",
    );
  if (!matchesImage(bytes, type)) invalid("Invalid image format");
  const storage = mediaStorage();
  if (!storage)
    throw new BlogRequestError(
      503,
      "NOT_CONFIGURED",
      "Media storage is not configured",
    );
  const key = `zivo-gallery/notes/${mediaFileName(body.filename, imageTypes[type])}`;
  try {
    await storage.putImage(key, bytes, type);
  } finally {
    storage.close();
  }
  const base = storage.local
    ? "/media"
    : process.env.NEXT_PUBLIC_MEDIA_BASE_URL?.replace(/\/+$/, "");
  return json({ key, url: base ? `${base}/${encodeURI(key)}` : key });
}

export async function handleGen3BlogContentApi(
  request: Request,
  path: string[],
) {
  const token = /^Bearer (\S+)$/i.exec(
    request.headers.get("authorization") ?? "",
  )?.[1];
  const expected = readRuntimeSecret("blogApiToken");
  if (
    !expected ||
    !token ||
    Buffer.byteLength(token) > 1024 ||
    !timingSafeEqual(tokenDigest(token), tokenDigest(expected))
  )
    return json({ error: "UNAUTHORIZED", message: "Invalid API token" }, 401);
  try {
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    if (request.method === "GET" && path.join("/") === "categories") {
      const items = [];
      const size = 100;
      for (let offset = 0; ; offset += size) {
        const { data, error } = await client
          .from("blog_categories")
          .select("slug,name,isActive:is_active")
          .eq("is_active", true)
          .order("sort_order")
          .order("slug")
          .range(offset, offset + size - 1);
        if (error) throw error;
        items.push(...data);
        if (data.length < size) return json({ items });
      }
    }
    if (request.method === "POST" && path.join("/") === "media/upload") {
      return await upload(
        await readBody(
          request,
          Math.ceil((ADMIN_IMAGE_MAX_BYTES * 4) / 3) + 8192,
        ),
      );
    }
    const [, first, second, action] = path;
    if (path[0] !== "posts" || path.length < 2 || path.length > 4) {
      throw new BlogRequestError(404, "NOT_FOUND", "Unknown endpoint");
    }
    const language = second ?? first;
    if (!CONTENT_LANGUAGE_SET.has(language)) invalid("Unsupported language");
    if (path.length === 2 && request.method === "GET")
      return await listPosts(
        client,
        language,
        new URL(request.url).searchParams,
      );
    if (path.length === 3 && request.method === "PUT")
      return await savePost(
        client,
        first,
        language,
        await readBody(request, 1024 * 1024),
      );
    if (path.length === 3 && request.method === "GET") {
      const post = await getPost(client, first, language);
      if (!post) throw new BlogRequestError(404, "NOT_FOUND", "Post not found");
      return json(presentPost(post));
    }
    if (
      path.length === 4 &&
      request.method === "POST" &&
      (action === "publish" || action === "unpublish")
    ) {
      const isPublished = action === "publish";
      const body = await readBody(request, 8192);
      const row = isPublished
        ? {
            is_published: true,
            published_at:
              timestamp(body.publishedAt) ?? new Date().toISOString(),
          }
        : { is_published: false };
      const { data, error } = await client
        .from("blog_posts")
        .update(row)
        .eq("slug", first)
        .eq("language", language)
        .select(
          "slug,language,isPublished:is_published,publishedAt:published_at",
        )
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new BlogRequestError(404, "NOT_FOUND", "Post not found");
      return json(data);
    }
    throw new BlogRequestError(
      405,
      "METHOD_NOT_ALLOWED",
      "Unsupported request method",
    );
  } catch (error) {
    if (error instanceof BlogRequestError)
      return json({ error: error.code, message: error.message }, error.status);
    // Provider errors can contain request payloads, including credentials.
    console.error("Gen 3 Blog Content API request failed");
    return json(
      { error: "INTERNAL_ERROR", message: "Blog Content API request failed" },
      500,
    );
  }
}
