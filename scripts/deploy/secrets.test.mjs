import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { selectNames, validateValue, saveSecrets } from "./secrets.mjs";
import { withMailParameters } from "./jobs.mjs";

test("select single credentials, groups and combined changes without duplicates", () => {
  assert.deepEqual(selectNames("smtp_password"), ["SMTP_PASSWORD"]);
  assert.deepEqual(selectNames("1,STRIPE_TEST_SECRET_KEY 8"), [
    "STRIPE_TEST_PUBLISHABLE_KEY",
    "STRIPE_TEST_SECRET_KEY",
    "STRIPE_TEST_WEBHOOK_SECRET",
    "BLOG_API_TOKEN",
  ]);
  const names = JSON.parse(readFileSync("src/config/secretNames.json", "utf8"));
  assert.deepEqual(selectNames("all").sort(), Object.values(names).sort());
  assert.throws(() => selectNames("1,UNKNOWN"));
  assert.ok(validateValue("STRIPE_TEST_SECRET_KEY", "sk_live_demo"));
  assert.ok(validateValue("SMTP_PORT", "65536"));
  assert.equal(
    validateValue("STRIPE_TEST_PUBLISHABLE_KEY", "pk_test_demo"),
    null,
  );
});
test("use stdin only, preserve target, stop at the first failed write", async () => {
  const calls = [];
  const target = ["--app", "example", "--env", "preview"];
  await assert.rejects(
    saveSecrets(
      target,
      {
        SMTP_USERNAME: "example-user",
        SMTP_PASSWORD: "example-pass",
        EMAIL_FROM_NAME: "dont-run",
      },
      async (bin, args, { input }) => {
        calls.push({ bin, args, input });
        if (calls.length === 2) throw Error(input);
      },
    ),
    (err) =>
      err.message.includes("SMTP_PASSWORD") &&
      !err.message.includes("example-pass"),
  );
  assert.equal(calls.length, 2);
  assert.deepEqual(calls[1], {
    bin: "aws",
    args: ["amplifygen3", "var", "set", "SMTP_PASSWORD", "--secret", ...target],
    input: "example-pass",
  });
});
test("worker update includes only changed mail fields and cleans up even on failure", async () => {
  let path;
  await assert.rejects(
    withMailParameters(
      { SMTP_PASSWORD: "pass with spaces", BLOG_API_TOKEN: "no" },
      async ([url]) => {
        path = new URL(url);
        assert.equal(statSync(path).mode & 0o777, 0o600);
        assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), {
          SmtpPassword: "pass with spaces",
        });
        throw new Error("SAM failed");
      },
    ),
    /SAM failed/,
  );
  assert.equal(existsSync(path), false);
});
