"use client";

import { useEffect } from "react";
import {
  buildPageShareLink,
  isSamePageUrl,
  selectionLooksLikePageUrl,
} from "@/utils/referral";

/** When copying a page URL from the page (⌘+C / Ctrl+C), append ref if available. */
export function useReferralCopyEnhancer(referralCode: string | null) {
  useEffect(() => {
    if (!referralCode || typeof window === "undefined") return;

    const onCopy = (event: ClipboardEvent) => {
      const selection = window.getSelection()?.toString().trim();
      if (!selection) return;

      const pageUrl = window.location.href;
      if (!selectionLooksLikePageUrl(selection, pageUrl)) return;

      const sourceUrl = selection.includes("://") ? selection : pageUrl;
      const shareLink = buildPageShareLink(sourceUrl, referralCode);

      if (isSamePageUrl(shareLink, selection)) return;

      event.clipboardData?.setData("text/plain", shareLink);
      event.preventDefault();
    };

    document.addEventListener("copy", onCopy);
    return () => document.removeEventListener("copy", onCopy);
  }, [referralCode]);
}
