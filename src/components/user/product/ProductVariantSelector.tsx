"use client";

import { resolveLocalizedRecord } from "@/i18n/locales";

type Variant = {
  id: string;
  sku: string;
  price: number;
  salePrice?: number;
  stock: number;
  attributes: Record<string, Record<string, string>>;
  imageKeys?: string[];
};

interface ProductVariantSelectorProps {
  variants: Variant[];
  hasVariants: boolean;
  selectedAttributes: Record<string, string>;
  onAttributeChange: (attributes: Record<string, string>) => void;
  language: string;
}

function variantAttrs(
  variant: Variant,
  language: string,
): Record<string, string> {
  return resolveLocalizedRecord(variant.attributes, language);
}

export default function ProductVariantSelector({
  variants,
  selectedAttributes,
  onAttributeChange,
  language,
}: ProductVariantSelectorProps) {
  if (variants.length <= 1) return null;

  const allAttributes: Record<string, Set<string>> = {};
  variants.forEach((v) => {
    Object.entries(variantAttrs(v, language)).forEach(([key, value]) => {
      if (!value) return;
      if (!allAttributes[key]) allAttributes[key] = new Set();
      allAttributes[key].add(value);
    });
  });

  const attributeKeys = Object.keys(allAttributes);

  // No distinguishable attributes — fall back to SKU buttons
  if (attributeKeys.length === 0) {
    return (
      <div className="zivo-shelf-optionvars">
        <div className="zivo-optionvar-cluster">
          <div className="zivo-optionvar-choiceitems">
            {variants.map((v) => {
              const isSelected = selectedAttributes.__variantId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`zivo-optionvar-choiceitem ${isSelected ? "zivo-chosen" : ""}`}
                  onClick={() => onAttributeChange({ __variantId: v.id })}
                >
                  {v.sku || v.id.slice(0, 8)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="zivo-shelf-optionvars">
      {attributeKeys.map((attrKey, index) => {
        const values = allAttributes[attrKey];

        return (
          <div key={attrKey} className="zivo-optionvar-cluster">
            <div className="zivo-optionvar-caption">{attrKey}:</div>
            <div className="zivo-optionvar-choiceitems">
              {Array.from(values).map((value) => {
                const isSelected = selectedAttributes[attrKey] === value;
                const isAvailable = variants.some((v) => {
                  const attrs = variantAttrs(v, language);
                  if (attrs[attrKey] !== value) return false;
                  for (let i = 0; i < index; i++) {
                    const prevKey = attributeKeys[i];
                    if (
                      selectedAttributes[prevKey] &&
                      attrs[prevKey] !== selectedAttributes[prevKey]
                    ) {
                      return false;
                    }
                  }
                  return true;
                });

                return (
                  <button
                    key={value}
                    type="button"
                    className={`zivo-optionvar-choiceitem ${isSelected ? "zivo-chosen" : ""} ${!isAvailable ? "zivo-locked" : ""}`}
                    disabled={!isAvailable}
                    onClick={() => {
                      const newSelected = {
                        ...selectedAttributes,
                        [attrKey]: value,
                      };
                      delete newSelected.__variantId;
                      onAttributeChange(newSelected);
                    }}
                  >
                    {value}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
