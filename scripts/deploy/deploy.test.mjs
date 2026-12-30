import test from "node:test";
import { matchesDomainTarget } from "./domain.mjs";
import assert from "node:assert/strict";
import { jobOverrides, jobSettings } from "./jobs.mjs";
import { findDistribution } from "./media.mjs";
import { deploymentHint, optional } from "./aws.mjs";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdtempSync,
  existsSync,
  rmSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("fresh production starts both schedules; preview stays idle", () => {
  for (const env of ["production", "preview"]) {
    const s = jobSettings(null, null, env, {});
    assert.equal(
      s.ScheduleState,
      env === "production" ? "ENABLED" : "DISABLED",
    );
    assert.equal(s.ScheduleState, s.StatsScheduleState);
  }
});
test("preserve independent states, reject another branch", () => {
  const stack = {
    StackStatus: "CREATE_COMPLETE",
    Parameters: Object.entries({
      BranchArn: "a",
      BackendUrl: "b",
      ScheduleState: "DISABLED",
      StatsScheduleState: "ENABLED",
    }).map(([ParameterKey, ParameterValue]) => ({
      ParameterKey,
      ParameterValue,
    })),
  };
  const b = { BranchArn: "a", Backend: { Url: "b" } };
  const s = jobSettings(stack, b, "production", {});
  assert.equal(s.ScheduleState, "DISABLED");
  assert.equal(s.StatsScheduleState, "ENABLED");
  assert.throws(() =>
    jobSettings(stack, { ...b, BranchArn: "x" }, "production", {}),
  );
});
test("resolve existing CDN, reject duplicate or unrelated origins", () => {
  const d = {
    DomainName: "cdn",
    Origins: { Items: [{ DomainName: "bucket" }] },
  };
  assert.equal(findDistribution([d], "bucket", "https://cdn"), d);
  assert.throws(() => findDistribution([d, d], "bucket"));
  assert.throws(() => findDistribution([d], "other", "https://cdn"));
});
test("access denied never means missing", async () => {
  await assert.rejects(
    optional(Promise.reject(new Error("AccessDenied")), /NoSuchBucketPolicy/),
  );
});
test("CLI fresh install and rerun against simulated AWS, with no live credentials", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "zivocommerce-deploy-test-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const f of ["infra", "amplify.jsonc"])
    symlinkSync(join(process.cwd(), f), join(dir, f));
  const script = join(process.cwd(), "scripts/deploy/index.mjs");
  const env = {
    PATH: dir + ":" + process.env.PATH,
    CI: "true",
    ZIVOCOMMERCE_SETUP_SECRET: "a".repeat(43),
    ZIVOCOMMERCE_ACCOUNT_ID: "111111111111",
    STATE: dir + "/state",
  };
  for (const bin of ["aws", "npm", "sam"])
    writeFileSync(
      join(dir, bin),
      "#!/usr/bin/env node\n(" + fake.toString() + ")()",
      { mode: 0o755 },
    );
  const run = (...args) =>
    execFileSync(process.execPath, [script, "--env", "preview", ...args], {
      cwd: dir,
      env,
      encoding: "utf8",
      stdio: "pipe",
    });
  const state = () => JSON.parse(readFileSync(env.STATE));
  assert.match(run("--check"), /Website status: undeployed/);
  assert.deepEqual(state().writes, []);
  env.INTERRUPT = "true";
  assert.throws(() => run("--yes"));
  delete env.INTERRUPT;
  assert.ok(state().d);
  const output = run("--yes");
  assert.match(output, /Deployment successful/);
  assert.match(output, /Setup: https:\/\/store\/setup/);
  assert.match(output, /\[5\/5\] Deploying and checking scheduled jobs/);
  assert.ok(!output.includes(env.ZIVOCOMMERCE_SETUP_SECRET));
  const first = state().writes;
  assert.ok(first.indexOf("put-bucket-cors") > first.indexOf("deploy"));
  assert.deepEqual(
    state().cors.CORSRules.map((r) => r.AllowedOrigins),
    [["https://store"]],
  );
  assert.equal(first.filter((k) => k === "create-distribution").length, 1);
  assert.ok(
    first.includes("create-distribution") &&
      first.includes("create-bucket") &&
      first.includes("create") &&
      first.includes("secret"),
  );
  const status = run("--check");
  assert.ok(status.includes("Website status: SUCCEEDED"));
  assert.ok(status.includes("Admin: https://store/admin"));
  assert.deepEqual(state().writes, first);
  run("--yes");
  assert.deepEqual(state().writes.slice(first.length), [
    "deploy",
    "sam-deploy",
  ]);
  const beforeJobs = state().writes.length;
  const jobs = run("--yes", "--only", "jobs");
  const summary = jobs.slice(jobs.lastIndexOf("Deployment successful"));
  assert.ok(summary.includes("Website: https://store"));
  assert.ok(summary.includes("Admin: https://store/admin"));
  assert.ok(summary.includes("Setup: https://store/setup"));
  assert.ok(!summary.includes(env.ZIVOCOMMERCE_SETUP_SECRET));
  assert.deepEqual(state().writes.slice(beforeJobs), ["sam-deploy"]);
  // Exercise the interactive credential workflow against the simulated deployment.
  const terminal = join(dir, "answers.cjs");
  writeFileSync(
    terminal,
    `
    for (const stream of [process.stdin,process.stdout]) Object.defineProperty(stream,"isTTY",{value:true});
    const answers = JSON.parse(process.env.ANSWERS);
    require("node:readline/promises").Interface.prototype.question = async function() {
      return answers.shift();
    };
  `,
  );
  const configure = (confirm) =>
    spawnSync(
      process.execPath,
      ["--require", terminal, script, "--secrets", "--env", "preview"],
      {
        cwd: dir,
        encoding: "utf8",
        timeout: 20000,
        env: {
          ...env,
          ANSWERS: JSON.stringify([
            "1,8",
            "pk_test_dummy",
            "sk_test_dummy",
            "",
            "token-dummy",
            confirm,
          ]),
        },
      },
    );
  const beforeSecrets = state().writes.length;
  assert.match(run("--secrets", "--check"), /STRIPE_TEST_PUBLISHABLE_KEY/);
  assert.notEqual(configure("n").status, 0);
  assert.equal(state().writes.length, beforeSecrets);
  const configured = configure("y");
  assert.equal(configured.status, 0, configured.stderr);
  assert.doesNotMatch(configured.stdout + configured.stderr, /dummy/);
  assert.deepEqual(state().writes.slice(beforeSecrets), [
    "secret",
    "secret",
    "secret",
    "deploy",
  ]);
  const config = join(dir, "zivocommerce.deploy.json");
  writeFileSync(
    config,
    JSON.stringify({
      environments: { preview: { domain: "shop.example.com" } },
    }),
  );
  run("--yes", "--only", "web");
  assert.deepEqual(state().cors.CORSRules.at(-1).AllowedOrigins, [
    "https://shop.example.com",
  ]);
  run("--yes", "--only", "web");
  assert.equal(state().writes.filter((k) => k === "domain-add").length, 1);
  writeFileSync(
    config,
    JSON.stringify({
      environments: { preview: { domain: "new.amplify.app" } },
    }),
  );
  assert.throws(() => run("--check"), /Use a domain you own/);
});

