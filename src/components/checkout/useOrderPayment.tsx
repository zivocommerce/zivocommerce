"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  PAYMENT_CONFIG_KEYS as keys,
  PAYMENT_METHODS,
  type PaymentMethodId,
} from "@/config/paymentProviders";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { rememberPendingPaymentMethod } from "@/lib/commerce/gen3Checkout";
import { continuePaymentMethod } from "@/lib/payment/continuePayment";
import { getPaymentMethodDisplay } from "@/lib/payment/getPaymentMethodDisplay";

export function useOrderPayment(
  pendingId: string | undefined,
  method: string | null | undefined,
  onSaved: (method: PaymentMethodId) => void,
  guestToken?: string | null,
) {
  const t = useTranslations("bill");
  const [config, setConfig] = useState<Record<string, string>>();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const locked = useRef(false);
  const current = continuePaymentMethod(method);
  const display = getPaymentMethodDisplay(current);

  useEffect(() => {
    if (!pendingId) return;
    let active = true;
    async function load() {
      const { data, error } = await getGen3BrowserClient().rpc(
        "read_storefront_config",
        {
          requested_keys: [
            keys.mockEnabled,
            keys.stripeEnabled,
            keys.paypalEnabled,
            keys.stripeMode,
            keys.paypalMode,
          ],
        },
      );
      if (active && !error && data) setConfig(data as Record<string, string>);
    }
    // If config is unavailable, preserve the existing payment link.
    void load().catch(() => {});
    return () => {
      active = false;
    };
  }, [pendingId]);

  const options = PAYMENT_METHODS.filter(
    (id) => config?.[keys[`${id}Enabled`]] === "true",
  );
  const available = current && (!config || options.includes(current));
  async function change(next: PaymentMethodId) {
    if (
      !pendingId ||
      locked.current ||
      next === current ||
      !options.includes(next)
    )
      return;
    locked.current = true;
    setSaving(true);
    setFailed(false);
    try {
      const { data, error } = await rememberPendingPaymentMethod(
        getGen3BrowserClient(),
        pendingId,
        next,
        guestToken,
      );
      if (error || data !== true) setFailed(true);
      else onSaved(next);
    } catch {
      setFailed(true);
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  let field = display ? <>{t(display.labelKey)}</> : null;
  if (pendingId && config) {
    if (!options.length)
      field = <span role="status">{t("settle.tenderOffline")}</span>;
    else if (!available || options.length > 1) {
      field = (
        <span className="zivo-order-payment-choice">
          <select
            aria-label={t("settle.changePayment")}
            value={available ? current : ""}
            disabled={saving}
            onChange={(event) =>
              void change(event.target.value as PaymentMethodId)
            }
          >
            {!available && (
              <option value="" disabled>
                {t("settle.changePayment")}
              </option>
            )}
            {options.map((id) => {
              const label =
                id === "stripe" && config[keys.stripeMode] !== "live"
                  ? "settle.tenderTrialStripe"
                  : id === "paypal" && config[keys.paypalMode] !== "live"
                    ? "settle.tenderTrialPaypal"
                    : getPaymentMethodDisplay(id)!.labelKey;
              return (
                <option key={id} value={id}>
                  {t(label)}
                </option>
              );
            })}
          </select>
          {saving && <span role="status">{t("purchases.waiting")}</span>}
          {failed && <span role="alert">{t("settle.tenderReviseFault")}</span>}
        </span>
      );
    }
  }
  return { field, canPay: Boolean(pendingId && available && !saving) };
}
