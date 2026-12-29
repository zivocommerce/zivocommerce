import { readFileSync } from "node:fs";
import { isDeepStrictEqual as equal } from "node:util";
import { aws, check, optional, single, run } from "./aws.mjs";

const template = (name) =>
  JSON.parse(readFileSync("infra/media/" + name + ".json", "utf8"));
export function findDistribution(items, origin, url) {
  const d = single(
    items,
    (x) => x.Origins.Items.some((o) => o.DomainName === origin),
    "CloudFront origin",
  );
  if (url)
    check(
      d &&
        ("https://" + d.DomainName === url ||
          d.Aliases?.Items?.some((a) => "https://" + a === url)),
      "Existing media URL does not match this bucket's distribution.",
    );
  return d;
}
export async function media({
  name,
  env,
  account,
  region,
  vars,
  config,
  site,
  apply,
  target,
}) {
  const prefix = name + "-" + env;
  const bucket =
    vars.BUCKET_NAME?.Value ||
    config.bucketName ||
    prefix + "-media-" + account;
  check(
    !config.bucketName || config.bucketName === bucket,
    "Configured bucket conflicts with active integration.",
  );
  check(
    /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket),
    "Invalid bucket name or name too long",
  );
  const integration = vars.BUCKET_NAME?.SourceIntegrationName || bucket;
  const url = vars.NEXT_PUBLIC_MEDIA_BASE_URL?.Value;
  const origin = bucket + ".s3." + region + ".amazonaws.com";
  const s3 = (operation, ...args) =>
    aws(
      "s3api",
      operation,
      "--bucket",
      bucket,
      "--expected-bucket-owner",
      account,
      ...args,
    );
  const cf = (...args) => aws("cloudfront", ...args);
  const [buckets, dist, controls, links] = await Promise.all([
    aws("s3api", "list-buckets"),
    cf("list-distributions"),
    cf("list-origin-access-controls"),
    aws("amplifygen3", "integration", "list"),
  ]);
  const exists = buckets.Buckets.some((b) => b.Name === bucket);
  if (!vars.BUCKET_NAME) {
    check(
      !vars.BUCKET_REGION && !url,
      "Partial media settings; restore the original integration first",
    );
    check(
      !buckets.Buckets.some(
        (b) =>
          b.Name === name + "-media" &&
          b.Name !== bucket &&
          env === "production",
      ),
      "Legacy bucket found; specify bucketName explicitly",
    );
    check(
      !links.integrations.some(
        (x) =>
          x.ResourceConfiguration?.S3?.BucketArn === "arn:aws:s3:::" + bucket &&
          x.IntegrationName !== integration,
      ),
      "Bucket already registered under another integration",
    );
  }
  const link = links.integrations.find(
    (x) => x.IntegrationName === integration,
  );
  check(
    !link ||
      link.ResourceConfiguration?.S3?.BucketArn === "arn:aws:s3:::" + bucket,
    "Conflicting S3 integration",
  );
  check(
    !vars.BUCKET_NAME ||
      (exists &&
        link &&
        vars.BUCKET_NAME.SourceIntegrationName &&
        vars.BUCKET_REGION?.Value === region),
    "Incomplete or mismatched S3 integration",
  );
  let d = findDistribution(dist.DistributionList?.Items ?? [], origin, url);
  const oacName = bucket + "-oac";
  let oac = single(
    controls.OriginAccessControlList?.Items ?? [],
    (x) => x.Name === oacName,
    "OAC",
  );
  if (d) {
    const source = d.Origins.Items[0];
    check(
      exists &&
        d.Enabled &&
        d.Origins.Quantity === 1 &&
        source.OriginAccessControlId &&
        !source.OriginPath,
      "Unexpected CloudFront origin",
    );
    oac = controls.OriginAccessControlList?.Items?.find(
      (x) => x.Id === source.OriginAccessControlId,
    );
    check(oac, "Unknown OAC");
  }
  if (oac)
    check(
      oac.SigningBehavior === "always" &&
        oac.SigningProtocol === "sigv4" &&
        oac.OriginAccessControlOriginType === "s3",
      "Unexpected OAC settings",
    );
  console.log(
    "S3",
    bucket,
    exists ? "reuse" : "create",
    "OAC",
    oac?.Id ?? "create",
    "CDN",
    d?.Id ?? "create",
    d?.DomainName ?? "",
  );
  if (!exists) {
    check(!link && !d, "Missing bucket for existing resources");
    if (!apply) return;
    await aws(
      "s3api",
      "create-bucket",
      "--bucket",
      bucket,
      ...(region === "us-east-1"
        ? []
        : ["--create-bucket-configuration", "LocationConstraint=" + region]),
    );
    await s3(
      "put-public-access-block",
      "--public-access-block-configuration",
      "BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true",
    );
  }
  const [loc, block, owner, enc, cors, life, policy] = await Promise.all([
    s3("get-bucket-location"),
    s3("get-public-access-block"),
    s3("get-bucket-ownership-controls"),
    s3("get-bucket-encryption"),
    optional(s3("get-bucket-cors"), /\(NoSuchCORSConfiguration\)/),
    optional(
      s3("get-bucket-lifecycle-configuration"),
      /\(NoSuchLifecycleConfiguration\)/,
    ),
    optional(s3("get-bucket-policy"), /\(NoSuchBucketPolicy\)/),
  ]);
  check(
    (loc.LocationConstraint || "us-east-1") === region &&
      Object.values(block.PublicAccessBlockConfiguration).filter(Boolean)
        .length === 4 &&
      owner.OwnershipControls.Rules[0].ObjectOwnership ===
        "BucketOwnerEnforced" &&
      enc.ServerSideEncryptionConfiguration.Rules.length,
    "Check bucket region, privacy, ownership and encryption",
  );
  const desired = template("cors");

  const rule = template("lifecycle").Rules[0];
  const actual = life?.Rules.find((r) => r.ID === rule.ID);
  check(
    !actual || equal(actual, rule),
    "Existing expiry rule differs; review manually",
  );
  const missingOrigins = (current, origins) =>
    origins.filter(
      (u) =>
        !current?.CORSRules.some(
          (r) =>
            r.AllowedOrigins.includes(u) &&
            r.AllowedMethods.includes("PUT") &&
            desired.CORSRules[0].AllowedHeaders.every((h) =>
              r.AllowedHeaders.includes(h),
            ),
        ),
    );
  const missing = missingOrigins(cors, [
    ...(site ? [site] : []),
    ...(config.extraOrigins ?? []),
  ]);
  const policyFor = (id) =>
    JSON.parse(
      JSON.stringify(template("bucket-policy"))
        .replaceAll("REPLACE_BUCKET", bucket)
        .replaceAll("REPLACE_ACCOUNT", account)
        .replaceAll("REPLACE_DISTRIBUTION", id),
    );
  check(
    !policy || (d && equal(JSON.parse(policy.Policy), policyFor(d.Id))),
    "Bucket policy differs; refusing to overwrite",
  );
  console.log(
    "Missing media settings:",
    [
      missing.length && "CORS",
      !actual && "lifecycle",
      !policy && "policy",
      !vars.BUCKET_NAME && "integration",
      !url && "URL",
    ]
      .filter(Boolean)
      .join(", ") || "none",
  );
  if (!apply) return;
  const addOrigins = async (current, origins) => {
    if (!origins.length) return;
    await s3(
      "put-bucket-cors",
      "--cors-configuration",
      JSON.stringify({
        CORSRules: [
          ...(current?.CORSRules ?? []),
          { ...desired.CORSRules[0], AllowedOrigins: origins },
        ],
      }),
    );
  };
  await addOrigins(cors, missing);
  if (!actual)
    await s3(
      "put-bucket-lifecycle-configuration",
      "--lifecycle-configuration",
      JSON.stringify({ Rules: [...(life?.Rules ?? []), rule] }),
    );
  if (!oac)
    oac = (
      await cf(
        "create-origin-access-control",
        "--origin-access-control-config",
        JSON.stringify({
          Name: oacName,
          Description: prefix,
          SigningProtocol: "sigv4",
          SigningBehavior: "always",
          OriginAccessControlOriginType: "s3",
        }),
      )
    ).OriginAccessControl;
  if (!d)
    d = (
      await cf(
        "create-distribution",
        "--distribution-config",
        JSON.stringify({
          CallerReference: bucket + "-media-v1",
          Comment: prefix + " media",
          Enabled: true,
          IsIPV6Enabled: true,
          HttpVersion: "http2and3",
          PriceClass: "PriceClass_All",
          Origins: {
            Quantity: 1,
            Items: [
              {
                Id: "media",
                DomainName: origin,
                OriginAccessControlId: oac.Id,
                S3OriginConfig: { OriginAccessIdentity: "" },
              },
            ],
          },
          DefaultCacheBehavior: {
            TargetOriginId: "media",
            ViewerProtocolPolicy: "redirect-to-https",
            Compress: true,
            CachePolicyId: "658327ea-f89d-4fab-a63d-7e88639e58f6",
            AllowedMethods: {
              Quantity: 2,
              Items: ["GET", "HEAD"],
              CachedMethods: { Quantity: 2, Items: ["GET", "HEAD"] },
            },
          },
        }),
      )
    ).Distribution;
  if (!policy)
    await s3("put-bucket-policy", "--policy", JSON.stringify(policyFor(d.Id)));
  if (!vars.BUCKET_NAME)
    await run("aws", [
      "amplifygen3",
      "integration",
      "connect",
      "s3",
      "--name",
      integration,
      "--id",
      bucket,
      ...target,
    ]);
  if (!url)
    await run("aws", [
      "amplifygen3",
      "var",
      "set",
      "NEXT_PUBLIC_MEDIA_BASE_URL",
      "https://" + d.DomainName,
      ...target,
    ]);
  console.log("CDN", d.DomainName);
  await cf("wait", "distribution-deployed", "--id", d.Id);
  // Amplify assigns the website origin only after the first deployment.
  return async (origin) => {
    const current = await optional(
      s3("get-bucket-cors"),
      /\(NoSuchCORSConfiguration\)/,
    );
    await addOrigins(current, missingOrigins(current, [origin]));
  };
}
