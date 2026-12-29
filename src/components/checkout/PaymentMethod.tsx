"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FormControl, MenuItem, TextField, Alert } from "@mui/material";
import type { PaymentMethodId } from "@/config/paymentProviders";
import CheckoutFault from "@/components/checkout/CheckoutFault";
import PaymentMethodIcon from "@/components/icons/PaymentMethodIcon";
import type { PaymentMethodDisplay } from "@/lib/payment/getPaymentMethodDisplay";

export type CheckoutPaymentSelection = PaymentMethodId;

interface PaymentMethodProps {
  method: CheckoutPaymentSelection;
  onMethodChange: (method: CheckoutPaymentSelection) => void;
  mockEnabled?: boolean;
  stripeEnabled?: boolean;
  paypalEnabled?: boolean;
  showTestHint?: boolean;
  showFaults?: boolean;
}

type PaymentOption = {
  id: PaymentMethodId;
  type: PaymentMethodDisplay["type"];
  labelKey: PaymentMethodDisplay["labelKey"];
};

function firstEnabled(flags: {
  mockEnabled: boolean;
  stripeEnabled: boolean;
  paypalEnabled: boolean;
}): PaymentMethodId | null {
  if (flags.mockEnabled) return "mock";
  if (flags.stripeEnabled) return "stripe";
  if (flags.paypalEnabled) return "paypal";
  return null;
}

export default function PaymentMethod({
  method,
  onMethodChange,
  mockEnabled = false,
  stripeEnabled = false,
  paypalEnabled = false,
  showTestHint = false,
  showFaults = false,
}: PaymentMethodProps) {
  const t = useTranslations("bill");
  const anyEnabled = mockEnabled || stripeEnabled || paypalEnabled;
  const [menuOpen, setMenuOpen] = useState(false);

  const options = useMemo<PaymentOption[]>(() => {
    const next: PaymentOption[] = [];
    if (mockEnabled) {
      next.push({
        id: "mock",
        type: "mock",
        labelKey: "settle.tenderSandbox",
      });
    }
    if (stripeEnabled) {
      next.push({
        id: "stripe",
        type: "stripe",
        labelKey: "settle.tenderTile",
      });
    }
    if (paypalEnabled) {
      next.push({
        id: "paypal",
        type: "paypal",
        labelKey: "settle.tenderWallet",
      });
    }
    return next;
  }, [mockEnabled, stripeEnabled, paypalEnabled]);

  useEffect(() => {
    const enabled =
      (method === "mock" && mockEnabled) ||
      (method === "stripe" && stripeEnabled) ||
      (method === "paypal" && paypalEnabled);
    if (!enabled) {
      const next = firstEnabled({
        mockEnabled,
        stripeEnabled,
        paypalEnabled,
      });
      if (next) onMethodChange(next);
    }
  }, [method, mockEnabled, stripeEnabled, paypalEnabled, onMethodChange]);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [menuOpen]);

  const renderChoice = (option: PaymentOption) => (
    <span className="zivo-tendering-way-pick">
      <span className="zivo-tendering-way-pick-titletext">
        {t(option.labelKey)}
      </span>
      <span className="zivo-tendering-way-pick-markimg">
        <PaymentMethodIcon type={option.type} size={18} />
      </span>
    </span>
  );

  return (
    <div className="zivo-settle-bandsec">
      <h2 className="zivo-bandsec-headingtext">
        {t("settle.tenderWay") || "Payment Method"}
      </h2>
      {!anyEnabled ? (
        showFaults ? (
          <CheckoutFault>{t("settle.tenderOffline")}</CheckoutFault>
        ) : (
          <p className="zivo-tendering-offline">{t("settle.tenderOffline")}</p>
        )
      ) : (
        <>
          {showTestHint ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t("settle.tenderTrialStateCue")}
            </Alert>
          ) : null}
          <FormControl fullWidth size="small">
            <TextField
              select
              className="zivo-tendering-way-choose"
              label={t("settle.tenderWay")}
              value={method}
              onChange={(e) =>
                onMethodChange(e.target.value as CheckoutPaymentSelection)
              }
              slotProps={{
                select: {
                  open: menuOpen,
                  onOpen: () => setMenuOpen(true),
                  onClose: () => setMenuOpen(false),
                  renderValue: (value) => {
                    const option = options.find((item) => item.id === value);
                    return option ? renderChoice(option) : "";
                  },
                  MenuProps: {
                    disableScrollLock: true,
                    disablePortal: true,
                  },
                },
              }}
            >
              {options.map((option) => (
                <MenuItem
                  key={option.id}
                  value={option.id}
                  className="zivo-tendering-way-choiceitem"
                >
                  {renderChoice(option)}
                </MenuItem>
              ))}
            </TextField>
          </FormControl>
        </>
      )}
    </div>
  );
}
