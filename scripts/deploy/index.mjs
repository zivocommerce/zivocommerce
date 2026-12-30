import { successBanner } from "./progress.mjs";
import { randomBytes } from "node:crypto";
import {
  readFileSync,
  existsSync,
  mkdirSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { aws, run, check, single } from "./aws.mjs";
import { planDomain } from "./domain.mjs";
import { media } from "./media.mjs";
import { inspectJobs, buildJobs, branchInfo, deployJobs } from "./jobs.mjs";

const { values: flags } = parseArgs({
  options: {
    check: { type: "boolean" },
    secrets: { type: "boolean" },
    yes: { type: "boolean" },
    env: { type: "string" },
    only: { type: "string" },
  },
});
const setupInput = process.env.ZIVOCOMMERCE_SETUP_SECRET;
delete process.env.ZIVOCOMMERCE_SETUP_SECRET;
const key = "GEN3_SETUP_BOOTSTRAP_SECRET";
async function create(name) {
  // Keep CLI-generated settings out of the checked-in Next.js app.
  const cwd = mkdtempSync(join(tmpdir(), "zivocommerce-create-"));
  try {
    writeFileSync(
      join(cwd, "amplify.jsonc"),
      JSON.stringify({
        ...JSON.parse(readFileSync("amplify.jsonc", "utf8")),
        name,
      }),
    );
    await run("aws", ["amplifygen3", "create", "--name", name, "--yes"], {
      cwd,
      live: true,
    });
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
function secretPath(ctx) {
  return join(
    ".secrets",
    [ctx.account, ctx.region, ctx.name, ctx.env].join("-") + ".setup",
  );
}

async function showSetup(ctx, initialized) {
  const path = secretPath(ctx);
  const supplied = initialized && setupInput;
  if (!supplied && !existsSync(path)) {
    console.log("Setup secret: use the original installation secret.");
    return;
  }
  console.log(
    "Setup secret source:",
    supplied ? "ZIVOCOMMERCE_SETUP_SECRET" : path,
  );
  if (
    flags.yes ||
    process.env.CI ||
    !process.stdin.isTTY ||
    !process.stdout.isTTY
  )
    return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    if (
      (await rl.question("Reveal the setup secret in this terminal? [y/N] "))
        .trim()
        .toLowerCase() === "y"
    ) {
      const value = supplied || readFileSync(path, "utf8").trim();
      check(
        /^[-_a-zA-Z0-9]{32,128}$/.test(value),
        "Invalid local setup secret",
      );
      console.log("Setup secret:", value);
    }
  } finally {
    rl.close();
  }
}

async function bootstrap(ctx) {
  let value = setupInput;
  if (!value) {
    check(
      !process.env.CI,
      "First CI deployment needs ZIVOCOMMERCE_SETUP_SECRET",
    );
    mkdirSync(".secrets", { recursive: true, mode: 0o700 });
    const path = secretPath(ctx);
    if (!existsSync(path))
      writeFileSync(path, randomBytes(32).toString("base64url"), {
        mode: 0o600,
        flag: "wx",
      });
    value = readFileSync(path, "utf8").trim();
    console.log("Private setup key saved to", path);
  }
  check(
    /^[-_a-zA-Z0-9]{32,128}$/.test(value),
    "Use a random base64url setup secret (32–128 characters)",
  );
  await run(
    "aws",
    ["amplifygen3", "var", "set", key, "--secret", ...ctx.target],
    { input: value },
  );
}
function showWebsite(snapshot) {
  const status = snapshot?.info.ActiveDeployment?.Status;
  console.log("Website status:", status ?? "undeployed");
  if (!status || !snapshot.site) return;
  console.log("Website:", snapshot.site);
  console.log("Admin:", snapshot.site + "/admin");
  console.log("Setup:", snapshot.site + "/setup");
}

const configPath = "zivocommerce.deploy.json";
const validName = /^[a-z][a-z0-9-]{1,28}[a-z0-9]$/;

async function chooseName(defaultName) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log(
      "First-time deployment setup · Press Enter to keep the default.",
    );
    while (true) {
      const answer = await rl.question(`App name [${defaultName}]: `);
      const name = answer.trim() || defaultName;
      if (validName.test(name)) return name;
      console.log(
        "Use 3–30 lowercase letters, digits or hyphens. Start with a letter and end with a letter or digit.",
      );
    }
  } finally {
    rl.close();
  }
}

