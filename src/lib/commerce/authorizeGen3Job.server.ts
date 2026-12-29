import { timingSafeEqual } from "node:crypto";

export function authorizeGen3Job(
  request: Request,
  secret: string | undefined,
): Response | null {
  if (!secret)
    return Response.json({ status: "unconfigured" }, { status: 503 });

  const provided = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    return Response.json({ status: "unauthorized" }, { status: 401 });
  }
  return null;
}
