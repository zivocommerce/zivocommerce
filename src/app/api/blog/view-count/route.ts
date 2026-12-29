import { NextRequest, NextResponse } from "next/server";
import { getBlogPostBySlug } from "@/lib/data/content";

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get("slug")?.trim();
  const locale = request.nextUrl.searchParams.get("locale")?.trim();

  if (!slug || !locale) {
    return NextResponse.json(
      { error: "slug and locale are required" },
      { status: 400 },
    );
  }

  try {
    const post = await getBlogPostBySlug(slug, locale);
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    return NextResponse.json(
      { viewCount: post.viewCount ?? 0 },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("blog view-count failed:", error);
    return NextResponse.json(
      { error: "Failed to load view count" },
      {
        status: 500,
      },
    );
  }
}
