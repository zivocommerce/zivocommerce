"use client";

import { useTranslations } from "next-intl";

export type ShippingFeeBreakdownLine = {
  templateId: string;
  originLabel: string;
  optionName: string;
  fee: number;
};

export default function ShippingFeeBreakdown({
  groups,
  formatPrice,
  hideWhenSingle = false,
}: {
  groups: ShippingFeeBreakdownLine[];
  formatPrice: (amount: number) => string;
  hideWhenSingle?: boolean;
}) {
  const t = useTranslations("bill");
  if (groups.length === 0) return null;
  if (hideWhenSingle && groups.length < 2) return null;

  return (
    <>
      {groups.map((group) => (
        <div
          key={`${group.templateId}-${group.optionName}-${group.fee}`}
          className="zivo-recap-rank zivo-recap-rank-freight-cluster"
        >
          <span>
            {t("purchases.freightClusterRow", {
              origin: group.originLabel,
              method: group.optionName,
            })}
          </span>
          <span>
            {group.fee === 0
              ? t("settle.gratisFreight")
              : formatPrice(group.fee)}
          </span>
        </div>
      ))}
    </>
  );
}
