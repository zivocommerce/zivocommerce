import { readFile } from "node:fs/promises";
import { createTransport } from "nodemailer";
import { mailpitPort } from "./mailpit";
import { LOCALE_DEFINITIONS } from "../src/lib/kit/localeConfig";

async function preview() {
  const lang = process.argv[2] ?? "en";
  if (!LOCALE_DEFINITIONS.some((item) => item.lang === lang))
    throw Error("Expected en, zh, ja or ko");
  const { project } = JSON.parse(await readFile("amplify.local.json", "utf8"));
  const transport = createTransport({
    host: "127.0.0.1",
    port: mailpitPort(project.name),
    secure: false,
    ignoreTLS: true,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
  for (const flow of ["resetPassword", "verification"]) {
    const source = await readFile(
      "email-templates/" + flow + (lang === "en" ? "" : "." + lang) + ".html",
      "utf8",
    );
    const subject = source.match(/^\{\{!subject: (.+)\}\}/)?.[1];
    if (!subject) throw Error("Missing subject");
    const html = source
      .slice(source.indexOf("\n") + 1)
      .replaceAll(
        /\{\{(?:confirmationUrl|resetUrl)\}\}/g,
        "https://example.invalid/" + flow,
      );
    await transport.sendMail({
      from: "preview@example.invalid",
      to: "design@example.invalid",
      subject: "[Preview] " + subject,
      html,
    });
    console.log("Mailpit preview:", subject);
  }
}
void preview();
