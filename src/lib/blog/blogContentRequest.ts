import { NextResponse } from "next/server";

const ALLOWED_SEGMENT = /^[A-Za-z0-9._~-]+$/;

export function isSafeBlogContentPath(pathSegments: string[]): boolean {
  if (pathSegments.length === 0) return false;
  return pathSegments.every(
    (segment) =>
      Boolean(segment) &&
      segment !== "." &&
      segment !== ".." &&
      !segment.includes("/") &&
      !segment.includes("\\") &&
      ALLOWED_SEGMENT.test(segment),
  );
}

export function blogAllowedOrigins(): string[] {
  return (process.env.BLOG_API_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter((value) => value && value !== "*");
}

export function blogContentApiCorsPreflight(
  origin?: string | null,
): NextResponse {
  const allowed = blogAllowedOrigins();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET,PUT,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return new NextResponse(null, { status: 204, headers });
}
