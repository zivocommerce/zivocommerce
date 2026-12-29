"use client";

import { useId, useState } from "react";
import type { DashboardStats } from "@/lib/admin/fetchDashboardStats";
import styles from "./overview.module.css";

export default function RevenueChart({
  series,
  locale,
  currency,
  label,
}: {
  series: DashboardStats["series"];
  locale: string;
  currency: string;
  label: string;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const peak = Math.max(1, ...series.map((p) => p.amount));
  const base = 10 ** Math.floor(Math.log10(peak / 4));
  const step =
    ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((v) => v * base >= peak / 4) ??
      10) * base;
  const top = step * 4;
  const date = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
  const amount = new Intl.NumberFormat(locale, { style: "currency", currency });
  const tick = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: top >= 10000 ? "compact" : "standard",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const x = (i: number) => (100 * i) / (series.length - 1);
  const y = (i: number) => 100 - (100 * series[i].amount) / top;
  const points = series.map((_, i) => x(i) * 10 + "," + y(i) * 2).join(" ");
  const selected = active === null ? null : series[active];
  const labelAt = (i: number) =>
    date.format(new Date(series[i].day + "T00:00:00Z"));
  return (
    <div className={styles.chart}>
      <div className={styles.axis}>
        {[4, 3, 2, 1, 0].map((n) => (
          <span key={n}>{tick.format(n * step)}</span>
        ))}
      </div>
      <div
        className={styles.plot}
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setActive(
            Math.max(
              0,
              Math.min(
                series.length - 1,
                Math.round(
                  ((e.clientX - box.left) / box.width) * (series.length - 1),
                ),
              ),
            ),
          );
        }}
        onPointerLeave={() => setActive(null)}
      >
        {[0, 25, 50, 75, 100].map((n) => (
          <i key={n} style={{ top: n + "%" }} />
        ))}
        <svg
          viewBox="0 0 1000 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--admin-primary)"
                stopOpacity=".16"
              />
              <stop
                offset="100%"
                stopColor="var(--admin-primary)"
                stopOpacity=".02"
              />
            </linearGradient>
          </defs>
          <polygon
            points={"0,200 " + points + " 1000,200"}
            fill={"url(#" + id + ")"}
          />
          <polyline
            points={points}
            fill="none"
            stroke="var(--admin-primary)"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <input
          aria-label={label}
          type="range"
          min={0}
          max={series.length - 1}
          value={active ?? series.length - 1}
          aria-valuetext={
            labelAt(active ?? series.length - 1) +
            " · " +
            amount.format((selected ?? series[series.length - 1]).amount)
          }
          onFocus={() => setActive((v) => v ?? series.length - 1)}
          onBlur={() => setActive(null)}
          onChange={(e) => setActive(Number(e.target.value))}
        />
        {active !== null && selected && (
          <div className={styles.cursor} style={{ left: x(active) + "%" }}>
            <b style={{ top: y(active) + "%" }} />
            <div
              style={{
                transform:
                  x(active) > 65
                    ? "translateX(-100%)"
                    : x(active) < 35
                      ? "none"
                      : "translateX(-50%)",
              }}
            >
              {labelAt(active)}
              <strong>{amount.format(selected.amount)}</strong>
            </div>
          </div>
        )}
        <div className={styles.dates}>
          {Array.from({ length: 7 }, (_, n) => (
            <span key={n}>
              {labelAt(Math.round((n * (series.length - 1)) / 6))}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
