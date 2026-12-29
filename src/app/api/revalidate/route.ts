import { NextResponse } from "next/server";
import { AdminApiAccessError } from "@/lib/admin/assertAdminApiAccess";
import { bumpStorefrontDataRevision } from "@/lib/cache/bumpStorefrontDataRevision";

/**
 * Callers still send { scope, slug }. The body is ignored: every successful
 * call bumps the one storefront data revision.
 */
export async function POST() {
  try {
    const revision = await bumpStorefrontDataRevision();
    return NextResponse.json({ revalidated: true, revision });
  } catch (error) {
    if (error instanceof AdminApiAccessError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    console.error("Revalidate failed:", error);
    return NextResponse.json({ error: "Revalidate failed" }, { status: 500 });
  }
}
