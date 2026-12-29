import { createClient } from "@aws-amplifygen3/backend-client-js";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";

type CatalogResource =
  | "catalog_products"
  | "catalog_brands"
  | "catalog_categories"
  | "catalog_tags"
  | "blog_categories"
  | "blog_posts"
  | "storefront_banners"
  | "storefront_menus"
  | "rpc/first_catalog_admin_available"
  | "catalog_promotions";

export function catalogBackendConfigured(): boolean {
  return Boolean(
    process.env.AMPLIFY_BACKEND_URL &&
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  );
}

function catalogClient() {
  const endpoint = process.env.AMPLIFY_BACKEND_URL;
  const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (!endpoint || !key) return null;
  return createClient(endpoint, key, {
    db: { retry: false },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }),
    },
  });
}

function parseInList(raw: string): string[] {
  const inner =
    raw.startsWith("(") && raw.endsWith(")") ? raw.slice(1, -1) : raw;
  if (!inner) return [];
  return inner.split(",").map((value) => {
    const trimmed = value.trim();
    return trimmed.startsWith('"') && trimmed.endsWith('"')
      ? trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\")
      : trimmed;
  });
}

function applyOrder(
  query: {
    order: (
      column: string,
      options?: { ascending?: boolean; referencedTable?: string },
    ) => unknown;
  },
  order: string,
  referencedTable?: string,
) {
  for (const part of order.split(",")) {
    const [column, direction] = part.split(".");
    if (!column) continue;
    query.order(column, {
      ascending: direction !== "desc",
      ...(referencedTable ? { referencedTable } : {}),
    });
  }
}

function applyCatalogQuery(
  client: NonNullable<ReturnType<typeof catalogClient>>,
  resource: Exclude<CatalogResource, "rpc/first_catalog_admin_available">,
  query: URLSearchParams | undefined,
) {
  let builder = client.from(resource).select(query?.get("select") ?? "*");
  if (!query) return builder;

  for (const [key, value] of query) {
    if (
      key === "select" ||
      key === "order" ||
      key === "limit" ||
      key === "offset"
    )
      continue;
    if (key.endsWith(".order")) {
      applyOrder(builder, value, key.slice(0, -".order".length));
      continue;
    }
    const separator = value.indexOf(".");
    const operator = separator === -1 ? "eq" : value.slice(0, separator);
    const raw = separator === -1 ? value : value.slice(separator + 1);
    if (operator === "eq") builder = builder.eq(key, raw);
    else if (operator === "neq") builder = builder.neq(key, raw);
    else if (operator === "in") builder = builder.in(key, parseInList(raw));
    else throw new Error(`Unsupported catalog filter ${operator}`);
  }

  const order = query.get("order");
  if (order) applyOrder(builder, order);
  const limit = query.get("limit");
  const offset = query.get("offset");
  if (limit && offset)
    builder = builder.range(Number(offset), Number(offset) + Number(limit) - 1);
  else if (limit) builder = builder.limit(Number(limit));
  else if (offset)
    builder = builder.range(Number(offset), Number(offset) + 999);
  return builder;
}

export async function catalogDataApi(
  resource: CatalogResource,
  {
    query,
    body,
  }: {
    query?: URLSearchParams;
    body?: unknown;
    authorization?: string;
  } = {},
): Promise<Response> {
  const client = catalogClient();
  if (!client) {
    return Response.json(
      { message: "Catalog backend is not configured" },
      { status: 503 },
    );
  }

  try {
    if (resource === "rpc/first_catalog_admin_available") {
      const result = await client
        .rpc("first_catalog_admin_available", body ?? {})
        .throwOnError();
      return Response.json(result.data);
    }

    const result = await applyCatalogQuery(
      client,
      resource,
      query,
    ).throwOnError();
    return Response.json(result.data ?? []);
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    const status =
      error &&
      typeof error === "object" &&
      "status" in error &&
      typeof error.status === "number" &&
      error.status >= 400
        ? error.status
        : 502;
    return Response.json(
      { message: "Catalog backend is unavailable" },
      { status },
    );
  }
}
