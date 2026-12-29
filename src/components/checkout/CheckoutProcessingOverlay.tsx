"use client";

import { useTranslations } from "next-intl";
import CircularProgress from "@mui/material/CircularProgress";

export default function CheckoutProcessingOverlay() {
  const t = useTranslations("bill");

  return (
    <div
      className="zivo-settle-working-veil"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zivo-settle-working-headingtext"
      aria-describedby="zivo-settle-working-cue"
    >
      <div className="zivo-settle-working-tile">
        <div className="zivo-settle-working-highlight" aria-hidden="true" />

        <div className="zivo-settle-working-whirl-enclose" aria-hidden="true">
          <CircularProgress
            size={52}
            thickness={3.6}
            className="zivo-settle-working-whirl-glyphicon"
          />
        </div>

        <p
          id="zivo-settle-working-headingtext"
          className="zivo-settle-working-headingtext"
        >
          {t("settle.makingPurchase")}
        </p>
        <p id="zivo-settle-working-cue" className="zivo-settle-working-cue">
          {t("settle.workingCue")}
        </p>
      </div>
    </div>
  );
}
