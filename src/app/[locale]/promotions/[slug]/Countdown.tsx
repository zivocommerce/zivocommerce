"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export default function Countdown({ target }: { target: string }) {
  const router = useRouter();
  const t = useTranslations("frontend.offerPage");
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const deadline = Date.parse(target);
    const tick = () => {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(timer);
        router.refresh();
        return;
      }
      setSeconds(left);
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [target, router]);
  if (seconds === null) return null;
  const days = Math.floor(seconds / 86400);
  const time = [
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
  return (
    <span role="timer" style={{ fontVariantNumeric: "tabular-nums" }}>
      {days > 0 && days + t("days") + " "}
      {time}
    </span>
  );
}
