import { renderAuthTemplate } from "@/lib/email/authTemplate";
import { getSiteSettings } from "@/lib/site/getSiteSettings";
import { LOCALE_DEFINITIONS } from "@/lib/kit/localeConfig";

export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "development")
    return new Response(null, { status: 404 });
  const params = new URL(request.url).searchParams;
  const locale =
    LOCALE_DEFINITIONS.find((item) => item.url === params.get("locale"))?.url ??
    "en";
  const flow =
    params.get("flow") === "resetPassword" ? "resetPassword" : "verification";
  return new Response(
    renderAuthTemplate(await getSiteSettings(), locale, flow, true),
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
