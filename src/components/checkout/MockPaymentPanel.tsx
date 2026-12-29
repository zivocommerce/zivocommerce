"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Button, CircularProgress } from "@mui/material";
import Loading from "@/components/common/Loading";
import { orderReturnPath } from "@/lib/checkout/guestOrderAccess";
import {
  gen3PaymentRequest,
  paymentOrderBody,
} from "@/lib/commerce/gen3PaymentClient";

type MockOrder = {
  status: string;
  currency: string;
  total: number;
} | null;

export default function MockPaymentPanel({
  orderId,
  locale,
  order,
}: {
  orderId: string;
  locale: string;
  order: MockOrder;
}) {
  const t = useTranslations("bill");
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const paid = order?.status === "PAID";

  async function confirm() {
    setSubmitting(true);
    setError("");
    try {
      await gen3PaymentRequest(
        "/api/gen3/payments/mock/complete",
        paymentOrderBody(orderId),
      );
      router.replace(orderReturnPath(locale, orderId));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setSubmitting(false);
    }
  }

  return (
    <div className="zivo-settle-bandsec">
      <h2 className="zivo-bandsec-headingtext">
        {t("settle.tenderSandboxHeading")}
      </h2>
      {!order ? <Loading variant="inline" /> : null}
      {order ? (
        <>
          <Alert severity="warning" sx={{ mb: 2 }}>
            {t("settle.tenderSandboxPennant")}
          </Alert>
          {error ? (
            <Alert severity="error" sx={{ mb: 2 }}>
              {error}
            </Alert>
          ) : null}
          <p className="zivo-tendering-owed-sum">
            {t("settle.tenderSandboxSum", {
              amount: order.total.toFixed(2),
              currency: order.currency,
            })}
          </p>
          {paid ? (
            <Alert severity="success">
              {t("settle.tenderSandboxPriorSettled")}
            </Alert>
          ) : (
            <Button
              variant="contained"
              className="zivo-spot-purchase-ctl zivo-tender-sandbox-affirm"
              disabled={submitting}
              onClick={() => void confirm()}
              startIcon={
                submitting ? (
                  <CircularProgress size={16} color="inherit" />
                ) : undefined
              }
            >
              {submitting
                ? t("settle.tenderSandboxFinishing")
                : t("settle.tenderSandboxAffirm")}
            </Button>
          )}
        </>
      ) : null}
    </div>
  );
}
