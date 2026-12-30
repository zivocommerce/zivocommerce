import {
  mergeTurnstilePublicConfig,
  type TurnstilePublicConfig,
} from "@/config/turnstile";

const CACHE_TTL_MS = 30_000;

let cachedConfig: TurnstilePublicConfig | null = null;
let cachedAt = 0;

export function invalidateTurnstileConfigCache() {
  cachedConfig = null;
  cachedAt = 0;
}

export async function fetchTurnstileConfig(): Promise<TurnstilePublicConfig> {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    const response = await fetch(
      "/api/gen3/checkout-config?provider=turnstile",
      { cache: "no-store" },
    );
    if (!response.ok) throw new Error("Turnstile configuration unavailable");
    const config: TurnstilePublicConfig = await response.json();
    cachedConfig = config;
    cachedAt = now;
    return cachedConfig;
  } catch (error) {
    console.error("Failed to load Turnstile config:", error);
    return mergeTurnstilePublicConfig({});
  }
}
