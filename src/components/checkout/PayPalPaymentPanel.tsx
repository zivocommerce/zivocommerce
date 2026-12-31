"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert, Button, CircularProgress } from "@mui/material";
import {
  PayPalButtons,
  PayPalScriptProvider,
  type ReactPayPalScriptOptions,
} from "@paypal/react-paypal-js";
import Loading from "@/components/common/Loading";
import { orderReturnPath } from "@/lib/checkout/guestOrderAccess";
import {
  gen3PaymentRequest,
  paymentOrderBody,
} from "@/lib/commerce/gen3PaymentClient";
import { formatMoney } from "@/utils/money";

const endpoint = "/api/gen3/payments/paypal/checkout";

export default function PayPalPaymentPanel({
  orderId,
  locale,
  amount,
  currency,
}: {
  orderId: string;
  locale: string;
  amount?: number;
  currency?: string;
}) {
  const t = useTranslations("bill");
  const router = useRouter();
  const [options, setOptions] = useState<ReactPayPalScriptOptions | null>(null);
  const [testMode, setTestMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState<
    "ready" | "capturing" | "checking" | "waiting"
  >("ready");
  const locked = useRef(false);
  const pendingKey = "paypal-confirming-" + orderId;
  const capturing = phase !== "ready";
  const [error, setError] = useState("");
  const failedLabel = t("settle.tenderWalletFault");

  useEffect(() => {
    if (phase !== "checking") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check(attempt: number) {
      const status = await gen3PaymentRequest(
        endpoint,
        { ...paymentOrderBody(orderId), checkOnly: true },
        "PUT",
        AbortSignal.timeout(6000),
      ).catch(() => null);
      if (!active) return;
      if (status?.received === true) {
        sessionStorage.removeItem(pendingKey);
        router.replace(orderReturnPath(locale, orderId, "paid=paypal"));
      } else if (status?.closed) {
        setPhase("waiting");
      } else if (attempt < 6) {
        timer = setTimeout(() => void check(attempt + 1), 2000);
      } else setPhase("waiting");
    }
    void check(0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [phase, orderId, locale, router, pendingKey]);

  useEffect(() => {
    let active = true;
    async function loadPayPalConfig() {
      try {
        if (sessionStorage.getItem(pendingKey)) {
          locked.current = true;
          setPhase("checking");
          return;
        }
        const status = await gen3PaymentRequest(
          endpoint,
          { ...paymentOrderBody(orderId), checkOnly: true },
          "PUT",
          AbortSignal.timeout(6000),
        );
        if (!active) return;
        if (status.closed) {
          router.replace(orderReturnPath(locale, orderId));
          return;
        }
        if (status.received) {
          router.replace(orderReturnPath(locale, orderId, "paid=paypal"));
          return;
        }
        const response = await fetch(
          "/api/gen3/checkout-config?provider=paypal",
          { cache: "no-store" },
        );
        if (!response.ok) throw new Error("PayPal configuration unavailable");
        const { live, clientId } = await response.json();
        if (!active) return;
        setTestMode(!live);
        if (!clientId) {
          setError(failedLabel);
          return;
        }
        setOptions({
          clientId,
          currency: (currency || "USD").toUpperCase(),
          intent: "capture",
          components: "buttons",
        });
      } catch {
        if (active) setError(failedLabel);
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadPayPalConfig();
    return () => {
      active = false;
    };
  }, [currency, failedLabel, orderId, locale, router, pendingKey]);

  if (capturing) {
    return (
      <div className="zivo-settle-bandsec">
        <div className="zivo-wallet-confirmation" role="status">
          {phase !== "waiting" && (
            <CircularProgress size={28} color="inherit" aria-hidden="true" />
          )}
          <h2 className="zivo-bandsec-headingtext">PayPal</h2>
          {typeof amount === "number" && currency && (
            <strong>{formatMoney(amount, currency)}</strong>
          )}
          <p>
            {t(
              phase === "waiting"
                ? "settle.tenderWalletPending"
                : "settle.tenderWalletHolding",
            )}
          </p>
          {phase === "waiting" && (
            <Button
              variant="outlined"
              color="inherit"
              onClick={() => setPhase("checking")}
            >
              {t("settle.tenderWalletCheck")}
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="zivo-settle-bandsec">
      <h2 className="zivo-bandsec-headingtext">
        {t("settle.tenderWalletHeading")}
      </h2>
      {testMode ? (
        <Alert severity="info" sx={{ mb: 2 }}>
          {t("settle.tenderWalletTrialPennant")}
        </Alert>
      ) : null}
      {typeof amount === "number" && currency ? (
        <p className="zivo-tendering-owed-sum">
          {t("settle.tenderWalletSum", {
            amount: formatMoney(amount, currency),
          })}
        </p>
      ) : null}
      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}
      {loading ? <Loading variant="inline" /> : null}
      {options ? (
        <PayPalScriptProvider options={options}>
          <div className="zivo-wallet-ctl-enclose">
            <PayPalButtons
              style={{ layout: "vertical", shape: "rect" }}
              createOrder={async () => {
                setError("");
                const created = await gen3PaymentRequest(
                  endpoint,
                  paymentOrderBody(orderId),
                );
                if (!created.id) throw new Error(t("settle.tenderWalletFault"));
                return created.id;
              }}
              onApprove={async (data) => {
                if (locked.current) return;
                locked.current = true;
                setPhase("capturing");
                setError("");
                sessionStorage.setItem(pendingKey, "1");
                const result = await gen3PaymentRequest(
                  endpoint,
                  { ...paymentOrderBody(orderId), paypalOrderId: data.orderID },
                  "PUT",
                  AbortSignal.timeout(20000),
                ).catch(() => null);
                if (result?.received === true) {
                  sessionStorage.removeItem(pendingKey);
                  router.replace(
                    orderReturnPath(locale, orderId, "paid=paypal"),
                  );
                } else if (result?.declined === true) {
                  sessionStorage.removeItem(pendingKey);
                  locked.current = false;
                  setPhase("ready");
                  setError(failedLabel);
                } else {
                  setPhase("checking");
                }
              }}
              onError={() => {
                if (!locked.current) setError(failedLabel);
              }}
            />
          </div>
        </PayPalScriptProvider>
      ) : null}
    </div>
  );
}
