"use client";

import { Link } from "@/i18n/routing";
import { useTranslations } from "next-intl";

export type BreadcrumbNavItem = {
  label: string;
  path?: string;
};

type BreadcrumbNavProps = {
  locale?: string;
  items: BreadcrumbNavItem[];
};

export default function BreadcrumbNav({ items }: BreadcrumbNavProps) {
  const t = useTranslations("frontend");

  return (
    <nav className="zivo-trail" aria-label="Path">
      <Link href="/" className="zivo-trail-entryitem">
        {t("mast.start")}
      </Link>
      {items.map((item, index) => (
        <span key={index} className="zivo-trail-gapmark">
          <span className="zivo-trail-pointer">›</span>
          {item.path ? (
            <Link href={item.path} className="zivo-trail-entryitem">
              {item.label}
            </Link>
          ) : (
            <span className="zivo-trail-entryitem zivo-now">{item.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
