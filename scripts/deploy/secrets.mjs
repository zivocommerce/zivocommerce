import { readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { check, run } from "./aws.mjs";

const names = JSON.parse(
  readFileSync(
    new URL("../../src/config/secretNames.json", import.meta.url),
    "utf8",
  ),
);
export const groups = {
  "Stripe test": [
    names.stripeTestPublishableKey,
    names.stripeTestSecretKey,
    names.stripeTestWebhookSecret,
  ],
  "Stripe live": [
    names.stripeLivePublishableKey,
    names.stripeLiveSecretKey,
    names.stripeLiveWebhookSecret,
  ],
  "PayPal sandbox": [
    names.paypalTestClientId,
    names.paypalTestClientSecret,
    names.paypalTestWebhookId,
  ],
  "PayPal live": [
    names.paypalLiveClientId,
    names.paypalLiveClientSecret,
    names.paypalLiveWebhookId,
  ],
  "Email (SMTP and sender)": [
    names.smtpHost,
    names.smtpPort,
    names.smtpUsername,
    names.smtpPassword,
    names.emailFromAddress,
    names.emailFromName,
  ],
  "IMAP (uses SMTP login)": [names.imapHost, names.imapPort],
  Turnstile: [names.turnstileSiteKey, names.turnstileSecret],
  "Blog publishing": [names.blogApiToken],
};
const hints = {
  SMTP_PORT: "optional, default 465",
  IMAP_PORT: "optional, default 993",
  EMAIL_FROM_ADDRESS: "optional if username is an email",
  EMAIL_FROM_NAME: "optional",
  SMTP_PASSWORD: "app password",
  TURNSTILE_SITE_KEY: "public widget key",
};
export function selectNames(input) {
  const selected = new Set();
  for (const raw of input.trim().split(/[\s,]+/)) {
    const token = raw.toUpperCase();
    const group = Object.values(groups)[Number(token) - 1];
    if (token === "ALL")
      Object.values(groups)
        .flat()
        .forEach((k) => selected.add(k));
    else if (group) group.forEach((k) => selected.add(k));
    else if (Object.values(names).includes(token)) selected.add(token);
    else throw new Error("Unknown group or variable. No changes made.");
  }
  return [...selected];
}

export function validateValue(key, value) {
  if (/[\x00-\x1f\x7f]/.test(value)) return "Use a single line.";
  if (key.startsWith("STRIPE_")) {
    const mode = key.split("_")[1].toLowerCase();
    const prefix = key.endsWith("WEBHOOK_SECRET")
      ? "whsec_"
      : (key.endsWith("PUBLISHABLE_KEY") ? "pk_" : "sk_") + mode + "_";
    if (
      !value.startsWith(prefix) ||
      value.length === prefix.length ||
      /\s/.test(value)
    )
      return "Expected " + prefix + "…";
  }
  if (
    key.endsWith("_PORT") &&
    (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > 65535)
  )
    return "Use a port from 1 to 65535.";
  if (key.endsWith("_HOST") && !/^[a-z0-9.-]+$/i.test(value))
    return "Use a hostname without a protocol, path or port.";
  if (key === "EMAIL_FROM_ADDRESS" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))
    return "Use an email address.";
  if (key.endsWith("_CLIENT_ID") && !/^A[\w-]{49,}$/.test(value))
    return "Expected a PayPal REST Client ID.";
  return null;
}

export async function saveSecrets(target, changes, execute = run) {
  const done = [];
  for (const [key, value] of Object.entries(changes)) {
    try {
      await execute(
        "aws",
        ["amplifygen3", "var", "set", key, "--secret", ...target],
        { input: value },
      );
    } catch {
      throw new Error(
        "Failed to save " +
          key +
          ". No deployment started. Already saved: " +
          (done.join(", ") || "none") +
          ". Check AWS permissions and retry.",
      );
    }
    done.push(key);
    console.log("Saved", key);
  }
}

export function printStatus(vars) {
  console.log("\nAmplify Secrets (stored values, active after deployment)");
  let index = 0;
  for (const [label, keys] of Object.entries(groups)) {
    console.log("\n" + ++index + ". " + label);
    for (const key of keys)
      console.log(
        "   " + key.padEnd(34),
        vars[key]?.Type === "SENSITIVE"
          ? "set"
          : vars[key]
            ? "not secret"
            : "–",
      );
  }
}

export async function collectSecrets(vars) {
  check(
    process.stdin.isTTY && process.stdout.isTTY,
    "Use an interactive terminal or --check for status.",
  );
  let muted = false;
  const output = new Writable({
    write(chunk, _, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({
    input: process.stdin,
    output,
    terminal: true,
    historySize: 0,
  });
  const cancel = new AbortController();
  rl.on("SIGINT", () => cancel.abort());
  const ask = (prompt) => rl.question(prompt, { signal: cancel.signal });
  try {
    const selection = await ask(
      "\nGroup numbers or variable names, comma-separated (all / Enter to quit): ",
    );
    if (!selection.trim()) return null;
    const changes = {};
    console.log("Input is hidden. Press Enter to keep each current value.");
    for (const key of selectNames(selection)) {
      check(
        !vars[key]?.SourceIntegrationName,
        "Managed by an integration: " + key,
      );
      while (true) {
        process.stdout.write(
          key + (hints[key] ? " (" + hints[key] + ")" : "") + ": ",
        );
        muted = true;
        const value = (await ask("")).trim();
        muted = false;
        console.log();
        if (!value) break;
        const error = validateValue(key, value);
        if (error) {
          console.log(error);
          continue;
        }
        changes[key] = value;
        break;
      }
    }
    for (const mode of ["TEST", "LIVE"]) {
      const id = changes["PAYPAL_" + mode + "_CLIENT_ID"];
      check(
        !id || id !== changes["PAYPAL_" + mode + "_CLIENT_SECRET"],
        "PayPal Client ID and secret must differ.",
      );
    }
    return Object.keys(changes).length ? changes : null;
  } finally {
    rl.close();
    output.end();
  }
}
