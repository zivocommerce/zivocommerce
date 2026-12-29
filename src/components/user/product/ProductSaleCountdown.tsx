"use client";

import { useEffect, useState, useRef } from "react";
import { useTranslations } from "next-intl";
import {
  getSaleCountdownParts,
  padCountdownUnit,
  type SaleCountdownParts,
} from "@/lib/format/saleCountdown";

const PLACEHOLDER: SaleCountdownParts = {
  expired: false,
  totalMs: 0,
  days: 0,
  hours: 0,
  minutes: 0,
  seconds: 0,
};

type ProductSaleCountdownProps = {
  saleStartAt: string;
  saleStartAtLabel?: string | null;
  variant?: "detail" | "compact";
  translationNamespace?: "frontend" | "bill";
  translationPrefix?: string;
  onExpired?: () => void;
  className?: string;
};

function CountdownUnit({
  value,
  label,
  show,
  compact,
}: {
  value: string;
  label: string;
  show: boolean;
  compact: boolean;
}) {
  if (!show) return null;

  return (
    <div
      className={`zivo-markdown-timeremain-pieceunit${compact ? " zivo-markdown-timeremain-pieceunit--tight" : ""}`}
    >
      <span className="zivo-markdown-timeremain-datum" suppressHydrationWarning>
        {value}
      </span>
      <span className="zivo-markdown-timeremain-caption">{label}</span>
    </div>
  );
}

export default function ProductSaleCountdown({
  saleStartAt,
  saleStartAtLabel,
  variant = "detail",
  translationNamespace = "frontend",
  translationPrefix = "product",
  onExpired,
  className,
}: ProductSaleCountdownProps) {
  const t = useTranslations(translationNamespace);
  const compact = variant === "compact";
  const key = (suffix: string) => `${translationPrefix}.${suffix}`;

  const [mounted, setMounted] = useState(false);
  const [parts, setParts] = useState(PLACEHOLDER);
  const expiredHandledRef = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const tick = () => setParts(getSaleCountdownParts(saleStartAt));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [mounted, saleStartAt]);

  useEffect(() => {
    if (mounted && parts.expired && !expiredHandledRef.current) {
      expiredHandledRef.current = true;
      onExpired?.();
    }
  }, [mounted, parts.expired, onExpired]);

  const display = mounted ? parts : PLACEHOLDER;
  const placeholder = "--";
  const showDays = !mounted || display.days > 0;

  const dayValue = mounted ? padCountdownUnit(display.days) : placeholder;
  const hourValue = mounted ? padCountdownUnit(display.hours) : placeholder;
  const minuteValue = mounted ? padCountdownUnit(display.minutes) : placeholder;
  const secondValue = mounted ? padCountdownUnit(display.seconds) : placeholder;

  if (mounted && parts.expired) {
    return (
      <div
        className={`zivo-markdown-timeremain zivo-markdown-timeremain-lapsed${compact ? " zivo-markdown-timeremain-tight" : ""}${className ? ` ${className}` : ""}`}
      >
        <p className="zivo-markdown-timeremain-headingtext">
          {t(key("saleOpeningNow"))}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`zivo-markdown-timeremain${compact ? " zivo-markdown-timeremain-tight" : ""}${className ? ` ${className}` : ""}`}
      role="timer"
      aria-live="polite"
    >
      <p className="zivo-markdown-timeremain-headingtext">
        {t(key("saleCountdownTitle"))}
      </p>
      <div className="zivo-markdown-timeremain-clock">
        <CountdownUnit
          value={dayValue}
          label={t(key("saleCountdownDays"))}
          show={showDays}
          compact={compact}
        />
        {showDays && (
          <span className="zivo-markdown-timeremain-gapmark">:</span>
        )}
        <CountdownUnit
          value={hourValue}
          label={t(key("saleCountdownHours"))}
          show
          compact={compact}
        />
        <span className="zivo-markdown-timeremain-gapmark">:</span>
        <CountdownUnit
          value={minuteValue}
          label={t(key("saleCountdownMinutes"))}
          show
          compact={compact}
        />
        <span className="zivo-markdown-timeremain-gapmark">:</span>
        <CountdownUnit
          value={secondValue}
          label={t(key("saleCountdownSeconds"))}
          show
          compact={compact}
        />
      </div>
      {!compact && saleStartAtLabel && (
        <p className="zivo-markdown-timeremain-on">
          {t(key("saleCountdownAt"), { time: saleStartAtLabel })}
        </p>
      )}
    </div>
  );
}
