import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const SECRET_KEY = "GEN3_SETUP_BOOTSTRAP_SECRET";
const ENV_FILE = resolve(process.cwd(), ".env.local");

function usage(): never {
  console.error(`Usage:
  npm run setup:admin-key
  npm run setup:admin-key -- --env preview

Generate an install secret before the first administrator is created.
Local runs write ${SECRET_KEY} to .env.local.
Cloud runs store it as an Amplify secret; redeploy afterwards.
Enter the printed secret on /setup. Do not commit it or put it in a public README.`);
  process.exit(1);
}

function generateSecret(): string {
  return randomBytes(32).toString("base64url");
}

function upsertEnvFile(secret: string) {
  const line = `${SECRET_KEY}=${secret}`;
  const current = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, "utf8") : "";
  const next = current.match(new RegExp(`^${SECRET_KEY}=.*$`, "m"))
    ? current.replace(new RegExp(`^${SECRET_KEY}=.*$`, "m"), line)
    : `${current.replace(/\s*$/, "")}${current.trim() ? "\n" : ""}${line}\n`;
  writeFileSync(ENV_FILE, next.endsWith("\n") ? next : `${next}\n`, {
    mode: 0o600,
  });
}

function setCloudSecret(secret: string, environment: string) {
  const result = spawnSync(
    "aws",
    [
      "amplifygen3",
      "var",
      "set",
      SECRET_KEY,
      "--secret",
      "--env",
      environment,
    ],
    {
      input: secret,
      encoding: "utf8",
      stdio: ["pipe", "inherit", "inherit"],
    },
  );
  if (result.status !== 0) {
    throw new Error(
      `Could not store ${SECRET_KEY} for environment ${environment}.`,
    );
  }
}

function parseArgs(argv: string[]): { environment?: string } {
  if (argv.length === 0) return {};
  if (argv.length === 2 && argv[0] === "--env" && argv[1]) {
    return { environment: argv[1] };
  }
  usage();
}

function main() {
  const { environment } = parseArgs(process.argv.slice(2));
  const secret = generateSecret();

  if (environment) {
    setCloudSecret(secret, environment);
    console.log(`Stored ${SECRET_KEY} for environment ${environment}.`);
    console.log("Redeploy that environment before opening /setup.");
  } else {
    upsertEnvFile(secret);
    console.log(`Wrote ${SECRET_KEY} to .env.local.`);
    console.log(
      "Restart aws amplifygen3 local run or npm run dev so the new secret is loaded.",
    );
  }

  console.log("");
  console.log("Install secret (enter this on /setup):");
  console.log(secret);
  console.log("");
  console.log(
    "Keep this value private. After the first administrator is created, /setup stays closed.",
  );
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
