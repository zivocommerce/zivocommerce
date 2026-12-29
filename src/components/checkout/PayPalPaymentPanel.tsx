"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert } from "@mui/material";
import {
  PayPalButtons,
  PayPalScriptProvider,
  type ReactPayPalScriptOptions,
} from "@paypal/react-paypal-js";
import Loading from "@/components/common/Loading";
import { PAYMENT_CONFIG_KEYS } from "@/config/paymentProviders";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { orderReturnPath } from "@/lib/checkout/guestOrderAccess";
import {
  gen3PaymentRequest,
  paymentOrderBody,
} from "@/lib/commerce/gen3PaymentClient";
import { formatMoney } from "@/utils/money";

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
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");
  const failedLabel = t("settle.tenderWalletFault");

  useEffect(() => {
    let active = true;
    async function loadPayPalConfig() {
      try {
        const { data, error: configError } = await getGen3BrowserClient().rpc(
          "read_storefront_config",
          {
            requested_keys: [
              PAYMENT_CONFIG_KEYS.paypalMode,
              PAYMENT_CONFIG_KEYS.paypalTestClientId,
              PAYMENT_CONFIG_KEYS.paypalLiveClientId,
            ],
          },
        );
        if (!active) return;
        if (configError) {
          setError(failedLabel);
          return;
        }
        const values = (data ?? {}) as Record<string, string>;
        const live = values[PAYMENT_CONFIG_KEYS.paypalMode] === "live";
        const clientId = (
          live
            ? values[PAYMENT_CONFIG_KEYS.paypalLiveClientId]
            : values[PAYMENT_CONFIG_KEYS.paypalTestClientId]
        )?.trim();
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
  }, [currency, failedLabel]);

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
            {capturing ? (
              <p>{t("settle.tenderWalletHolding")}</p>
            ) : (
              <PayPalButtons
                style={{ layout: "vertical", shape: "rect" }}
                disabled={capturing}
                createOrder={async () => {
                  setError("");
                  const created = await gen3PaymentRequest(
                    "/api/gen3/payments/paypal/checkout",
                    paymentOrderBody(orderId),
                  );
                  if (!created.id)
                    throw new Error(t("settle.tenderWalletFault"));
                  return created.id;
                }}
                onApprove={async (data) => {
                  setCapturing(true);
                  setError("");
                  try {
                    await gen3PaymentRequest(
                      "/api/gen3/payments/paypal/checkout",
                      {
                        ...paymentOrderBody(orderId),
                        paypalOrderId: data.orderID,
                      },
                      "PUT",
                    );
                    router.replace(
                      orderReturnPath(locale, orderId, "paid=paypal"),
                    );
                  } catch (caught) {
                    setError(
                      caught instanceof Error
                        ? caught.message
                        : t("settle.tenderWalletFault"),
                    );
                    setCapturing(false);
                  }
                }}
                onError={() => setError(t("settle.tenderWalletFault"))}
              />
            )}
          </div>
        </PayPalScriptProvider>
      ) : null}
    </div>
  );
}
