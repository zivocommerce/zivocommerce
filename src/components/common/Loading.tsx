"use client";

import { useTranslations } from "next-intl";
import CircularProgress from "@mui/material/CircularProgress";

export default function Loading({
  message,
  variant = "page",
}: {
  message?: string;
  variant?: "page" | "inline";
} = {}) {
  const t = useTranslations("frontend");
  const isInline = variant === "inline";

  return (
    <div
      className={`zivo-waitingload-holder${isInline ? " zivo-waitingload-holder--inrow" : ""}`}
      role="status"
    >
      <CircularProgress
        size={isInline ? 22 : 48}
        thickness={3.6}
        className={`zivo-waitingload-whirl${isInline ? " zivo-waitingload-whirl--inrow" : ""}`}
      />
      {isInline ? null : (
        <p className="zivo-waitingload-wording">
          {message || t("shared.waiting")}
        </p>
      )}
    </div>
  );
}
