"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter, usePathname } from "@/i18n/routing";
import {
  Dialog,
  DialogTitle,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
} from "@mui/material";
import LanguageIcon from "@mui/icons-material/Language";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";

interface LanguageSwitcherProps {
  variant?: "default" | "drawer";
  size?: "small" | "default";
}

export default function LanguageSwitcher({
  variant = "default",
  size = "default",
}: LanguageSwitcherProps) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const languages = useEnabledLanguages();

  const currentLang =
    languages.find((l) => l.locale === locale) ?? languages[0];

  const handleChange = (nextLocale: string) => {
    router.replace(pathname, { locale: nextLocale });
    setOpen(false);
  };

  if (languages.length <= 1) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`zivo-tongue-toggler-kick-v2 zivo-tongue-toggler-kick--${variant === "drawer" ? "slideout" : "std"}${size === "small" ? " zivo-tongue-toggler-kick--tiny" : " zivo-tongue-toggler-kick--std"}${variant !== "drawer" ? " zivo-headrail-pillmark" : ""}`}
      >
        <LanguageIcon
          className="zivo-tongue-toggler-kick__glyphicon"
          sx={{ fontSize: size === "small" ? 14 : 16 }}
        />
        {currentLang.name}
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        className="zivo-sheet zivo-sheet--grained zivo-tongue-toggler-sheet"
      >
        <DialogTitle>{t("tongue.pickTongue")}</DialogTitle>
        <List sx={{ pt: 0 }}>
          {languages.map((lang) => (
            <ListItem key={lang.locale} disablePadding>
              <ListItemButton
                onClick={() => handleChange(lang.locale)}
                selected={locale === lang.locale}
              >
                <ListItemText primary={lang.name} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Dialog>
    </>
  );
}
