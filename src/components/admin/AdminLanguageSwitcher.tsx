"use client";

import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Box, Button } from "@mui/material";
import {
  ADMIN_UI_LANGS,
  type AdminUiLang,
  isAdminUiLang,
  setAdminUiLangCookie,
} from "@/lib/admin/adminUiLocale";

type Props = {
  /** Compact topbar control vs full settings panel. */
  variant?: "topbar" | "panel";
};

/** Fixed button labels — do not follow the active admin UI language. */
const LANG_LABEL: Record<AdminUiLang, string> = {
  zh: "简体中文",
  en: "English",
};

export default function AdminLanguageSwitcher({ variant = "topbar" }: Props) {
  const t = useTranslations("admin");
  const router = useRouter();
  const current = useLocale();
  const active: AdminUiLang = isAdminUiLang(current) ? current : "en";

  const switchTo = (lang: AdminUiLang) => {
    if (lang === active) return;
    setAdminUiLangCookie(lang);
    router.refresh();
  };

  if (variant === "panel") {
    return (
      <Box
        className="admin-lang-switcher admin-lang-switcher--panel"
        role="group"
        aria-label={t("language.label")}
        sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}
      >
        {ADMIN_UI_LANGS.map((lang) => (
          <Button
            key={lang}
            variant={active === lang ? "contained" : "outlined"}
            onClick={() => switchTo(lang)}
            aria-pressed={active === lang}
          >
            {LANG_LABEL[lang]}
          </Button>
        ))}
      </Box>
    );
  }

  return (
    <div
      className="admin-lang-switcher"
      role="group"
      aria-label={t("language.label")}
    >
      {ADMIN_UI_LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          className={`admin-topbar-btn admin-lang-btn${active === lang ? " is-active" : ""}`}
          onClick={() => switchTo(lang)}
          aria-pressed={active === lang}
        >
          {LANG_LABEL[lang]}
        </button>
      ))}
    </div>
  );
}
