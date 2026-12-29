import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mediaPlan, emptyBucket } from "./clear.mjs";

test("clear refuses unattended execution and conflicting flags before AWS discovery", () => {
  for (const args of [["--apply"], ["--apply", "--check"], ["--yes"]]) {
    const result = spawnSync(
      process.execPath,
      ["scripts/deploy/clear.mjs", ...args],
      { env: { CI: "true" }, encoding: "utf8" },
    );
    assert.equal(result.status, 1);
    assert.match(result.stderr, /interactive terminal|Unknown option/);
  }
});
test("legacy media targets are scoped to one app and distribution", () => {
  const bucket = "store-media";
  const origin = {
    DomainName: "store-media.s3.us-east-1.amazonaws.com",
    OriginAccessControlId: "o",
  };
  const link = {
    IntegrationName: bucket,
    Apps: ["store"],
    ResourceConfiguration: { S3: { BucketArn: "arn:aws:s3:::" + bucket } },
  };
  const input = {
    name: "store",
    region: "us-east-1",
    bucket,
    links: [link],
    controls: [{ Name: bucket + "-oac", Id: "o" }],
    distributions: [{ Id: "cdn", Origins: { Quantity: 1, Items: [origin] } }],
  };
  assert.deepEqual(mediaPlan(input), {
    bucket,
    integration: bucket,
    cdn: "cdn",
    oac: "o",
  });
  assert.throws(
    () =>
      mediaPlan({ ...input, links: [{ ...link, Apps: ["store", "other"] }] }),
    /Shared/,
  );
  input.distributions.push({
    Id: "other",
    Origins: { Quantity: 1, Items: [{ ...origin, DomainName: "other" }] },
  });
  assert.throws(() => mediaPlan(input), /Shared OAC/);
});
test("abort incomplete uploads, remove versions and markers before deleting bucket", async () => {
  const ops = [];
  const version = { Key: "café", VersionId: "null" },
    marker = { Key: "café", VersionId: "v2" };
  await emptyBucket(async (op, ...args) => {
    ops.push(op);
    if (ops.length === 1) return { Uploads: [{ Key: "file", UploadId: "u" }] };
    if (ops.length === 4)
      return { Versions: [version], DeleteMarkers: [marker] };
    if (op === "delete-objects")
      assert.deepEqual(JSON.parse(readFileSync(args[1].slice(7))).Objects, [
        version,
        marker,
      ]);
    return {};
  });
  assert.deepEqual(ops, [
    "list-multipart-uploads",
    "abort-multipart-upload",
    "list-multipart-uploads",
    "list-object-versions",
    "delete-objects",
    "list-object-versions",
    "delete-bucket",
  ]);
});
test("partial deletes stop before bucket removal", async () => {
  await assert.rejects(
    emptyBucket(async (op) => {
      if (op === "list-object-versions")
        return { Versions: [{ Key: "file", VersionId: "v" }] };
      if (op === "delete-objects")
        return { Errors: [{ Code: "AccessDenied" }] };
      assert.equal(op, "list-multipart-uploads");
      return {};
    }),
    /AccessDenied/,
  );
});
