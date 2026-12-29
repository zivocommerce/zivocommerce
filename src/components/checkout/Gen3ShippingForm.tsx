"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Checkbox, FormControlLabel } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import EditOutlined from "@mui/icons-material/EditOutlined";
import CheckoutFault from "@/components/checkout/CheckoutFault";
import AddressDialog from "@/components/profile/AddressDialog";
import AddressListSkeleton from "@/components/user/skeleton/AddressListSkeleton";
import { getCountryName } from "@/config/countries";
import { isShippingCountryAllowed } from "@/config/shippingCountries";
import { localeToLang } from "@/i18n/locales";
import { formatAddressDisplay } from "@/lib/address/formatAddressDisplay";
import AddressFieldsGrid from "@/components/profile/AddressFieldsGrid";
import {
  EMPTY_ADDRESS_FORM,
  trimAddressForm,
  validateAddressForm,
  type AddressFieldErrors,
  type AddressFormField,
  type AddressFormValues,
} from "@/lib/address/validateAddressForm";
import {
  listGen3Addresses,
  saveGen3Address,
  type SavedAddress,
} from "@/lib/address/gen3Addresses";
import type { Gen3ShippingSelection } from "@/lib/commerce/gen3Checkout";
import { useAllowedShippingCountries } from "@/hooks/useAllowedShippingCountries";
import { pickCheckoutAddress } from "@/lib/shipping/pickCheckoutAddress";
import { fetchShippingTemplatesForVariants } from "@/lib/shipping/fetchVariantShippingTemplate";
import { readGen3ShippingSettings } from "@/lib/shipping/gen3Shipping";
import {
  resolveEffectiveAllowedCountries,
  sanitizeAllowedCountryCodes,
} from "@/config/shippingCountries";
import type { CheckoutItem } from "@/utils/checkoutHelper";
import { sumMoney } from "@/utils/money";
import {
  cartTemplatesCoverCountry,
  quoteCartShipping,
  type ShippingCartItem,
} from "@/utils/shippingCalculator";
import type { ShippingMethodGroup } from "@/components/checkout/ShippingMethod";

const ADDRESS_LIMIT = 18;

export type ShippingCheckoutDraft = {
  selection: Gen3ShippingSelection;
  groups: ShippingMethodGroup[];
  selectOption: (templateId: string, optionIndex: number) => void;
};

function savedToForm(address: SavedAddress): AddressFormValues {
  const next = { ...EMPTY_ADDRESS_FORM };
  for (const key of Object.keys(EMPTY_ADDRESS_FORM) as AddressFormField[]) {
    const value = address[key];
    if (typeof value === "string") next[key] = value;
  }
  return next;
}

function CheckoutAddressCard({
  address,
  selected,
  unshippable,
  unshippableLabel,
  lang,
  editLabel,
  onSelect,
  onEdit,
}: {
  address: SavedAddress;
  selected: boolean;
  unshippable?: boolean;
  unshippableLabel?: string;
  lang: string;
  editLabel: string;
  onSelect: (id: string) => void;
  onEdit: (address: SavedAddress) => void;
}) {
  const countryLabel = getCountryName(address.country || "", lang);
  const { street, locality, countryLine } = formatAddressDisplay(
    address,
    countryLabel,
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(address.id)}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect(address.id);
        }
      }}
      className={`zivo-settle-locus-tile${selected ? " zivo-flag-chosen" : ""}${unshippable ? " zivo-flag-nofreight" : ""}`}
    >
      <button
        type="button"
        className="zivo-settle-locus-revise"
        aria-label={editLabel}
        title={editLabel}
        onClick={(event) => {
          event.stopPropagation();
          onEdit(address);
        }}
      >
        <EditOutlined fontSize="inherit" />
      </button>
      {address.label ? (
        <span className="zivo-settle-locus-caption">{address.label}</span>
      ) : null}
      {street ? <div className="zivo-settle-locus-road">{street}</div> : null}
      <div className="zivo-settle-locus-area">
        {[locality, countryLine].filter(Boolean).join(" · ")}
      </div>
      <div className="zivo-settle-locus-reach">
        {[address.firstName, address.lastName].filter(Boolean).join(" ")}{" "}
        {address.phoneNumber}
      </div>
      {unshippable ? (
        <div className="zivo-settle-locus-span-fault">{unshippableLabel}</div>
      ) : null}
    </div>
  );
}

