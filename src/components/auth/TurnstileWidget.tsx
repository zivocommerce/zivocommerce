"use client";

import { useLocale } from "next-intl";
import { localeToLang } from "@/i18n/localeRegistry";
import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

type TurnstileApi = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId?: string) => void;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    onloadTurnstileCallback?: () => void;
  }
}

export type TurnstileHandle = {
  reset: () => void;
};

const SCRIPT_ATTR = "data-turnstile-api";

type TurnstileWidgetProps = {
  siteKey: string;
  onToken: (token: string) => void;
};

export const TurnstileWidget = forwardRef<
  TurnstileHandle,
  TurnstileWidgetProps
>(function TurnstileWidget({ siteKey, onToken }, ref) {
  const lang = localeToLang(useLocale());
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useImperativeHandle(ref, () => ({
    reset() {
      onTokenRef.current("");
      const widgetId = widgetIdRef.current;
      if (widgetId && window.turnstile) {
        window.turnstile.reset(widgetId);
      }
    },
  }));

  useEffect(() => {
    let cancelled = false;

    const renderWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "light",
        language: lang === "zh" ? "zh-cn" : lang,
        action: "guest_checkout",
        callback: (token: string) => {
          if (!cancelled) onTokenRef.current(token);
        },
        "expired-callback": () => {
          if (!cancelled) onTokenRef.current("");
        },
        "error-callback": () => {
          if (!cancelled) onTokenRef.current("");
        },
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      window.onloadTurnstileCallback = () => {
        if (!cancelled) renderWidget();
      };
      if (!document.querySelector(`script[${SCRIPT_ATTR}]`)) {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onloadTurnstileCallback&render=explicit";
        script.async = true;
        script.defer = true;
        script.setAttribute(SCRIPT_ATTR, "true");
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      onTokenRef.current("");
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [siteKey, lang]);

  return <div ref={containerRef} style={{ marginTop: 12 }} />;
});
