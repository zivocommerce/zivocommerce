import { NextRequest, NextResponse } from "next/server";
import { getProductBySlug } from "@/lib/data/product";
import { routing } from "@/i18n/routing";

export const dynamic = "force-dynamic";
export const fetchCache = "force-no-store";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug")?.trim() ?? "";
  const locale = request.nextUrl.searchParams.get("locale")?.trim() ?? "";

  if (!slug || slug.length > 200 || /[\s/\\?#]/.test(slug)) {
    return NextResponse.json({ error: "Invalid slug" }, { status: 400 });
  }
  if (!routing.locales.includes(locale as never)) {
    return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
  }

  try {
    const product = await getProductBySlug(slug, locale);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json(
      { ...product, detailContent: "" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("product detail failed:", error);
    return NextResponse.json(
      { error: "Failed to load product" },
      { status: 500 },
    );
  }
}