function fake() {
  const fs = require("fs"),
    p = process.env.STATE;
  const s = fs.existsSync(p)
    ? JSON.parse(fs.readFileSync(p))
    : { writes: [], vars: [] };
  const [svc, op, sub, ...args] = process.argv.slice(2);
  const bin = require("path").basename(process.argv[1]);
  const val = (k) => process.argv[process.argv.indexOf(k) + 1];
  const account = process.env.ZIVOCOMMERCE_ACCOUNT_ID,
    app = "zivocommerce",
    arn = "arn:aws:amplifygen3:us-east-1:" + account + ":app/" + app;
  const envName = process.argv.includes("--env") ? val("--env") : "preview";
  const branchName = envName === "production" ? "production" : "source-upload";
  const branch = {
    BranchArn: arn + "/environment/" + envName + "/branch/" + branchName,
    Backend: { Url: "https://backend", Status: "READY" },
  };
  const write = (k) => s.writes.push(k);
  const missing = (k) => {
    console.error("(" + k + ") does not exist");
    process.exit(1);
  };
  const variable = (Key, Value, other = {}) =>
    s.vars.push({ Key, Value, ...other });
  let r = {};
  if (bin === "sam" && svc === "deploy") {
    write("sam-deploy");
    s.stack = {
      StackStatus: "CREATE_COMPLETE",
      Parameters: process.argv
        .slice(process.argv.indexOf("--parameter-overrides") + 1)
        .map((x) => {
          const [ParameterKey, ParameterValue] = x.split("=");
          return { ParameterKey, ParameterValue };
        }),
    };
  } else if (bin === "aws") {
    switch (svc === "amplifygen3" ? op + " " + (sub ?? "") : op) {
      case "get-caller-identity":
        r = { Account: account };
        break;
      case "app list":
        r = { apps: s.app ? [{ AppName: app, AppArn: arn }] : [] };
        break;
      case "create --name":
        s.app = true;
        write(op);
        break;
      case "domain list":
        r = { domains: s.domain ? [s.domain] : [] };
        break;
      case "domain add":
        s.domain = {
          DomainName: args[0],
          Routing: {
            alias: {
              AliasArn: arn + "/environment/" + envName + "/alias/" + envName,
            },
          },
        };
        write("domain-add");
        break;
      case "domain get":
        r = s.domain;
        break;
      case "env get":
        r = {
          Url: s.live ? "https://store/" : "-",
          AppName: app,
          EnvironmentName: envName,
          ...(s.live
            ? {
                ActiveDeployment: { Status: "SUCCEEDED" },
                AppliedBackendConfig: { BranchName: branchName },
              }
            : {}),
        };
        break;
      case "var list":
        r = { Variables: s.vars };
        break;
      case "var set":
        write(args.includes("--secret") ? "secret" : "url");
        variable(args[0], args[1], { Type: "SENSITIVE" });
        break;
      case "integration list":
        r = { integrations: s.link ? [s.link] : [] };
        break;
      case "integration connect": {
        const meta = { SourceIntegrationName: val("--name") };
        variable("BUCKET_NAME", s.bucket, meta);
        variable("BUCKET_REGION", "us-east-1", meta);
        s.link = {
          IntegrationName: val("--name"),
          ResourceConfiguration: {
            S3: { BucketArn: "arn:aws:s3:::" + s.bucket },
          },
        };
        write("connect");
        break;
      }
      case "branch get":
        r = branch;
        break;
      case "deploy --app":
        s.live = true;
        write(op);
        break;
      case "describe-stacks":
        if (!s.stack) missing("ValidationError");
        r = { Stacks: [s.stack] };
        break;
      case "list-schedules":
        r = {
          Schedules: s.stack
            ? ["ExpirationSchedule", "StatsSchedule"].map((Name) => ({
                Name,
                State:
                  s.stack.Parameters.find(
                    (p) =>
                      p.ParameterKey ===
                      (Name === "StatsSchedule"
                        ? "StatsScheduleState"
                        : "ScheduleState"),
                  )?.ParameterValue ?? "DISABLED",
              }))
            : [],
        };
        break;
      case "list-stack-resources":
        r = {
          StackResourceSummaries: ["ExpirationSchedule", "StatsSchedule"].map(
            (k) => ({ LogicalResourceId: k, PhysicalResourceId: k }),
          ),
        };
        break;
      case "list-buckets":
        r = { Buckets: s.bucket ? [{ Name: s.bucket }] : [] };
        break;
      case "create-bucket":
        s.bucket = val("--bucket");
        write(op);
        break;
      case "list-distributions":
        r = s.d ? { DistributionList: { Items: [s.d] } } : {};
        break;
      case "list-origin-access-controls":
        r = s.o ? { OriginAccessControlList: { Items: [s.o] } } : {};
        break;
      case "get-bucket-location":
        break;
      case "put-public-access-block":
        write(op);
        break;
      case "get-public-access-block":
        r = {
          PublicAccessBlockConfiguration: {
            a: true,
            b: true,
            c: true,
            d: true,
          },
        };
        break;
      case "get-bucket-ownership-controls":
        r = {
          OwnershipControls: {
            Rules: [{ ObjectOwnership: "BucketOwnerEnforced" }],
          },
        };
        break;
      case "get-bucket-encryption":
        r = { ServerSideEncryptionConfiguration: { Rules: [{}] } };
        break;
      case "get-bucket-cors":
        r = s.cors || missing("NoSuchCORSConfiguration");
        break;
      case "get-bucket-lifecycle-configuration":
        r = s.life || missing("NoSuchLifecycleConfiguration");
        break;
      case "get-bucket-policy":
        r = s.policy || missing("NoSuchBucketPolicy");
        break;
      case "put-bucket-cors":
        s.cors = JSON.parse(val("--cors-configuration"));
        write(op);
        break;
      case "put-bucket-lifecycle-configuration":
        s.life = JSON.parse(val("--lifecycle-configuration"));
        write(op);
        break;
      case "put-bucket-policy":
        if (process.env.INTERRUPT) process.exit(2);
        s.policy = { Policy: val("--policy") };
        write(op);
        break;
      case "create-origin-access-control":
        s.o = { Id: "o", ...JSON.parse(val("--origin-access-control-config")) };
        r = { OriginAccessControl: s.o };
        write(op);
        break;
      case "create-distribution":
        s.d = {
          Id: "d",
          DomainName: "cdn",
          ...JSON.parse(val("--distribution-config")),
        };
        r = { Distribution: s.d };
        write(op);
        break;
      case "wait":
        break;
      default:
        throw Error(op);
    }
  }
  if (
    !fs.existsSync(p) ||
    s.writes.length > JSON.parse(fs.readFileSync(p)).writes.length
  )
    fs.writeFileSync(p, JSON.stringify(s));
  console.log(JSON.stringify(r));
}

