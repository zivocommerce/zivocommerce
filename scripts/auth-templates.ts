import { writeFile, mkdir, readFile } from "node:fs/promises";
import { fetchPublicConfig } from "../src/lib/config/fetchPublicConfig";
import { mergeSiteSettingsFromConfig } from "../src/config/siteSettings";
import { LOCALE_DEFINITIONS } from "../src/lib/kit/localeConfig";
import { renderAuthTemplate } from "../src/lib/email/authTemplate";

async function generate() {
  if (
    !process.env.AMPLIFY_BACKEND_URL &&
    !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  ) {
    const { local } = JSON.parse(await readFile("amplify.local.json", "utf8"));
    const endpoint = new URL(local.endpoint);
    if (!["localhost", "127.0.0.1"].includes(endpoint.hostname))
      throw Error("Expected a local backend");
    process.env.AMPLIFY_BACKEND_URL = endpoint.origin;
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY = "hpk_v1.local";
  }
  const config = await fetchPublicConfig(["site.name", "site.names"]);
  if (!config["site.name"]?.trim() && !config["site.names"]?.trim())
    throw Error("No storefront name configured. Templates unchanged.");
  const settings = mergeSiteSettingsFromConfig(config);
  await mkdir("email-templates", { recursive: true });
  for (const { url, lang } of LOCALE_DEFINITIONS) {
    for (const flow of ["verification", "resetPassword"] as const) {
      await writeFile(
        "email-templates/" + flow + (lang === "en" ? "" : "." + lang) + ".html",
        renderAuthTemplate(settings, url, flow),
      );
    }
  }
}
void generate();
