import { NextRequest, NextResponse } from "next/server";
import {
  VISITOR_ID_COOKIE,
  VISITOR_UTM_COOKIES,
} from "@/config/visitorTracking";
import type { VisitorTrackEvent } from "@/config/visitorTracking";
import { siteConfig } from "@/config/site.config";
import {
  getClientIp,
  invokeRecordVisitorEvents,
} from "@/lib/visitor/recordVisitorEventsServer";

function siteHostFromConfig(): string | undefined {
  try {
    return new URL(siteConfig.url).hostname
      .replace(/^www\./i, "")
      .toLowerCase();
  } catch {
    return undefined;
  }
}

type TrackRequestBody = {
  events?: VisitorTrackEvent[];
  locale?: string;
  referralCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  referrer?: string;
  siteHost?: string;
};

export async function POST(request: NextRequest) {
  const visitorId = request.cookies.get(VISITOR_ID_COOKIE)?.value;
  if (!visitorId) {
    return NextResponse.json(
      { ok: false, error: "Missing visitor cookie" },
      { status: 400 },
    );
  }

  let body: TrackRequestBody;
  try {
    // sendBeacon may post as text/plain (Firefox); accept JSON from any charset.
    const raw = await request.text();
    body = JSON.parse(raw) as TrackRequestBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400 },
    );
  }

  if (!Array.isArray(body.events) || body.events.length === 0) {
    return NextResponse.json(
      { ok: false, error: "events required" },
      { status: 400 },
    );
  }

  try {
    const mutationResult = await invokeRecordVisitorEvents({
      visitorId,
      ip: getClientIp(request),
      userAgent: request.headers.get("user-agent") ?? undefined,
      locale: body.locale,
      referralCode: body.referralCode,
      utmSource:
        body.utmSource ??
        request.cookies.get(VISITOR_UTM_COOKIES.source)?.value,
      utmMedium:
        body.utmMedium ??
        request.cookies.get(VISITOR_UTM_COOKIES.medium)?.value,
      utmCampaign:
        body.utmCampaign ??
        request.cookies.get(VISITOR_UTM_COOKIES.campaign)?.value,
      referrer: body.referrer,
      siteHost: body.siteHost || siteHostFromConfig(),
      events: body.events,
    });

    if (!mutationResult.ok) {
      return NextResponse.json(mutationResult, { status: 429 });
    }

    return NextResponse.json(mutationResult);
  } catch (error) {
    console.error("record visitor events failed:", error);
    return NextResponse.json(
      { ok: false, error: "Track failed" },
      { status: 500 },
    );
  }
}