test("interactive setup saves only after confirmation and reuses the name", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "zivo-setup-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(
    join(dir, "amplify.jsonc"),
    JSON.stringify({ name: "zivocommerce" }),
  );
  writeFileSync(
    join(dir, "aws"),
    "#!/usr/bin/env node\n(" + fake.toString() + ")()",
    { mode: 0o755 },
  );
  // Stop at the first build step, before any deployment.
  writeFileSync(join(dir, "npm"), "#!/bin/sh\nexit 42\n", { mode: 0o755 });
  const mock = join(dir, "terminal.cjs");
  writeFileSync(
    mock,
    `
    Object.defineProperty(process.stdin, "isTTY", {value:true});
    const answers = JSON.parse(process.env.ANSWERS);
    require("node:readline/promises").Interface.prototype.question = async function(prompt) {
      console.log(prompt);
      return answers.shift();
    };
  `,
  );
  const config = join(dir, "zivocommerce.deploy.json");
  function run(answers) {
    return spawnSync(
      process.execPath,
      ["--require", mock, join(process.cwd(), "scripts/deploy/index.mjs")],
      {
        cwd: dir,
        encoding: "utf8",
        timeout: 10000,
        env: {
          PATH: dir + ":" + process.env.PATH,
          STATE: join(dir, "state"),
          ZIVOCOMMERCE_ACCOUNT_ID: "111111111111",
          ANSWERS: JSON.stringify(answers),
        },
      },
    );
  }
  const cancel = run(["BAD", "myshop", "n"]);
  assert.match(cancel.stdout, /Use 3–30/);
  assert.match(cancel.stderr, /Cancelled/);
  assert.equal(existsSync(config), false);
  assert.match(run(["myshop", "y"]).stderr, /exit 42/);
  assert.deepEqual(JSON.parse(readFileSync(config)), {
    name: "myshop",
    region: "us-east-1",
  });
  const next = run(["n"]);
  assert.doesNotMatch(next.stdout, /App name/);
  assert.match(next.stdout, /myshop\/production/);
});

