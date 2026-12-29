"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  isLiveChatExcludedPath,
  validateLiveChatEmbedScript,
  type LiveChatConfig,
} from "@/config/liveChat";
import { fetchLiveChatConfig } from "@/lib/liveChat/fetchLiveChatConfig";
import {
  ensureLiveChatEmbedScript,
  hideLiveChatWidgets,
  showLiveChatWidgets,
  teardownLiveChatWidgets,
} from "@/lib/liveChat/injectEmbedScript";

export default function LiveChatWidget() {
  const pathname = usePathname();
  const excluded = isLiveChatExcludedPath(pathname);
  const [config, setConfig] = useState<LiveChatConfig | null>(null);

  useEffect(() => {
    let cancelled = false;

    void fetchLiveChatConfig().then((next) => {
      if (!cancelled) setConfig(next);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!config?.enabled || !config.embedScript) {
      hideLiveChatWidgets();
      return;
    }

    const validation = validateLiveChatEmbedScript(config.embedScript);
    if (!validation.ok) {
      console.warn("Live chat embed rejected:", validation.error);
      hideLiveChatWidgets();
      return;
    }
    if (validation.unknownHosts.length > 0) {
      console.warn(
        "Live chat embed uses hosts outside the usual chat platforms:",
        validation.unknownHosts.join(", "),
      );
    }

    if (excluded) {
      hideLiveChatWidgets();
      return;
    }

    ensureLiveChatEmbedScript(config.embedScript);
    showLiveChatWidgets();
  }, [config, excluded]);

  useEffect(() => () => teardownLiveChatWidgets(), []);

  return null;
}
