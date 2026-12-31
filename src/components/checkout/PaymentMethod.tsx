"use client";

import { useEffect, useId } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Alert } from "@mui/material";
import {
  PAYMENT_METHODS,
  type PaymentMethodId,
} from "@/config/paymentProviders";
import CheckoutFault from "@/components/checkout/CheckoutFault";
import PaymentMethodIcon from "@/components/icons/PaymentMethodIcon";
import { localeToLang } from "@/i18n/locales";
import { getPaymentMethodDisplay } from "@/lib/payment/getPaymentMethodDisplay";

export type CheckoutPaymentSelection = PaymentMethodId;

interface PaymentMethodProps {
  method: CheckoutPaymentSelection;
  onMethodChange: (method: CheckoutPaymentSelection) => void;
  mockEnabled?: boolean;
  stripeEnabled?: boolean;
  paypalEnabled?: boolean;
  stripeTest?: boolean;
  paypalTest?: boolean;
  showTestHint?: boolean;
  showFaults?: boolean;
}

function listLocale(locale: string) {
  const lang = localeToLang(locale);
  if (lang === "zh") return "zh-CN";
  if (lang === "ja") return "ja-JP";
  if (lang === "ko") return "ko-KR";
  return "en";
}

export default function PaymentMethod({
  method,
  onMethodChange,
  mockEnabled = false,
  stripeEnabled = false,
  paypalEnabled = false,
  stripeTest = false,
  paypalTest = false,
  showTestHint = false,
  showFaults = false,
}: PaymentMethodProps) {
  const t = useTranslations("bill");
  const locale = useLocale();
  const groupId = useId();
  const enabled = {
    mock: mockEnabled,
    stripe: stripeEnabled,
    paypal: paypalEnabled,
  };
  const options = PAYMENT_METHODS.filter((id) => enabled[id]);
  const selected = options.includes(method) ? method : options[0];
  const testMethods = [
    mockEnabled ? t("settle.tenderTrialMock") : null,
    stripeEnabled && stripeTest ? t("settle.tenderTrialStripe") : null,
    paypalEnabled && paypalTest ? t("settle.tenderTrialPaypal") : null,
  ].filter((label): label is string => Boolean(label));

  useEffect(() => {
    if (selected && selected !== method) onMethodChange(selected);
  }, [selected, method, onMethodChange]);

  return (
    <div className="zivo-settle-bandsec">
      <h2 id={groupId} className="zivo-bandsec-headingtext">
        {t("settle.tenderWay") || "Payment Method"}
      </h2>
      {!options.length ? (
        showFaults ? (
          <CheckoutFault>{t("settle.tenderOffline")}</CheckoutFault>
        ) : (
          <p className="zivo-tendering-offline">{t("settle.tenderOffline")}</p>
        )
      ) : (
        <>
          {showTestHint && testMethods.length ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t("settle.tenderTrialStateCue", {
                methods: new Intl.ListFormat(listLocale(locale), {
                  style: "long",
                  type: "conjunction",
                }).format(testMethods),
              })}
            </Alert>
          ) : null}
          <div
            role="radiogroup"
            aria-labelledby={groupId}
            className="zivo-tendering-way-choose"
          >
            {options.map((id) => {
              const option = getPaymentMethodDisplay(id);
              if (!option) return null;
              return (
                <label key={id} className="zivo-tendering-way-pick">
                  <input
                    type="radio"
                    name={groupId}
                    value={id}
                    checked={selected === id}
                    onChange={() => onMethodChange(id)}
                  />
                  <span className="zivo-tendering-way-pick-titletext">
                    {t(option.labelKey)}
                  </span>
                  <span
                    className="zivo-tendering-way-pick-markimg"
                    aria-hidden="true"
                  >
                    <PaymentMethodIcon type={option.type} size={18} />
                  </span>
                </label>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
