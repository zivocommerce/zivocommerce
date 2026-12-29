import { aws, check, run } from "./aws.mjs";

export async function planDomain(ctx, app) {
  const { domain } = ctx.config;
  if (domain === undefined) return;
  check(
    typeof domain === "string" &&
      domain.length <= 64 &&
      /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain) &&
      !/(^|\.)amplify\.app$/.test(domain),
    "Use a domain you own, such as shop.example.com",
  );
  const domains = app
    ? (await aws("amplifygen3", "domain", "list", "--app", ctx.name)).domains
    : [];
  const existing = domains.find((d) => d.DomainName === domain);
  check(
    !existing || existing.EnvironmentName === ctx.env,
    "Custom domain already has a different target",
  );
  console.log(
    "Custom domain",
    domain,
    existing ? "reuse" : "add (automatic DNS detection)",
  );
  return async () => {
    await run(
      "aws",
      [
        "amplifygen3",
        "domain",
        existing ? "get" : "add",
        domain,
        ...(existing ? ["--app", ctx.name] : ctx.target),
      ],
      { live: true },
    );
  };
}
