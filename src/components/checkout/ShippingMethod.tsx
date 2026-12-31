"use client";

import { useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Radio,
  RadioGroup,
  FormControlLabel,
} from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import Image from "next/image";
import { getCdnImageUrl, pickFirstImageKey } from "@/utils/cdn";
import {
  formatLocalizedRecord,
  localeToLang,
  resolveLocalizedFromLocale,
} from "@/i18n/locales";
import { formatMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";

type ShippingMethodOption = {
  optionIndex: number;
  name: string;
  fee: number;
  listFee?: number;
  estimatedDays: number;
};

export type ShippingMethodItem = {
  id: string;
  quantity: number;
  product: {
    name: unknown;
    imageKeys?: string[] | null;
  };
  variant: {
    attributes: unknown;
  };
};

export type ShippingMethodGroup = {
  templateId: string;
  originLabel: string;
  items: ShippingMethodItem[];
  options: ShippingMethodOption[];
  selectedIndex: number;
};

function feeLabel(
  fee: number,
  formatPrice: (amount: number) => string,
  freeLabel: string,
) {
  return fee === 0 ? freeLabel : formatPrice(fee);
}

function ShippingFee({
  fee,
  listFee,
  formatPrice,
  freeLabel,
}: {
  fee: number;
  listFee?: number;
  formatPrice: (amount: number) => string;
  freeLabel: string;
}) {
  const waived = fee === 0 && (listFee ?? 0) > 0;
  return (
    <>
      {waived ? (
        <s className="zivo-freight-was">{formatPrice(listFee ?? 0)}</s>
      ) : null}
      {feeLabel(fee, formatPrice, freeLabel)}
    </>
  );
}

function selectedOption(group: ShippingMethodGroup) {
  return (
    group.options.find(
      (option) => option.optionIndex === group.selectedIndex,
    ) ?? group.options[0]
  );
}

export default function ShippingMethod({
  groups,
  onSelect,
}: {
  groups: ShippingMethodGroup[];
  onSelect: (templateId: string, optionIndex: number) => void;
}) {
  const t = useTranslations("bill");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const { currency } = useStoreCommerce();
  const formatPrice = (amount: number) => formatMoney(amount, currency, locale);
  const freeLabel = t("settle.gratisFreight");
  const [open, setOpen] = useState(false);

  if (groups.length === 0) return null;

  const methodName = (
    group: ShippingMethodGroup,
    option: ShippingMethodOption | undefined,
  ) => {
    if (group.templateId === "no-template") {
      return t("settle.freightClusterSpare");
    }
    return option?.name || t("settle.freightClusterSpare");
  };

  const cards = groups.map((group) => (
    <section key={group.templateId} className="zivo-freight-cluster-tile">
      <h3 className="zivo-freight-cluster-headingtext">{group.originLabel}</h3>
      <ul className="zivo-freight-cluster-entries">
        {group.items.map((item) => {
          const productName =
            resolveLocalizedFromLocale(item.product.name, locale) ||
            t("bag.shelfitem");
          const variantText = formatLocalizedRecord(
            item.variant.attributes,
            lang,
          );
          const imageUrl = getCdnImageUrl(
            pickFirstImageKey(item.product.imageKeys),
            productName,
            { width: 96, height: 96 },
          );
          return (
            <li key={item.id} className="zivo-freight-cluster-entryitem">
              <Image
                src={imageUrl}
                alt={productName}
                width={48}
                height={48}
                className="zivo-freight-cluster-photo"
              />
              <div className="zivo-freight-cluster-entryitem-facts">
                <div className="zivo-freight-cluster-entryitem-titletext">
                  {productName}
                </div>
                {variantText ? (
                  <div className="zivo-freight-cluster-entryitem-optionvar">
                    {variantText}
                  </div>
                ) : null}
                <div className="zivo-freight-cluster-entryitem-units">
                  x{item.quantity}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {group.options.length <= 1 ? (
        <div className="zivo-freight-cluster-choiceitem zivo-flag-chosen zivo-flag-fixed">
          <div>
            <div className="zivo-freight-cluster-choiceitem-titletext">
              {methodName(group, group.options[0])}
            </div>
            <div className="zivo-freight-cluster-choiceitem-dayspan">
              {t("settle.approxDayspan", {
                days: group.options[0]?.estimatedDays ?? 7,
              })}
            </div>
          </div>
          <div className="zivo-freight-cluster-choiceitem-levy">
            <ShippingFee
              fee={group.options[0]?.fee ?? 0}
              listFee={group.options[0]?.listFee}
              formatPrice={formatPrice}
              freeLabel={freeLabel}
            />
          </div>
        </div>
      ) : (
        <RadioGroup
          className="zivo-freight-cluster-choiceitems"
          value={String(group.selectedIndex)}
          onChange={(event) =>
            onSelect(group.templateId, Number(event.target.value))
          }
        >
          {group.options.map((option) => (
            <FormControlLabel
              key={option.optionIndex}
              value={String(option.optionIndex)}
              control={<Radio size="small" />}
              className={
                option.optionIndex === group.selectedIndex
                  ? "zivo-freight-cluster-choiceitem zivo-flag-chosen"
                  : "zivo-freight-cluster-choiceitem"
              }
              label={
                <div className="zivo-freight-cluster-choiceitem-caption">
                  <div>
                    <div className="zivo-freight-cluster-choiceitem-titletext">
                      {methodName(group, option)}
                    </div>
                    <div className="zivo-freight-cluster-choiceitem-dayspan">
                      {t("settle.approxDayspan", {
                        days: option.estimatedDays,
                      })}
                    </div>
                  </div>
                  <div className="zivo-freight-cluster-choiceitem-levy">
                    <ShippingFee
                      fee={option.fee}
                      listFee={option.listFee}
                      formatPrice={formatPrice}
                      freeLabel={freeLabel}
                    />
                  </div>
                </div>
              }
            />
          ))}
        </RadioGroup>
      )}
    </section>
  ));

  return (
    <div className="zivo-settle-bandsec">
      <div className="zivo-bandsec-headingtext-encloser">
        <h2 className="zivo-bandsec-headingtext">{t("settle.freightWay")}</h2>
        <button
          type="button"
          className="zivo-freight-recap-revise"
          onClick={() => setOpen(true)}
        >
          {t("settle.freightFacts")}
        </button>
      </div>
      <ul className="zivo-freight-recap-roster">
        {groups.map((group) => {
          const option = selectedOption(group);
          return (
            <li key={group.templateId}>
              <button
                type="button"
                className="zivo-freight-recap-rank"
                onClick={() => setOpen(true)}
              >
                <span className="zivo-freight-recap-text">
                  <span className="zivo-freight-recap-source">
                    {group.originLabel}
                  </span>
                  <span className="zivo-freight-recap-way">
                    {methodName(group, option)}
                    {" · "}
                    {t("settle.approxDayspan", {
                      days: option?.estimatedDays ?? 7,
                    })}
                  </span>
                </span>
                <span className="zivo-freight-recap-levy">
                  <ShippingFee
                    fee={option?.fee ?? 0}
                    listFee={option?.listFee}
                    formatPrice={formatPrice}
                    freeLabel={freeLabel}
                  />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        className="zivo-sheet zivo-sheet--hearth zivo-freight-way-sheet"
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{t("settle.freightWay")}</DialogTitle>
        <DialogContent>
          <div className="zivo-freight-cluster-roster">{cards}</div>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setOpen(false)}>
            {t("settle.freightFactsFinished")}
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  );
}