async function main() {
  const configured = existsSync(configPath);
  const setup =
    !configured &&
    !flags.secrets &&
    !flags.check &&
    !flags.only &&
    !flags.yes &&
    !process.env.CI &&
    process.stdin.isTTY;
  const base = configured ? JSON.parse(readFileSync(configPath, "utf8")) : {};
  const env = flags.env ?? base.environment ?? "production";
  const config = { ...base, ...base.environments?.[env] };
  if (env === "preview" && !base.environments?.preview?.bucketName)
    delete config.bucketName;
  if (env === "preview") {
    config.domain = base.environments?.preview?.domain;
    config.jobs = base.environments?.preview?.jobs;
    config.extraOrigins = base.environments?.preview?.extraOrigins;
    check(
      !config.bucketName ||
        config.bucketName !==
          (base.environments?.production?.bucketName ?? base.bucketName),
      "Use a separate preview bucket",
    );
  }
  for (const origin of config.extraOrigins ?? [])
    check(
      new URL(origin).origin === origin && origin.startsWith("https://"),
      "Invalid HTTPS origin",
    );
  const defaultName =
    config.name ?? JSON.parse(readFileSync("amplify.jsonc", "utf8")).name;
  const name = setup ? await chooseName(defaultName) : defaultName;
  const region = config.region ?? "us-east-1";
  check(
    validName.test(name) && ["production", "preview"].includes(env),
    "Invalid app name or environment",
  );
  check(
    [undefined, "web", "jobs"].includes(flags.only),
    "Use --only web or --only jobs",
  );
  for (const k of ["orderSchedule", "statsSchedule"])
    check(
      config.jobs?.[k] === undefined || typeof config.jobs[k] === "boolean",
      "Expected boolean " + k,
    );
  process.env.AWS_REGION = process.env.AWS_DEFAULT_REGION = region;
  process.env.AWS_PAGER = "";
  console.log("Checking AWS account and deployment targets...");
  const account = (await aws("sts", "get-caller-identity")).Account;
  const expected = process.env.ZIVOCOMMERCE_ACCOUNT_ID || config.accountId;
  check(
    (!config.accountId || account === config.accountId) &&
      (!expected || account === expected),
    "Wrong AWS account",
  );
  check(
    !(flags.yes || process.env.CI) || expected === account,
    "Set ZIVOCOMMERCE_ACCOUNT_ID or accountId for unattended deploy",
  );
  const target = ["--app", name, "--env", env];
  const apply = !flags.check;
  const ctx = { config, name, env, region, account, target, apply };
  if (flags.secrets)
    check(
      !flags.yes && !flags.only,
      "Use --env or --check with setup:secrets.",
    );
  const web = flags.only !== "jobs";
  const app = single(
    (await aws("amplifygen3", "app", "list")).apps,
    (a) => a.AppName === name,
    "app",
  );
  console.log(app ? "Reuse" : "Create", name, account, region, env);
  check(
    !app ||
      app.AppArn ===
        "arn:aws:amplifygen3:" + region + ":" + account + ":app/" + name,
    "Wrong app identity",
  );
  if (!app) check(!flags.only, "Run full deployment first");
  const inspect = async () => {
    const [info, variables] = await Promise.all([
      aws("amplifygen3", "env", "get", ...target),
      aws("amplifygen3", "var", "list", "--all", ...target),
    ]);
    const vars = Object.fromEntries(variables.Variables.map((v) => [v.Key, v]));
    check(
      (info.Url?.startsWith("https://") ||
        (info.Url === "-" && !info.ActiveDeployment)) &&
        info.AppName === name &&
        info.EnvironmentName === env,
      "Unexpected environment",
    );
    console.log(
      info.Url,
      info.ActiveDeployment?.Status ?? "undeployed",
      "setup secret:",
      vars[key] ? "preserve" : "initialize",
    );
    check(
      !vars[key] || vars[key].Type === "SENSITIVE",
      "Setup key must be secret",
    );
    return {
      info,
      vars,
      site: info.Url === "-" ? null : new URL(info.Url).origin,
    };
  };
  if (flags.secrets)
    check(app, "Deploy the app once before configuring secrets.");
  let snapshot = app ? await inspect() : null;
  const domainStep = web && (await planDomain(ctx, app));
  if (domainStep)
    config.extraOrigins = [
      ...new Set([...(config.extraOrigins ?? []), "https://" + config.domain]),
    ];
  let changes;
  if (flags.secrets) {
    const { printStatus, collectSecrets } = await import("./secrets.mjs");
    printStatus(snapshot.vars);
    if (flags.check) return;
    changes = await collectSecrets(snapshot.vars);
    if (!changes) {
      console.log("No changes made.");
      return;
    }
    const mail = Object.keys(changes).some((k) =>
      /^(SMTP_|EMAIL_FROM_)/.test(k),
    );
    flags.only = mail ? undefined : "web";
    console.log("Update secrets:", Object.keys(changes).join(", "));
    if (mail)
      console.log(
        "SMTP and sender changes will also update the scheduled order worker.",
      );
  }
  const jobs = flags.only !== "web";
  let branch = snapshot?.info.AppliedBackendConfig?.BranchName
    ? await branchInfo(ctx)
    : null;
  if (snapshot?.info.AppliedBackendConfig?.BranchName)
    check(
      snapshot.info.AppliedBackendConfig.BranchName ===
        (env === "production" ? "production" : "source-upload"),
      "Environment uses another branch",
    );
  const plan = jobs ? await inspectJobs(ctx, branch) : null;
  if (snapshot && web)
    await media({
      ...ctx,
      vars: snapshot.vars,
      site: snapshot.site,
      apply: false,
    });
  if (!apply) {
    console.log("Preflight checks passed. No changes made.");
    console.log("Target:", name, env, region, account);
    showWebsite(snapshot);
    return;
  }
  if (web && !snapshot?.vars[key] && process.env.CI)
    check(setupInput, "Set ZIVOCOMMERCE_SETUP_SECRET for first installation");
  if (!flags.yes) {
    check(process.stdin.isTTY, "Use --yes with an explicit account in CI");
    const rl = createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    try {
      check(
        (await rl.question(
          (changes
            ? "Save listed secrets and deploy "
            : setup
              ? "Save " + configPath + " and deploy "
              : "Deploy ") +
            (flags.only ?? "all") +
            " to " +
            account +
            "/" +
            name +
            "/" +
            env +
            " (AWS charges may apply)? [y/N] ",
        )) === "y",
        "Cancelled",
      );
    } finally {
      rl.close();
    }
  }
  if (setup) {
    writeFileSync(
      configPath,
      JSON.stringify({ name, region }, null, 2) + "\n",
      { flag: "wx" },
    );
    console.log("Saved", configPath, "for future deployments.");
  }
  const started = performance.now();
  const total =
    (jobs ? 2 : 0) + (web ? 3 : 0) + Number(!app) + Number(!!domainStep);
  let current = 0;
  const step = (label) => console.log(`\n[${++current}/${total}] ${label}...`);
  if (jobs) {
    step("Building and validating scheduled jobs");
    await buildJobs();
  }
  if (changes) {
    const { saveSecrets } = await import("./secrets.mjs");
    await saveSecrets(target, changes);
    snapshot = await inspect();
    check(
      Object.keys(changes).every((k) => snapshot.vars[k]?.Type === "SENSITIVE"),
      "Secret verification incomplete. Check status before deploying.",
    );
  }
  if (!app) {
    step("Creating Amplify app");
    await create(name);
    snapshot = await inspect();
    check(
      !snapshot.info.ActiveDeployment,
      "Discovered an active deployment; run the check again",
    );
  }
  const initialized = web && !snapshot.vars[key];
  if (web) {
    step("Preparing setup secret, S3 and CloudFront");
    const { site, vars } = snapshot;
    if (!vars[key]) await bootstrap(ctx);
    const finishCors = await media({ ...ctx, vars, site });
    const ready = await inspect();
    check(
      ready.vars[key]?.Type === "SENSITIVE" &&
        ready.vars.BUCKET_NAME?.SourceIntegrationName &&
        ready.vars.BUCKET_REGION?.Value === region &&
        ready.vars.NEXT_PUBLIC_MEDIA_BASE_URL?.Value.startsWith("https://"),
      "Media or setup variables not ready; retry after propagation",
    );
    step("Deploying website and backend");
    await run("aws", ["amplifygen3", "deploy", ...target, "--yes"], {
      live: true,
    });
    step("Verifying website deployment, media access and backend");
    const deployed = await inspect();
    check(
      deployed.info.ActiveDeployment?.Status === "SUCCEEDED" && deployed.site,
      "Check active deployment and website URL",
    );
    if (deployed.site !== site) await finishCors(deployed.site);
    branch = await branchInfo(ctx);
    snapshot = deployed;
  }
  if (jobs) {
    step("Deploying and checking scheduled jobs");
    check(branch, "No deployed backend; deploy web first");
    const latest = await inspectJobs(ctx, branch);
    check(
      JSON.stringify(plan) === JSON.stringify(latest),
      "Job settings changed during deployment",
    );
    await deployJobs(ctx, latest, branch, changes);
  }
  if (domainStep) {
    step("Configuring custom domain and checking DNS instructions");
    await domainStep();
  }
  console.log(
    successBanner(
      flags.only ?? "all",
      Math.round((performance.now() - started) / 1000),
    ),
  );
  console.log("Target:", name, env, region, account);
  showWebsite(snapshot);
  if (web) {
    console.log("Backend: READY");
    console.log("Media:", snapshot.vars.NEXT_PUBLIC_MEDIA_BASE_URL.Value);
    console.log("Bucket:", snapshot.vars.BUCKET_NAME.Value);
  }
  if (jobs)
    console.log(
      "\nJobs:",
      plan.id,
      "| Orders:",
      plan.settings.ScheduleState,
      "| Stats:",
      plan.settings.StatsScheduleState,
    );
  if (domainStep)
    console.log(
      "Check DNS and TLS before using the domain: aws amplifygen3 domain verify",
      config.domain,
      "--app",
      name,
      "--region",
      region,
    );
  if (web) {
    console.log();
    await showSetup(ctx, initialized);
  }
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
