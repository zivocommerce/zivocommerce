import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdtempSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { createInterface } from "node:readline/promises";
import { pathToFileURL } from "node:url";
import { aws, run, check, single, optional } from "./aws.mjs";
import { findDistribution } from "./media.mjs";

const envs = ["production", "preview"];
const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const amp = (...args) => aws("amplifygen3", ...args);
const cf = (...args) => aws("cloudfront", ...args);

export function mediaPlan({
  name,
  region,
  bucket,
  links,
  distributions,
  controls,
}) {
  const arn = "arn:aws:s3:::" + bucket;
  const link = single(
    links,
    (x) =>
      x.IntegrationName === bucket ||
      x.ResourceConfiguration?.S3?.BucketArn === arn,
    "integration",
  );
  check(
    !link ||
      (link.ResourceConfiguration?.S3?.BucketArn === arn &&
        link.Apps?.every((a) => a === name)),
    "Shared or mismatched integration: " + bucket,
  );
  const d = findDistribution(
    distributions,
    bucket + ".s3." + region + ".amazonaws.com",
  );
  const oac = single(controls, (x) => x.Name === bucket + "-oac", "OAC");
  check(
    !d ||
      (d.Origins.Quantity === 1 &&
        oac?.Id &&
        d.Origins.Items[0].OriginAccessControlId === oac.Id &&
        !d.Aliases?.Quantity),
    "Unexpected CDN configuration: " + bucket,
  );
  check(
    !oac ||
      !distributions.some(
        (x) =>
          x.Id !== d?.Id &&
          x.Origins.Items.some((o) => o.OriginAccessControlId === oac.Id),
      ),
    "Shared OAC: " + bucket,
  );
  return {
    bucket,
    integration: link?.IntegrationName,
    cdn: d?.Id,
    oac: oac?.Id,
  };
}

async function discover({ name, region, account, base }) {
  const prefix =
    "arn:aws:amplifygen3:" + region + ":" + account + ":app/" + name;
  const [apps, links, buckets, dist, controls, logs] = await Promise.all([
    amp("app", "list"),
    amp("integration", "list"),
    aws("s3api", "list-buckets"),
    cf("list-distributions"),
    cf("list-origin-access-controls"),
    aws(
      "logs",
      "describe-log-groups",
      "--log-group-name-prefix",
      "/aws/amplifygen3/" + name + "/",
    ),
  ]);
  const app = single(apps.apps, (a) => a.AppName === name, "app");
  check(!app || app.AppArn === prefix, "Wrong app ARN");
  const environments = app
    ? (await amp("env", "list", "--app", name)).environments.map(
        (x) => x.EnvironmentName,
      )
    : [];
  check(
    environments.every((e) => envs.includes(e)),
    "Review additional environments first",
  );
  const activeBuckets = new Set();
  const candidates = new Set();
  const stacks = [];
  for (const env of envs) {
    const id = name + "-" + env + "-jobs";
    const result = await optional(
      aws("cloudformation", "describe-stacks", "--stack-name", id),
      /\(ValidationError\).*does not exist/,
    );
    if (result) {
      const stack = result.Stacks[0];
      const branch =
        prefix +
        "/environment/" +
        env +
        "/branch/" +
        (env === "production" ? "production" : "source-upload");
      check(
        stack.StackName === id &&
          stack.StackId.startsWith(
            "arn:aws:cloudformation:" +
              region +
              ":" +
              account +
              ":stack/" +
              id +
              "/",
          ) &&
          stack.Parameters.some(
            (p) =>
              p.ParameterKey === "BranchArn" && p.ParameterValue === branch,
          ),
        "Unverified jobs stack " + id,
      );
      stacks.push(stack.StackId);
    }
    const configured =
      base.environments?.[env]?.bucketName ??
      (env === "production" ? base.bucketName : undefined);
    const expected = name + "-" + env + "-media-" + account;
    candidates.add(expected);
    if (configured) candidates.add(configured);
    if (environments.includes(env)) {
      const vars = (
        await amp("var", "list", "--all", "--app", name, "--env", env)
      ).Variables;
      const active = vars.find((v) => v.Key === "BUCKET_NAME")?.Value;
      check(
        !active ||
          active === expected ||
          active === configured ||
          active === name + "-media",
        "Unknown media bucket, verify and configure bucketName first",
      );
      if (active) {
        activeBuckets.add(active);
        candidates.add(active);
      }
    }
  }
  candidates.add(name + "-media");
  const media = [];
  for (const bucket of candidates) {
    check(/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket), "Invalid bucket");
    const item = mediaPlan({
      name,
      region,
      bucket,
      links: links.integrations,
      distributions: dist.DistributionList?.Items ?? [],
      controls: controls.OriginAccessControlList?.Items ?? [],
    });
    const exists = buckets.Buckets.some((x) => x.Name === bucket);
    if (exists) {
      check(
        activeBuckets.has(bucket) ||
          item.integration ||
          item.cdn ||
          envs.some((env) => bucket === name + "-" + env + "-media-" + account),
        "Cannot verify ownership of detached bucket: " + bucket,
      );
      const loc = await aws(
        "s3api",
        "get-bucket-location",
        "--bucket",
        bucket,
        "--expected-bucket-owner",
        account,
      );
      check(
        (loc.LocationConstraint || "us-east-1") === region,
        "Wrong bucket region",
      );
    }
    if (exists || item.integration || item.cdn || item.oac)
      media.push({ ...item, exists });
  }
  return {
    account,
    region,
    name,
    app: app?.AppArn,
    environments,
    stacks,
    media,
    logs: logs.logGroups.map((x) => x.logGroupName),
  };
}

