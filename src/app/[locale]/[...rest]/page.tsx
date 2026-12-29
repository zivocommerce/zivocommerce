import { notFound } from "next/navigation";

/**
 * Unmatched storefront URLs do not trigger
 * `[locale]/not-found.tsx` on their own in the App Router. A catch-all
 * that calls `notFound()` renders the locale 404 inside the storefront layout.
 */
export function generateMetadata() {
  notFound();
}

export default function CatchAllNotFound() {
  notFound();
}
