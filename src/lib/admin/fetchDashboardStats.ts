import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { AdminOrderRow } from "./gen3Orders";

export type Period = 7 | 30 | 90;
export type Metrics = {
  revenue: number;
  orders: number;
  paid: number;
  visitors: number;
};
export type DashboardStats = {
  currency: string;
  timezone: string;
  current: Metrics;
  previous: Metrics;
  series: { day: string; amount: number }[];
  fulfill: number;
  returns: number;
  tickets: number;
  low: { slug: string; name: Record<string, string>; stock: number }[];
  recent: Pick<
    AdminOrderRow,
    | "id"
    | "order_number"
    | "created_at"
    | "status"
    | "fulfillment_status"
    | "currency"
    | "total"
  >[];
};

export function conversion(metrics: Metrics) {
  return metrics.visitors ? (metrics.paid / metrics.visitors) * 100 : null;
}
export function difference(
  value: number | null,
  previous: number | null,
  points = false,
) {
  if (value === null || previous === null) return null;
  if (!points && previous === 0) return value === 0 ? 0 : "new";
  return points ? value - previous : ((value - previous) / previous) * 100;
}

export async function fetchDashboardStats(
  days: Period,
): Promise<DashboardStats> {
  const { data, error } = await getGen3BrowserClient().rpc(
    "admin_store_overview",
    { period_days: days },
  );
  if (error) throw error;
  const s = data as DashboardStats;
  if (
    !s ||
    !s.currency ||
    !s.timezone ||
    !Array.isArray(s.series) ||
    s.series.length !== days ||
    !s.series.every(
      (p) => typeof p.day === "string" && Number.isFinite(p.amount),
    ) ||
    !Array.isArray(s.low) ||
    !Array.isArray(s.recent) ||
    ![
      s.fulfill,
      s.returns,
      s.tickets,
      ...[s.current, s.previous].flatMap((m) => [
        m?.revenue,
        m?.orders,
        m?.paid,
        m?.visitors,
      ]),
    ].every(Number.isFinite)
  )
    throw new Error("Invalid dashboard statistics");
  return s;
}
