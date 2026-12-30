import { aws, check, run } from "./aws.mjs";

export function matchesDomainTarget(domain, appArn, env) {
  // Gen 3 reports the environment inside the routing alias ARN.
  if (domain.Routing) {
    const alias = domain.Routing.alias?.AliasArn;
    const prefix = `${appArn}/environment/${env}/alias/`;
    return (
      typeof alias === "string" &&
      alias.startsWith(prefix) &&
      /^[^/]+$/.test(alias.slice(prefix.length))
    );
  }
  return domain.EnvironmentName === env;
}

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
    !existing || matchesDomainTarget(existing, app.AppArn, ctx.env),
    `Cannot verify that ${domain} targets ${ctx.name}/${ctx.env}. Check Amplify domain routing.`,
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
