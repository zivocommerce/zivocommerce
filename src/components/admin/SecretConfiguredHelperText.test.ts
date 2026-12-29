import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TextField } from "@mui/material";
import { expect, it, vi } from "vitest";
import SecretConfiguredHelperText from "./SecretConfiguredHelperText";

// Use MUI's CommonJS entry in Node for react-transition-group resolution.
vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});

vi.mock("next-intl", () => ({ useTranslations: () => () => "Configured" }));

it.each([true, false])(
  "renders valid paragraph content when configured=%s",
  (configured) => {
    const html = renderToStaticMarkup(
      createElement(TextField, {
        type: "password",
        helperText: createElement(SecretConfiguredHelperText, {
          configured,
          keepText: "Keep existing",
          emptyText: "Enter a key",
        }),
      }),
    );
    const paragraph = html.match(
      /<p\b[^>]*MuiFormHelperText[^>]*>([\s\S]*?)<\/p>/,
    )?.[1];
    expect(paragraph).toContain(configured ? "Keep existing" : "Enter a key");
    expect(paragraph).not.toMatch(/<div\b/);
    if (configured) expect(paragraph).toMatch(/<span[^>]*MuiChip-root/);
  },
);
