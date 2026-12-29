import { createHash, timingSafeEqual } from "node:crypto";

export const SETUP_BOOTSTRAP_SECRET_ENV = "GEN3_SETUP_BOOTSTRAP_SECRET";

export function readSetupBootstrapSecret(
  env: Record<string, string | undefined> = process.env,
): string | undefined {
  const value = env[SETUP_BOOTSTRAP_SECRET_ENV]?.trim();
  return value ? value : undefined;
}

export function setupBootstrapSecretMatches(
  provided: string,
  expected: string,
): boolean {
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}
