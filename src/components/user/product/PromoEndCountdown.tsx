"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  getPromoEndCountdownParts,
  toCoarsePromoCountdown,
  type CoarsePromoCountdown,
} from "@/lib/format/promoEndCountdown";

const PLACEHOLDER: CoarsePromoCountdown = {
  expired: false,
  unit: "hours",
  value: 0,
};

type PromoEndCountdownProps = {
  endsAt: string;
  /** Server-rendered countdown so the first paint matches hydration. */
  initial?: CoarsePromoCountdown;
  /** Visual density for home bar vs product/cart cards */
  variant?: "inline" | "block";
  onExpired?: () => void;
  className?: string;
};

function formatCoarseLabel(
  coarse: CoarsePromoCountdown,
  t: ReturnType<typeof useTranslations>,
): string {
  switch (coarse.unit) {
    case "days":
      return t("shelfitem.dealTimeremainDayspan", { value: coarse.value });
    case "hours":
      return t("shelfitem.dealTimeremainHourspan", { value: coarse.value });
    case "minutes":
      return t("shelfitem.dealTimeremainMinspan", { value: coarse.value });
    default:
      return t("shelfitem.dealTimeremainSecspan", { value: coarse.value });
  }
}

export default function PromoEndCountdown({
  endsAt,
  initial,
  variant = "inline",
  onExpired,
  className,
}: PromoEndCountdownProps) {
  const t = useTranslations("frontend");
  const [ready, setReady] = useState(Boolean(initial));
  const [coarse, setCoarse] = useState(initial ?? PLACEHOLDER);
  const expiredHandledRef = useRef(false);
  const onExpiredRef = useRef(onExpired);
  onExpiredRef.current = onExpired;

  useEffect(() => {
    expiredHandledRef.current = false;

    const tick = () => {
      const next = toCoarsePromoCountdown(getPromoEndCountdownParts(endsAt));
      setCoarse(next);
      if (next.expired && !expiredHandledRef.current) {
        expiredHandledRef.current = true;
        onExpiredRef.current?.();
      }
    };

    tick();
    setReady(true);
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);

  const rootClass = `zivo-deal-finish-timeremain zivo-deal-finish-timeremain--${variant === "block" ? "chunk" : "inline"}${className ? ` ${className}` : ""}`;

  if (!ready) {
    return (
      <span className={rootClass} suppressHydrationWarning>
        {t("shelfitem.dealTimeremainLeadin")}{" "}
        <span className="zivo-deal-finish-timeremain-figures">—</span>
      </span>
    );
  }

  if (coarse.expired) {
    return (
      <span className={`${rootClass} zivo-deal-finish-timeremain--lapsed`}>
        {t("shelfitem.dealTimeremainFinished")}
      </span>
    );
  }

  return (
    <span className={rootClass} aria-live="polite">
      {t("shelfitem.dealTimeremainLeadin")}{" "}
      <span
        className="zivo-deal-finish-timeremain-figures"
        suppressHydrationWarning
      >
        {formatCoarseLabel(coarse, t)}
      </span>
    </span>
  );
}
