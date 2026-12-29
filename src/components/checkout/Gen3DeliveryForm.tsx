"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { FormControlLabel, Radio, RadioGroup } from "@mui/material";
import CheckoutFault from "./CheckoutFault";
import Gen3ShippingForm, {
  type ShippingCheckoutDraft,
} from "./Gen3ShippingForm";
import PickupPointSelector, { type PickupContact } from "./PickupPointSelector";
import { fetchActivePickupPoints } from "@/lib/pickup/fetchActivePickupPoints";
import {
  fetchDeliveryOptions,
  type DeliveryOptions,
} from "@/lib/pickup/fetchDeliveryOptions";
import { isValidAddressPhone } from "@/lib/address/validateAddressForm";
import type { PickupPointSnapshot } from "@/config/pickup";
import type { Gen3PickupSelection } from "@/lib/commerce/gen3Checkout";
import type { CheckoutItem } from "@/utils/checkoutHelper";

export type CheckoutDraft =
  | ({ type: "shipping" } & ShippingCheckoutDraft)
  | { type: "pickup"; selection: Gen3PickupSelection | null };

export default function Gen3DeliveryForm({
  items,
  userId,
  showFaults = false,
  onDraft,
}: {
  items: CheckoutItem[];
  userId: string | null;
  showFaults?: boolean;
  onDraft: (draft: CheckoutDraft | null) => void;
}) {
  const t = useTranslations("frontend");
  const bill = useTranslations("bill");
  const [options, setOptions] = useState<DeliveryOptions | null>(null);
  const [mode, setMode] = useState<"SHIPPING" | "PICKUP">("SHIPPING");
  const [points, setPoints] = useState<PickupPointSnapshot[]>([]);
  const [pointId, setPointId] = useState("");
  const [contact, setContact] = useState<PickupContact>({
    firstName: "",
    lastName: "",
    phone: "",
  });
  const [error, setError] = useState("");
  const onDraftRef = useRef(onDraft);
  onDraftRef.current = onDraft;

  useEffect(() => {
    let active = true;
    async function load() {
      const delivery = await fetchDeliveryOptions();
      const availablePoints = delivery.pickupEnabled
        ? await fetchActivePickupPoints()
        : [];
      if (!active) return;
      setOptions(delivery);
      setPoints(availablePoints);
      setMode(delivery.shippingEnabled ? "SHIPPING" : "PICKUP");
    }
    void load().catch(() => {
      if (active) setError("Could not load delivery options.");
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (mode !== "PICKUP") return;
    const cleaned = {
      firstName: contact.firstName.trim(),
      lastName: contact.lastName.trim(),
      phone: contact.phone.trim(),
    };
    const valid =
      points.some(({ id }) => id === pointId) &&
      Boolean(cleaned.firstName) &&
      cleaned.firstName.length <= 50 &&
      cleaned.lastName.length <= 50 &&
      cleaned.phone.length <= 20 &&
      isValidAddressPhone(cleaned.phone);
    onDraftRef.current({
      type: "pickup",
      selection: valid ? { pointId, contact: cleaned } : null,
    });
  }, [mode, pointId, contact, points]);

  if (!options) {
    const message = error || t("purchases.waiting");
    return showFaults ? (
      <CheckoutFault>{message}</CheckoutFault>
    ) : (
      <p role="status">{message}</p>
    );
  }
  if (!options.shippingEnabled && !options.pickupEnabled) {
    return (
      <div className="zivo-settle-bandsec">
        <h2 className="zivo-bandsec-headingtext">
          {bill("settle.handoffWay")}
        </h2>
        {showFaults ? (
          <CheckoutFault>{bill("settle.noneHandoffWays")}</CheckoutFault>
        ) : (
          <p role="status">{bill("settle.noneHandoffWays")}</p>
        )}
      </div>
    );
  }

  if (!options.pickupEnabled) {
    return (
      <Gen3ShippingForm
        items={items}
        userId={userId}
        showFaults={showFaults}
        onDraft={(draft) =>
          onDraftRef.current(draft ? { type: "shipping", ...draft } : null)
        }
      />
    );
  }

  return (
    <div className="zivo-settle-bandsec">
      <h2 className="zivo-bandsec-headingtext" style={{ marginBottom: "12px" }}>
        {bill("settle.handoffWay")}
      </h2>
      {options.shippingEnabled ? (
        <RadioGroup
          row
          value={mode}
          onChange={(event) => {
            const next = event.target.value as "SHIPPING" | "PICKUP";
            setMode(next);
            onDraft(null);
          }}
        >
          <FormControlLabel
            value="SHIPPING"
            control={<Radio />}
            label={bill("settle.handoffFreight")}
          />
          <FormControlLabel
            value="PICKUP"
            control={<Radio />}
            label={bill("settle.handoffCollect")}
          />
        </RadioGroup>
      ) : (
        <p style={{ fontSize: "0.9rem", color: "#666", marginBottom: "12px" }}>
          {bill("settle.collectSoleCue")}
        </p>
      )}
      {mode === "SHIPPING" ? (
        <Gen3ShippingForm
          embedded
          items={items}
          userId={userId}
          showFaults={showFaults}
          onDraft={(draft) =>
            onDraft(draft ? { type: "shipping", ...draft } : null)
          }
        />
      ) : (
        <>
          <PickupPointSelector
            embedded
            points={points}
            selectedId={pointId}
            contact={contact}
            onSelect={setPointId}
            onContactChange={setContact}
            showFaults={showFaults}
          />
          {error ? (
            <p className="zivo-settle-locus-span-fault" role="alert">
              {error}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
