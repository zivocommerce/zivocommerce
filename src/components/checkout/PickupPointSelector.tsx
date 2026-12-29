"use client";

import { FormControlLabel, Radio, RadioGroup, TextField } from "@mui/material";
import { useTranslations } from "next-intl";
import CheckoutFault from "@/components/checkout/CheckoutFault";
import { isValidAddressPhone } from "@/lib/address/validateAddressForm";
import {
  formatPickupPointAddress,
  type PickupPointSnapshot,
} from "@/config/pickup";

export type PickupContact = {
  firstName: string;
  lastName: string;
  phone: string;
};

interface PickupPointSelectorProps {
  points: PickupPointSnapshot[];
  selectedId: string;
  contact: PickupContact;
  onSelect: (id: string) => void;
  onContactChange: (contact: PickupContact) => void;
  /** When true, omit outer section wrapper/title (used inside FulfillmentSection). */
  embedded?: boolean;
  showFaults?: boolean;
}

export default function PickupPointSelector({
  points,
  selectedId,
  contact,
  onSelect,
  onContactChange,
  embedded = false,
  showFaults = false,
}: PickupPointSelectorProps) {
  const t = useTranslations("bill");
  const frontend = useTranslations("frontend");
  const fieldFault = (value: string, max: number, required = true) => {
    if (!showFaults) return undefined;
    const trimmed = value.trim();
    if (required && !trimmed) return frontend("persona.slotNeeded");
    if (trimmed.length > max)
      return frontend("persona.slotOverlyLengthy", { max });
    return undefined;
  };
  const firstNameFault = fieldFault(contact.firstName, 50);
  const lastNameFault = fieldFault(contact.lastName, 50, false);
  const phoneFault =
    fieldFault(contact.phone, 20) ??
    (showFaults && !isValidAddressPhone(contact.phone)
      ? frontend("persona.telBad")
      : undefined);
  const pointFault = showFaults && !points.some(({ id }) => id === selectedId);

  const body =
    points.length === 0 ? (
      showFaults ? (
        <CheckoutFault>{t("settle.noneCollectSpots")}</CheckoutFault>
      ) : (
        <p style={{ color: "#666" }}>{t("settle.noneCollectSpots")}</p>
      )
    ) : (
      <>
        {!embedded ? null : (
          <h3
            className="zivo-bandsec-headingtext"
            style={{ fontSize: "1rem", marginBottom: "8px" }}
          >
            {t("settle.collectSpot")}
          </h3>
        )}
        {pointFault ? (
          <CheckoutFault>{t("settle.pickCollectSpot")}</CheckoutFault>
        ) : (
          <p
            style={{ fontSize: "0.9rem", color: "#666", marginBottom: "12px" }}
          >
            {t("settle.pickCollectSpot")}
          </p>
        )}
        <RadioGroup
          value={selectedId}
          onChange={(e) => onSelect(e.target.value)}
        >
          {points.map((point) => (
            <FormControlLabel
              key={point.id}
              value={point.id}
              control={<Radio />}
              label={
                <div>
                  <div style={{ fontWeight: 500 }}>{point.name}</div>
                  <div style={{ fontSize: "0.85rem", color: "#666" }}>
                    {formatPickupPointAddress(point)}
                  </div>
                  {point.businessHours ? (
                    <div style={{ fontSize: "0.85rem", color: "#666" }}>
                      {t("settle.collectHourspan")}: {point.businessHours}
                    </div>
                  ) : null}
                  {point.instructions ? (
                    <div style={{ fontSize: "0.85rem", color: "#888" }}>
                      {point.instructions}
                    </div>
                  ) : null}
                </div>
              }
              sx={{ alignItems: "flex-start", mb: 1 }}
            />
          ))}
        </RadioGroup>

        <h3
          className="zivo-bandsec-headingtext"
          style={{ fontSize: "1rem", marginTop: "20px" }}
        >
          {t("settle.collectReach")}
        </h3>
        <p style={{ fontSize: "0.9rem", color: "#666", marginBottom: "12px" }}>
          {t("settle.collectReachCue")}
        </p>
        <div style={{ display: "grid", gap: "12px" }}>
          <TextField
            label={t("settle.leadTitletext") || "First name"}
            value={contact.firstName}
            error={Boolean(firstNameFault)}
            helperText={firstNameFault}
            onChange={(e) =>
              onContactChange({ ...contact, firstName: e.target.value })
            }
            required
            fullWidth
            size="small"
          />
          <TextField
            label={t("settle.finalTitletext") || "Last name"}
            value={contact.lastName}
            error={Boolean(lastNameFault)}
            helperText={lastNameFault}
            onChange={(e) =>
              onContactChange({ ...contact, lastName: e.target.value })
            }
            fullWidth
            size="small"
          />
          <TextField
            label={t("settle.tel") || "Phone"}
            value={contact.phone}
            error={Boolean(phoneFault)}
            helperText={phoneFault}
            onChange={(e) =>
              onContactChange({ ...contact, phone: e.target.value })
            }
            required
            fullWidth
            size="small"
          />
        </div>
      </>
    );

  if (embedded) return body;

  return (
    <div className="zivo-settle-bandsec">
      <h2 className="zivo-bandsec-headingtext">{t("settle.collectSpot")}</h2>
      {body}
    </div>
  );
}
