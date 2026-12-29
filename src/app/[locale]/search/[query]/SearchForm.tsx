"use client";

import { localizedPath } from "@/i18n/localizedPath";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { startNavigationProgress } from "@/utils/navigationProgress";

type SearchFormProps = {
  locale: string;
  initialQuery: string;
};

export default function SearchForm({ locale, initialQuery }: SearchFormProps) {
  const t = useTranslations("frontend");
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(initialQuery);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanQuery = searchInput.trim().replace(/\s+/g, " ");
    if (cleanQuery) {
      startNavigationProgress();
      router.push(
        localizedPath(locale, `/search/${encodeURIComponent(cleanQuery)}`),
      );
    }
  };

  return (
    <form className="zivo-find-sheetform" onSubmit={handleSearch}>
      <input
        type="text"
        className="zivo-find-entrybox"
        placeholder={t("find.typeinTerm")}
        value={searchInput}
        onChange={(e) => setSearchInput(e.target.value)}
      />
      <button type="submit" className="zivo-find-ctl">
        {t("shared.find")}
      </button>
    </form>
  );
}
