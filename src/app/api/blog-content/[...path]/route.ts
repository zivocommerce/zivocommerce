import { NextRequest } from "next/server";
import {
  blogAllowedOrigins,
  blogContentApiCorsPreflight,
  isSafeBlogContentPath,
} from "@/lib/blog/blogContentRequest";

import { handleGen3BlogContentApi } from "@/lib/blog/gen3BlogContentApi.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Media upload (base64 JSON) can be slow on cold starts. */
export const maxDuration = 60;

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

function isBlogContentApiConfigured() {
  return Boolean(
    process.env.AMPLIFY_BACKEND_URL &&
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
  );
}

function applyGen3Cors(request: NextRequest, response: Response) {
  const origins = blogAllowedOrigins();
  const origin = request.headers.get("origin");
  response.headers.delete("access-control-allow-origin");
  response.headers.append("vary", "Origin");
  if (origin && origins.includes(origin))
    response.headers.set("access-control-allow-origin", origin);
  return response;
}

async function handle(request: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  if (isBlogContentApiConfigured() && isSafeBlogContentPath(path ?? [])) {
    return applyGen3Cors(
      request,
      await handleGen3BlogContentApi(request, path),
    );
  }
  return Response.json(
    {
      error: "NOT_CONFIGURED",
      message: "Blog content API is not configured",
    },
    { status: 503 },
  );
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handle(request, context);
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handle(request, context);
}

export async function POST(request: NextRequest, context: RouteContext) {
  return handle(request, context);
}

export async function OPTIONS(request: NextRequest) {
  const response = blogContentApiCorsPreflight(request.headers.get("origin"));
  return isBlogContentApiConfigured()
    ? applyGen3Cors(request, response)
    : response;
}