// Keep object keys and CloudFront configuration out of command lines.
async function withFile(value, fn) {
  const dir = mkdtempSync(join(tmpdir(), "zivo-clear-"));
  try {
    const path = join(dir, "input.json");
    writeFileSync(path, JSON.stringify(value), { mode: 0o600 });
    return await fn("file://" + path);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
export async function emptyBucket(s3) {
  for (;;) {
    const page = await s3("list-multipart-uploads", "--no-paginate");
    if (!page.Uploads?.length) break;
    for (const u of page.Uploads)
      await s3(
        "abort-multipart-upload",
        "--key",
        u.Key,
        "--upload-id",
        u.UploadId,
      );
  }
  for (;;) {
    const page = await s3("list-object-versions", "--no-paginate");
    const Objects = [
      ...(page.Versions ?? []),
      ...(page.DeleteMarkers ?? []),
    ].map(({ Key, VersionId }) => ({ Key, VersionId }));
    if (!Objects.length) break;
    const result = await withFile({ Objects, Quiet: true }, (file) =>
      s3("delete-objects", "--delete", file),
    );
    check(
      !result.Errors?.length,
      "S3 deletion failed: " + result.Errors?.[0]?.Code,
    );
  }
  await s3("delete-bucket");
}

async function destroy(plan) {
  const { account, name } = plan;
  for (const id of plan.stacks) {
    console.log("Deleting jobs", id);
    await aws("cloudformation", "delete-stack", "--stack-name", id);
    await aws(
      "cloudformation",
      "wait",
      "stack-delete-complete",
      "--stack-name",
      id,
    );
  }
  if (plan.app)
    await run("aws", ["amplifygen3", "app", "delete", "--app", name, "--yes"], {
      live: true,
    });
  for (const { bucket, exists, integration, cdn, oac } of plan.media) {
    console.log("Removing media", bucket);
    if (cdn) {
      const get = () => cf("get-distribution-config", "--id", cdn);
      const { DistributionConfig: config, ETag } = await get();
      check(
        config.Origins.Quantity === 1 &&
          config.Origins.Items[0].OriginAccessControlId === oac &&
          config.Origins.Items[0].DomainName ===
            bucket + ".s3." + plan.region + ".amazonaws.com" &&
          !config.Aliases?.Quantity,
        "CDN changed",
      );
      if (config.Enabled)
        await withFile({ ...config, Enabled: false }, (file) =>
          cf(
            "update-distribution",
            "--id",
            cdn,
            "--if-match",
            ETag,
            "--distribution-config",
            file,
          ),
        );
      await cf("wait", "distribution-deployed", "--id", cdn);
      await cf(
        "delete-distribution",
        "--id",
        cdn,
        "--if-match",
        (await get()).ETag,
      );
    }
    if (oac) {
      const { ETag } = await cf("get-origin-access-control", "--id", oac);
      await cf("delete-origin-access-control", "--id", oac, "--if-match", ETag);
    }
    if (exists)
      await emptyBucket((op, ...args) =>
        aws(
          "s3api",
          op,
          "--bucket",
          bucket,
          "--expected-bucket-owner",
          account,
          ...args,
        ),
      );
    if (integration)
      await run(
        "aws",
        [
          "amplifygen3",
          "integration",
          "delete",
          "--name",
          integration,
          "--yes",
        ],
        { live: true },
      );
  }
  for (const group of plan.logs)
    await aws("logs", "delete-log-group", "--log-group-name", group);
  console.log(
    "Deletion requested. Backend cleanup is asynchronous. Run deploy:clear again to verify.",
  );
}

async function main() {
  const { values } = parseArgs({
    options: { apply: { type: "boolean" }, check: { type: "boolean" } },
  });
  check(
    !values.apply || (!values.check && process.stdin.isTTY && !process.env.CI),
    "Apply requires an interactive terminal without --check or CI",
  );
  const base = existsSync("zivocommerce.deploy.json")
    ? read("zivocommerce.deploy.json")
    : {};
  const name = base.name ?? read("amplify.jsonc").name,
    region = base.region ?? "us-east-1";
  check(/^[a-z][a-z0-9-]{1,28}[a-z0-9]$/.test(name), "Invalid app name");
  process.env.AWS_REGION = process.env.AWS_DEFAULT_REGION = region;
  process.env.AWS_PAGER = "";
  const account = (await aws("sts", "get-caller-identity")).Account;
  check(
    /^\d{12}$/.test(account) &&
      (!process.env.ZIVOCOMMERCE_ACCOUNT_ID ||
        process.env.ZIVOCOMMERCE_ACCOUNT_ID === account),
    "Wrong account",
  );
  for (const c of [base, ...Object.values(base.environments ?? {})])
    check(
      (!c.name || c.name === name) &&
        (!c.region || c.region === region) &&
        (!c.accountId || c.accountId === account),
      "Inconsistent deployment targets",
    );
  const ctx = { name, region, account, base };
  const plan = await discover(ctx);
  console.log(JSON.stringify(plan, null, 2));
  if (
    !plan.app &&
    !plan.media.length &&
    !plan.stacks.length &&
    !plan.logs.length
  )
    return console.log("Nothing to delete.");
  console.log(
    "Warning! Deleting the listed resources permanently removes all environments, databases, auth users, automated backups and media versions. This cannot be undone.",
  );
  if (!values.apply)
    return console.log(
      "Read only. Use npm run deploy:clear -- --apply to confirm.",
    );
  const phrase = [
    "DELETE",
    account,
    region,
    name,
    ...plan.media.map((m) => m.bucket),
  ].join(" ");
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    check(
      (await rl.question(
        "To confirm deletion, enter the exact line below and press Enter.\n\n" +
          phrase +
          "\n\n> ",
      )) === phrase,
      "Cancelled",
    );
  } finally {
    rl.close();
  }
  check(
    JSON.stringify(await discover(ctx)) === JSON.stringify(plan),
    "Targets changed. Review again.",
  );
  await destroy(plan);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  });
