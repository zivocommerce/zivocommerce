"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { usePathname, useRouter } from "@/i18n/routing";
import { suggestStorefrontLocale } from "@/i18n/locale-detection";
import { getLocaleDefinition, localeToLang } from "@/i18n/localeRegistry";
import { getShopMessages } from "@/i18n/frontendMessageCatalog";
import { useEnabledLocales } from "@/components/EnabledLocalesProvider";

const DISMISS_KEY = "zivo-region-hint-hid";

type SuggestCopy = {
  message: string;
  switchLabel: string;
  stay: string;
};

function fillLanguage(template: string, languageName: string): string {
  return template.replace(/\{language\}/g, () => languageName);
}

function readSuggestCopy(
  locale: string,
  languageName: string,
): SuggestCopy | null {
  const shop = getShopMessages(localeToLang(locale)) as {
    tongue?: {
      offerhint?: { note?: string; toggle?: string; remain?: string };
    };
  };
  const suggest = shop.tongue?.offerhint;
  if (!suggest?.note || !suggest.toggle || !suggest.remain) return null;
  return {
    message: fillLanguage(suggest.note, languageName),
    switchLabel: fillLanguage(suggest.toggle, languageName),
    stay: fillLanguage(suggest.remain, languageName),
  };
}

function readDismissedLocale(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

export default function LocaleSuggestBanner() {
  const current = useLocale();
  const enabled = useEnabledLocales();
  const router = useRouter();
  const pathname = usePathname();
  const [suggested, setSuggested] = useState<string | null>(null);
  const bannerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tags = navigator.languages?.length
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
    const next = suggestStorefrontLocale(tags, current, enabled);
    if (
      !next ||
      enabled.length <= 1 ||
      !enabled.includes(next) ||
      readDismissedLocale() === next
    ) {
      setSuggested(null);
      return;
    }
    setSuggested(next);
  }, [current, enabled]);

  useEffect(() => {
    const banner = bannerRef.current;
    const layout = banner?.closest<HTMLElement>(".zivo-shell");
    if (!banner || !layout) return;
    const sync = () =>
      layout.style.setProperty(
        "--zivo-region-hint-tall",
        `${banner.offsetHeight}px`,
      );
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(banner);
    return () => {
      observer.disconnect();
      layout.style.removeProperty("--zivo-region-hint-tall");
    };
  }, [suggested]);

  if (!suggested || enabled.length <= 1 || !enabled.includes(suggested)) {
    return null;
  }

  const languageName = getLocaleDefinition(suggested)?.name ?? suggested;
  const copy = readSuggestCopy(suggested, languageName);
  if (!copy) return null;

  const stay = () => {
    try {
      localStorage.setItem(DISMISS_KEY, suggested);
    } catch {
      // Private mode can block storage; hiding for this view is enough.
    }
    setSuggested(null);
  };

  return (
    <div
      ref={bannerRef}
      className="zivo-region-offerhint-pennant"
      role="region"
      aria-labelledby="zivo-region-offerhint-note"
    >
      <p
        id="zivo-region-offerhint-note"
        className="zivo-region-offerhint-pennant__note"
      >
        {copy.message}
      </p>
      <div className="zivo-region-offerhint-pennant__acts">
        <button
          type="button"
          className="zivo-region-offerhint-pennant__toggleui"
          onClick={() => router.replace(pathname, { locale: suggested })}
        >
          {copy.switchLabel}
        </button>
        <button
          type="button"
          className="zivo-region-offerhint-pennant__remain"
          onClick={stay}
        >
          {copy.stay}
        </button>
      </div>
    </div>
  );
}
