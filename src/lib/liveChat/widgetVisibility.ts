const LIVE_CHAT_SUPPRESS_STYLE_ID = "live-chat-suppress-style";

const CHAT_WIDGET_HIDE_CSS = `
  #tawkchat-container,
  #crisp-chatbox,
  .intercom-lightweight-app,
  #tidio-chat,
  #chatwoot_live_chat_widget {
    display: none !important;
    visibility: hidden !important;
    pointer-events: none !important;
  }
`;

export function setLiveChatWidgetsVisible(visible: boolean): void {
  if (typeof document === "undefined") return;

  const existing = document.getElementById(LIVE_CHAT_SUPPRESS_STYLE_ID);
  if (!visible) {
    if (!existing) {
      const style = document.createElement("style");
      style.id = LIVE_CHAT_SUPPRESS_STYLE_ID;
      style.textContent = CHAT_WIDGET_HIDE_CSS;
      document.head.appendChild(style);
    }

    const tawkApi = (
      window as Window & { Tawk_API?: { hideWidget?: () => void } }
    ).Tawk_API;
    tawkApi?.hideWidget?.();
    return;
  }

  existing?.remove();

  const tawkApi = (
    window as Window & { Tawk_API?: { showWidget?: () => void } }
  ).Tawk_API;
  tawkApi?.showWidget?.();
}

/** Hide widgets on sensitive pages without destroying the provider session. */
export function hideLiveChatWidgets(): void {
  setLiveChatWidgetsVisible(false);
}

/** Restore widgets after leaving sensitive pages. */
export function showLiveChatWidgets(): void {
  setLiveChatWidgetsVisible(true);
}

/** Fully remove widgets — use only when leaving the storefront (e.g. admin). */
export function teardownLiveChatWidgets(): void {
  if (typeof document === "undefined") return;

  hideLiveChatWidgets();

  for (const selector of [
    "#tawkchat-container",
    "#crisp-chatbox",
    "#tidio-chat",
    "#chatwoot_live_chat_widget",
    ".intercom-lightweight-app",
  ]) {
    document.querySelectorAll(selector).forEach((node) => node.remove());
  }

  const tawkApi = (
    window as Window & {
      Tawk_API?: { shutdown?: () => void; hideWidget?: () => void };
    }
  ).Tawk_API;
  tawkApi?.hideWidget?.();
  tawkApi?.shutdown?.();
}
