import { expect, it } from "vitest";
import { ADMIN_IMAGE_PREFIXES } from "./adminImages";
import { LIBRARY_ASSET_PREFIX } from "../blog/storageCleanup";
import policy from "../../../infra/media/bucket-policy.json";
import lifecycle from "../../../infra/media/lifecycle.json";
import cors from "../../../infra/media/cors.json";

it("grants CloudFront only published prefixes and expires only staging", () => {
  const root = "arn:aws:s3:::REPLACE_BUCKET/";
  const allow = policy.Statement.filter((s) => s.Effect === "Allow");
  expect(allow).toHaveLength(1);
  expect(allow[0].Resource.sort()).toEqual(
    [
      ...ADMIN_IMAGE_PREFIXES.map((prefix) => root + prefix + "/*"),
      root + LIBRARY_ASSET_PREFIX + "*",
    ].sort(),
  );
  const staging = "zivo-gallery/vault-hold/";
  expect(
    policy.Statement.find((s) => s.Sid === "DenyPrivateMediaToCloudFront"),
  ).toMatchObject({
    Effect: "Deny",
    Principal: { Service: "cloudfront.amazonaws.com" },
    Resource: [root + "helpdesk-sealed/*", root + staging + "*"],
  });
  expect(lifecycle.Rules).toMatchObject([
    { Filter: { Prefix: staging }, Expiration: { Days: 1 } },
  ]);
  expect(cors.CORSRules[0].AllowedOrigins).not.toContain("*");
});