test("Amplify 243 shows a scoped read-only check without forwarding other options", () => {
  const args = [
    "amplifygen3",
    "deploy",
    "--app",
    "shop",
    "--env",
    "preview",
    "--yes",
  ];
  const hint = deploymentHint("aws", args, 243, "us-east-1");
  assert.match(hint, /The upload did not complete/);
  assert.match(
    hint,
    /aws amplifygen3 deployment list --app shop --env preview --region us-east-1/,
  );
  assert.doesNotMatch(hint, /--yes/);
  assert.equal(deploymentHint("aws", args, 1), "");
  assert.equal(deploymentHint("aws", ["amplifygen3", "delete"], 243), "");
  assert.equal(deploymentHint("npm", args, 243), "");
});

test("SAM arguments contain only non-secret parameters", () => {
  const branch = { Backend: { Url: "https://example.org" }, BranchArn: "arn" };
  const args = jobOverrides(branch, jobSettings(null, null, "preview", {}));
  assert.ok(!args.some((arg) => arg.startsWith("SmtpPassword=")));
  assert.ok(args.includes("ScheduleState=DISABLED"));
});

test("custom domains must route to the selected Amplify app and environment", () => {
  const app = "arn:aws:amplifygen3:us-east-1:111111111111:app/example";
  const prod = {
    Routing: {
      alias: { AliasArn: app + "/environment/production/alias/production" },
    },
  };
  assert.equal(matchesDomainTarget(prod, app, "production"), true);
  assert.equal(matchesDomainTarget(prod, app, "preview"), false);
  assert.equal(matchesDomainTarget(prod, app + "-other", "production"), false);
  assert.equal(
    matchesDomainTarget(
      { Routing: {}, EnvironmentName: "production" },
      app,
      "production",
    ),
    false,
  );
  assert.equal(
    matchesDomainTarget({ EnvironmentName: "preview" }, app, "preview"),
    true,
  );
});
