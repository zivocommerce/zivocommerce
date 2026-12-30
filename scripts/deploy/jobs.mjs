import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { aws, check, optional, run } from "./aws.mjs";

export function jobSettings(stack, branch, env, config) {
  const params = Object.fromEntries(
    (stack?.Parameters ?? []).map((p) => [p.ParameterKey, p.ParameterValue]),
  );
  if (stack) {
    check(
      [
        "CREATE_COMPLETE",
        "UPDATE_COMPLETE",
        "UPDATE_ROLLBACK_COMPLETE",
      ].includes(stack.StackStatus),
      "Stack not ready: " + stack.StackStatus,
    );
    check(
      branch &&
        params.BranchArn === branch.BranchArn &&
        params.BackendUrl === branch.Backend.Url,
      "Stack points to a different backend",
    );
  }
  const state = (key, override) => {
    if (stack)
      check(
        ["ENABLED", "DISABLED"].includes(params[key]),
        "Unexpected schedule parameters",
      );
    return override === undefined
      ? (params[key] ?? (env === "production" ? "ENABLED" : "DISABLED"))
      : override
        ? "ENABLED"
        : "DISABLED";
  };
  return {
    ScheduleState: state("ScheduleState", config.orderSchedule),
    StatsScheduleState: state("StatsScheduleState", config.statsSchedule),
    StoreTimezone: params.StoreTimezone ?? "UTC",
  };
}

export async function branchInfo(ctx) {
  const b = await aws(
    "amplifygen3",
    "branch",
    "get",
    ...ctx.target,
    "--name",
    ctx.env === "production" ? "production" : "source-upload",
  );
  check(
    b.Backend.Status === "READY" &&
      b.Backend.Url.startsWith("https://") &&
      b.BranchArn ===
        "arn:aws:amplifygen3:" +
          ctx.region +
          ":" +
          ctx.account +
          ":app/" +
          ctx.name +
          "/environment/" +
          ctx.env +
          "/branch/" +
          (ctx.env === "production" ? "production" : "source-upload"),
    "Backend not READY or wrong branch",
  );
  return b;
}
export async function inspectJobs(ctx, branch) {
  const id = ctx.name + "-" + ctx.env + "-jobs";
  const [result, schedules] = await Promise.all([
    optional(
      aws("cloudformation", "describe-stacks", "--stack-name", id),
      /\(ValidationError\).*does not exist/,
    ),
    aws("scheduler", "list-schedules", "--name-prefix", id),
  ]);
  const stack = result?.Stacks[0];
  const settings = jobSettings(stack, branch, ctx.env, ctx.config.jobs ?? {});
  const current = schedules.Schedules;
  if (stack) {
    const resources = (
      await aws("cloudformation", "list-stack-resources", "--stack-name", id)
    ).StackResourceSummaries;
    check(
      current.length === 2 &&
        ["ExpirationSchedule", "StatsSchedule"].every((key) => {
          const ref = resources.find(
            (r) => r.LogicalResourceId === key,
          )?.PhysicalResourceId;
          const s = current.find(
            (x) =>
              ref === x.Name ||
              ref === x.GroupName + "|" + x.Name ||
              ref === x.Arn,
          );
          return (
            s &&
            s.State ===
              stack.Parameters.find(
                (p) =>
                  p.ParameterKey ===
                  (key === "StatsSchedule"
                    ? "StatsScheduleState"
                    : "ScheduleState"),
              ).ParameterValue
          );
        }),
      "Schedule count, ownership or state drift; review before deploying",
    );
  } else check(!current.length, "Unexpected existing schedules");
  console.log("Jobs", id, stack?.StackStatus ?? "create", settings);
  return { id, settings };
}
export async function buildJobs() {
  for (const [bin, ...args] of [
    ["npm", "run", "jobs:build"],
    [
      "sam",
      "validate",
      "--lint",
      "--template-file",
      "infra/jobs/template.yaml",
    ],
    ["sam", "build", "--template-file", "infra/jobs/template.yaml"],
  ])
    await run(bin, args, { live: true });
}
export function jobOverrides(branch, settings) {
  const params = {
    BackendUrl: branch.Backend.Url,
    BranchArn: branch.BranchArn,
    ...settings,
  };
  return Object.entries(params).map(([k, v]) => {
    const value = String(v);
    return /[\s,"']/.test(value)
      ? `${k}="${value.replace(/"/g, '\\"')}"`
      : k + "=" + value;
  });
}

const mailKeys = {
  SMTP_PASSWORD: "SmtpPassword",
  SMTP_HOST: "SmtpHost",
  SMTP_PORT: "SmtpPort",
  SMTP_USERNAME: "SmtpUsername",
  EMAIL_FROM_ADDRESS: "EmailFromAddress",
  EMAIL_FROM_NAME: "EmailFromName",
};

// SAM retains previous parameter values for omitted keys. Keep credentials out
// of argv, the build output and the source tree, including during retries.
export async function withMailParameters(values, deploy) {
  const params = Object.fromEntries(
    Object.entries(mailKeys)
      .filter(([key]) => values[key])
      .map(([key, param]) => [param, values[key]]),
  );
  if (!Object.keys(params).length) return deploy([]);
  const dir = mkdtempSync(join(tmpdir(), "zivo-mail-"));
  try {
    const file = join(dir, "parameters.yaml");
    writeFileSync(file, JSON.stringify(params), { mode: 0o600, flag: "wx" });
    return await deploy(["file://" + file]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function deployJobs(ctx, plan, branch, changes = process.env) {
  await withMailParameters(changes, async (extra) => {
    await run(
      "sam",
      [
        "deploy",
        "--template-file",
        ".aws-sam/build/template.yaml",
        "--stack-name",
        plan.id,
        "--region",
        ctx.region,
        "--resolve-s3",
        "--capabilities",
        "CAPABILITY_IAM",
        "--no-confirm-changeset",
        "--no-fail-on-empty-changeset",
        "--parameter-overrides",
        ...jobOverrides(branch, plan.settings),
        ...extra,
      ],
      { live: true },
    );
  });
  await inspectJobs(ctx, branch);
}