export default function Gen3ShippingForm({
  items,
  userId,
  embedded = false,
  showFaults = false,
  onDraft,
}: {
  items: CheckoutItem[];
  userId: string | null;
  embedded?: boolean;
  showFaults?: boolean;
  onDraft: (draft: ShippingCheckoutDraft | null) => void;
}) {
  const t = useTranslations("frontend");
  const bill = useTranslations("bill");
  const lang = localeToLang(useLocale());
  const { allowedCodes, loading: countriesLoading } =
    useAllowedShippingCountries();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [shippingItems, setShippingItems] = useState<
    Array<CheckoutItem & ShippingCartItem>
  >([]);
  const [shippingEnabled, setShippingEnabled] = useState(true);
  const [selectedId, setSelectedId] = useState("");
  const [billingId, setBillingId] = useState("");
  const [sameAsBilling, setSameAsBilling] = useState(true);
  const [showAllShipping, setShowAllShipping] = useState(false);
  const [showAllBilling, setShowAllBilling] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [options, setOptions] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [guestAddress, setGuestAddress] = useState(EMPTY_ADDRESS_FORM);
  const [guestBilling, setGuestBilling] = useState(EMPTY_ADDRESS_FORM);
  const guestMode = !userId;
  const onDraftRef = useRef(onDraft);
  onDraftRef.current = onDraft;

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError("");
    const physicalItems = items.filter(
      (item) => item.product.fulfillmentType === "PHYSICAL",
    );
    async function load() {
      const [settings, templates, saved] = await Promise.all([
        readGen3ShippingSettings(),
        fetchShippingTemplatesForVariants(
          physicalItems.map((item) => item.variantId),
        ),
        userId ? listGen3Addresses().catch(() => []) : Promise.resolve([]),
      ]);
      if (!current) return;
      const nextItems = physicalItems.map((item) => ({
        ...item,
        variant: {
          ...item.variant,
          shippingTemplate: templates.get(item.variantId)?.template,
        },
      }));
      const countries = resolveEffectiveAllowedCountries(
        sanitizeAllowedCountryCodes(settings.allowed_countries),
      );
      const shipping = pickCheckoutAddress(saved, {
        allowedCodes: countries,
        role: "shipping",
      });
      const billing = pickCheckoutAddress(saved, {
        preferredId: shipping?.id,
        allowedCodes: countries,
        role: "billing",
      });
      setShippingItems(nextItems);
      setShippingEnabled(settings.shipping_enabled);
      setAddresses(saved);
      setSelectedId(shipping?.id ?? "");
      setBillingId(billing?.id ?? "");
      setOptions({});
      setLoading(false);
    }
    void load().catch(() => {
      if (!current) return;
      setError("Could not load shipping options.");
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [items, userId]);

  const selected = addresses.find((address) => address.id === selectedId);
  const country = typeof selected?.country === "string" ? selected.country : "";
  const covered = Boolean(
    country && cartTemplatesCoverCountry(shippingItems, country),
  );
  const optionKey = JSON.stringify(options);

  useEffect(() => {
    if (!guestMode) return;
    const shipping = trimAddressForm(guestAddress);
    const shippingErrors = validateAddressForm(shipping, {
      allowedCountryCodes: allowedCodes ?? undefined,
    });
    const billing = sameAsBilling ? shipping : trimAddressForm(guestBilling);
    const billingErrors = sameAsBilling ? {} : validateAddressForm(billing);
    const guestCovered = Boolean(
      shipping.country &&
      cartTemplatesCoverCountry(shippingItems, shipping.country),
    );
    if (
      !shippingEnabled ||
      Object.keys(shippingErrors).length > 0 ||
      Object.keys(billingErrors).length > 0 ||
      !guestCovered
    ) {
      onDraftRef.current(null);
      return;
    }
    const nextQuote = quoteCartShipping(
      shippingItems,
      shipping.country,
      options,
    );
    const nextFee = sumMoney(
      ...nextQuote.groups.map(({ fee: groupFee }) => groupFee),
    );
    onDraftRef.current({
      selection: {
        address: shipping,
        billingAddress: billing,
        options,
        fee: nextFee,
      },
      groups: nextQuote.groups.map((group) => ({
        templateId: group.templateId,
        originLabel: group.templateName,
        selectedIndex: group.selectedIndex,
        options: group.options,
        items: group.items,
      })),
      selectOption: (templateId, optionIndex) =>
        setOptions((previous) => ({
          ...previous,
          [templateId]: optionIndex,
        })),
    });
  }, [
    allowedCodes,
    guestAddress,
    guestBilling,
    guestMode,
    options,
    sameAsBilling,
    shippingEnabled,
    shippingItems,
  ]);

  useEffect(() => {
    if (guestMode || !shippingEnabled || !selected || !covered) {
      if (!guestMode) onDraftRef.current(null);
      return;
    }
    const billingSource =
      sameAsBilling || !addresses.some((address) => address.id === billingId)
        ? selected
        : (addresses.find((address) => address.id === billingId) ?? selected);
    const nextQuote = quoteCartShipping(shippingItems, country, options);
    const nextFee = sumMoney(
      ...nextQuote.groups.map(({ fee: groupFee }) => groupFee),
    );
    const groups: ShippingMethodGroup[] = nextQuote.groups.map((group) => ({
      templateId: group.templateId,
      originLabel: group.templateName,
      selectedIndex: group.selectedIndex,
      options: group.options,
      items: group.items,
    }));
    onDraftRef.current({
      selection: {
        address: savedToForm(selected),
        billingAddress: savedToForm(billingSource),
        options,
        fee: nextFee,
      },
      groups,
      selectOption: (templateId, optionIndex) =>
        setOptions((previous) => ({
          ...previous,
          [templateId]: optionIndex,
        })),
    });
  }, [
    addresses,
    billingId,
    country,
    covered,
    guestMode,
    optionKey,
    options,
    sameAsBilling,
    selected,
    shippingEnabled,
    shippingItems,
  ]);

  async function reload(preferredShippingId?: string) {
    const saved = await listGen3Addresses();
    const shipping = pickCheckoutAddress(saved, {
      preferredId: preferredShippingId,
      allowedCodes,
      role: "shipping",
    });
    const billing = pickCheckoutAddress(saved, {
      preferredId: billingId || shipping?.id,
      allowedCodes,
      role: "billing",
    });
    setAddresses(saved);
    if (shipping) setSelectedId(shipping.id);
    if (billing) setBillingId(billing.id);
  }

  function openAdd() {
    if (addresses.length >= ADDRESS_LIMIT) {
      setError(t("persona.peakLociHit"));
      return;
    }
    setEditing(null);
    setDialogOpen(true);
  }

  const displayedShipping = showAllShipping ? addresses : addresses.slice(0, 3);
  const displayedBilling = showAllBilling ? addresses : addresses.slice(0, 3);
  const guestFieldErrors: AddressFieldErrors =
    showFaults || Object.values(guestAddress).some((value) => value.trim())
      ? validateAddressForm(trimAddressForm(guestAddress), {
          allowedCountryCodes: allowedCodes ?? undefined,
        })
      : {};
  const quoteCountry = guestMode ? guestAddress.country.trim() : country;
  const quoteCovered = guestMode
    ? Boolean(
        quoteCountry && cartTemplatesCoverCountry(shippingItems, quoteCountry),
      )
    : covered;
  const selectedUnshippable = Boolean(
    selected &&
    !countriesLoading &&
    !isShippingCountryAllowed(selected.country || "", allowedCodes),
  );
  const shippingFault = !showFaults
    ? ""
    : loading
      ? t("purchases.waiting")
      : !shippingEnabled || shippingItems.length === 0
        ? bill("settle.noneHandoffWays")
        : !guestMode && !selected
          ? bill("settle.freightLocusNeeded")
          : quoteCountry && !quoteCovered
            ? bill(
                selectedUnshippable
                  ? "settle.freightRegionUnPermitted"
                  : "settle.freightUnArrangedTowardRegion",
              )
            : "";

  const shippingBody = (
    <>
      {embedded ? (
        <h3
          className="zivo-bandsec-headingtext"
          style={{ fontSize: "1rem", marginBottom: "12px" }}
        >
          {bill("settle.freightLocus")}
        </h3>
      ) : (
        <h2
          className="zivo-bandsec-headingtext"
          style={{ marginBottom: "12px" }}
        >
          {bill("settle.freightLocus")}
        </h2>
      )}
      {guestMode ? (
        <>
          <AddressFieldsGrid
            idPrefix="zivo-visitorish-freight"
            values={guestAddress}
            onChange={setGuestAddress}
            errors={guestFieldErrors}
          />
          {shippingFault ? (
            <CheckoutFault>{shippingFault}</CheckoutFault>
          ) : quoteCountry && !quoteCovered ? (
            <p className="zivo-settle-locus-span-pennant" role="status">
              {bill("settle.freightUnArrangedTowardRegion")}
            </p>
          ) : null}
          <FormControlLabel
            control={
              <Checkbox
                checked={sameAsBilling}
                onChange={(event) => setSameAsBilling(event.target.checked)}
              />
            }
            label={bill("settle.identicalLikeInvoice")}
          />
        </>
      ) : loading ? (
        <>
          <AddressListSkeleton count={2} />
          {shippingFault ? (
            <CheckoutFault>{shippingFault}</CheckoutFault>
          ) : null}
        </>
      ) : addresses.length > 0 ? (
        <>
          <div className="zivo-settle-locus-mesh">
            {displayedShipping.map((address) => (
              <CheckoutAddressCard
                key={address.id}
                address={address}
                selected={selectedId === address.id}
                unshippable={
                  !countriesLoading &&
                  !isShippingCountryAllowed(address.country || "", allowedCodes)
                }
                unshippableLabel={bill("settle.locusBeyondHandoffZone")}
                lang={lang}
                editLabel={t("persona.reviseLocus")}
                onSelect={(id) => {
                  setSelectedId(id);
                  setOptions({});
                }}
                onEdit={(address) => {
                  setEditing(address);
                  setDialogOpen(true);
                }}
              />
            ))}
          </div>
          {shippingFault ? (
            <CheckoutFault>{shippingFault}</CheckoutFault>
          ) : null}
          {selectedUnshippable && !shippingFault ? (
            <p className="zivo-settle-locus-span-pennant" role="alert">
              {bill("settle.freightRegionUnPermitted")}
            </p>
          ) : null}
          {quoteCountry && !quoteCovered && !shippingFault ? (
            <p className="zivo-settle-locus-span-pennant" role="status">
              {bill("settle.freightUnArrangedTowardRegion")}
            </p>
          ) : null}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              marginTop: "12px",
              flexWrap: "wrap",
            }}
          >
            <FormControlLabel
              control={
                <Checkbox
                  checked={sameAsBilling}
                  onChange={(event) => setSameAsBilling(event.target.checked)}
                />
              }
              label={bill("settle.identicalLikeInvoice")}
            />
            {addresses.length > 3 ? (
              <Button
                size="small"
                onClick={() => setShowAllShipping((open) => !open)}
              >
                {showAllShipping
                  ? bill("settle.revealFewer")
                  : bill("settle.revealExtra")}
              </Button>
            ) : null}
            <Button
              variant="contained"
              size="small"
              startIcon={<AddIcon />}
              onClick={openAdd}
              disabled={addresses.length >= ADDRESS_LIMIT}
              className="zivo-insert-locus-standout"
            >
              {t("persona.putLocus")}
            </Button>
          </div>
        </>
      ) : (
        <div
          style={{
            padding: "2rem",
            textAlign: "center",
            color: "#666",
            border: `1px dashed ${shippingFault ? "#d32f2f" : "#ccc"}`,
            borderRadius: "4px",
          }}
        >
          {shippingFault ? (
            <CheckoutFault>{shippingFault}</CheckoutFault>
          ) : null}
          <div style={{ marginBottom: "8px" }}>{t("persona.noneLoci")}</div>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={openAdd}
            className="zivo-insert-locus-standout"
          >
            {t("persona.putLocus")}
          </Button>
        </div>
      )}
      {error ? (
        <p className="zivo-settle-locus-span-fault" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );

  return (
    <>
      {embedded ? (
        shippingBody
      ) : (
        <div className="zivo-settle-bandsec">{shippingBody}</div>
      )}
      {!sameAsBilling ? (
        <div className="zivo-settle-bandsec">
          <h2
            className="zivo-bandsec-headingtext"
            style={{ marginBottom: "12px" }}
          >
            {bill("settle.invoiceLocus")}
          </h2>
          {guestMode ? (
            <AddressFieldsGrid
              idPrefix="zivo-visitorish-invoice"
              values={guestBilling}
              onChange={setGuestBilling}
              errors={
                showFaults ||
                Object.values(guestBilling).some((value) => value.trim())
                  ? validateAddressForm(trimAddressForm(guestBilling))
                  : {}
              }
            />
          ) : addresses.length > 0 ? (
            <>
              <div className="zivo-settle-locus-mesh">
                {displayedBilling.map((address) => (
                  <CheckoutAddressCard
                    key={address.id}
                    address={address}
                    selected={billingId === address.id}
                    lang={lang}
                    editLabel={t("persona.reviseLocus")}
                    onSelect={setBillingId}
                    onEdit={(address) => {
                      setEditing(address);
                      setDialogOpen(true);
                    }}
                  />
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  marginTop: "12px",
                  flexWrap: "wrap",
                }}
              >
                {addresses.length > 3 ? (
                  <Button
                    size="small"
                    onClick={() => setShowAllBilling((open) => !open)}
                  >
                    {showAllBilling
                      ? bill("settle.revealFewer")
                      : bill("settle.revealExtra")}
                  </Button>
                ) : null}
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<AddIcon />}
                  onClick={openAdd}
                  className="zivo-insert-locus-standout"
                >
                  {t("persona.putLocus")}
                </Button>
              </div>
            </>
          ) : null}
        </div>
      ) : null}
      <AddressDialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setEditing(null);
          void reload(selectedId);
        }}
        address={editing}
        userId={userId}
        preferDefaults={addresses.length === 0}
        onSave={saveGen3Address}
      />
    </>
  );
}
