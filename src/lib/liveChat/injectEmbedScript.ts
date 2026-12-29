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

let injectedScriptKey: string | null = null;
let removeInjectedScripts: (() => void) | null = null;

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

  removeInjectedScripts?.();
  removeInjectedScripts = null;
  injectedScriptKey = null;
}

export function ensureLiveChatEmbedScript(embedScript: string): void {
  if (injectedScriptKey === embedScript) return;

  removeInjectedScripts?.();
  removeInjectedScripts = injectEmbedScript(embedScript);
  injectedScriptKey = embedScript;
}

export function injectEmbedScript(embedScript: string): () => void {
  const appendedScripts: HTMLScriptElement[] = [];
  const parser = new DOMParser();
  const doc = parser.parseFromString(
    `<body>${embedScript}</body>`,
    "text/html",
  );
  const scriptNodes = [...doc.body.querySelectorAll("script")];

  if (scriptNodes.length === 0) {
    const script = document.createElement("script");
    script.textContent = embedScript.replace(/<\/?script[^>]*>/gi, "");
    document.body.appendChild(script);
    appendedScripts.push(script);
  } else {
    for (const node of scriptNodes) {
      const script = document.createElement("script");
      if (node.src) {
        script.src = node.src;
        script.async = true;
        const charset = node.getAttribute("charset");
        if (charset) script.charset = charset;
        const crossOrigin = node.getAttribute("crossorigin");
        if (crossOrigin) script.crossOrigin = crossOrigin;
      } else {
        script.textContent = node.textContent ?? "";
      }
      document.body.appendChild(script);
      appendedScripts.push(script);
    }
  }

  return () => {
    for (const script of appendedScripts) {
      script.remove();
    }
  };
}
