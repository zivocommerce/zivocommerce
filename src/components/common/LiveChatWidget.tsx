"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { isLiveChatExcludedPath, type LiveChatConfig } from "@/config/liveChat";
import { fetchLiveChatConfig } from "@/lib/liveChat/fetchLiveChatConfig";
import {
  hideLiveChatWidgets,
  showLiveChatWidgets,
  teardownLiveChatWidgets,
} from "@/lib/liveChat/widgetVisibility";
import liveChat from "../../../livechat.config.mjs";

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

  const initialized = useRef(false);
  const cleanup = useRef<unknown>(undefined);

  useEffect(() => {
    if (!config?.enabled) return;
    try {
      if (excluded) {
        if (initialized.current) {
          hideLiveChatWidgets();
          liveChat.setVisible(false);
        }
        return;
      }
      if (!initialized.current) {
        cleanup.current = liveChat.init();
        initialized.current = true;
      }
      showLiveChatWidgets();
      liveChat.setVisible(true);
    } catch (error) {
      console.error("Failed to update live chat:", error);
    }
  }, [config, excluded]);

  useEffect(
    () => () => {
      if (!initialized.current) return;
      initialized.current = false;
      try {
        if (typeof cleanup.current === "function") cleanup.current();
      } catch (error) {
        console.error("Failed to stop live chat:", error);
      } finally {
        teardownLiveChatWidgets();
      }
    },
    [],
  );

  return null;
}
