import { requestCatalogPage } from "@/lib/catalog/gen3Catalog.server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const slug = params.get("slug");
  if (slug !== null && (slug.trim() === "" || slug.length > 200)) {
    return Response.json({ message: "Invalid product slug" }, { status: 400 });
  }
  const offset = Number(params.get("offset") ?? 0);
  if (!Number.isSafeInteger(offset) || offset < 0) {
    return Response.json(
      { message: "Invalid catalog offset" },
      { status: 400 },
    );
  }

  const response = await requestCatalogPage({
    slug: slug ?? undefined,
    offset,
  });
  if (!response.ok) {
    return Response.json(
      { message: "Unable to read the catalog" },
      {
        status: response.status === 503 ? 503 : 502,
      },
    );
  }

  const products = await response.json();
  if (slug === null) return Response.json(products);
  return products.length > 0
    ? Response.json(products[0])
    : Response.json({ message: "Product not found" }, { status: 404 });
}
