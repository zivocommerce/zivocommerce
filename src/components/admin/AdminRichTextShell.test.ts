// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import zh from "@/i18n/locales/admin/zh.json";
import en from "@/i18n/locales/admin/en.json";
import AdminRichTextShell from "./AdminRichTextShell";

vi.mock("./MediaLibraryDialog", () => ({ default: () => null }));

function Form({ variant }: { variant: "article" | "product" }) {
  const [content, setContent] = useState(
    '<script>example</script><p class="zivo-note other" id="custom" style="color:red">Body</p>',
  );
  return createElement(AdminRichTextShell, {
    variant,
    content,
    onChange: setContent,
    labels: {
      html: "HTML",
      edit: "Edit",
      preview: "Preview",
      htmlHint: "Source",
      previewHint: "Preview",
    },
  });
}

it.each([
  ["zh", zh, "product"],
  ["en", en, "article"],
] as const)(
  "shows Gen 3 issues and only changes the %s source on request",
  async (locale, admin, variant) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);
    try {
      const providerProps = {
        locale,
        timeZone: "UTC",
        messages: { admin },
        children: createElement(Form, { variant }),
      };
      await act(async () => {
        root.render(createElement(NextIntlClientProvider, providerProps));
      });
      const button = (text: string) =>
        Array.from(container.querySelectorAll("button")).find(
          (el) => el.textContent === text,
        )!;
      expect(container.querySelector('[role="alert"]')?.textContent).toContain(
        "Gen 3",
      );
      const alert = container.querySelector('[role="alert"]')!;
      for (const detail of [
        "XSS",
        "<script>",
        "p[style]",
        "p[id]",
        "class=other",
      ])
        expect(alert.textContent).toContain(detail);
      expect(container.querySelector("script")).toBeNull();
      expect(button("Edit").disabled).toBe(true);
      expect(container.querySelector(".zivo-note")?.outerHTML).toBe(
        '<p class="zivo-note">Body</p>',
      );
      await act(async () => button("HTML").click());
      const source = container.querySelector("textarea")!;
      expect(source.value).toContain('id="custom"');
      expect(source.getAttribute("aria-invalid")).toBe("true");
      await act(async () => button(admin.richText.clean).click());
      expect(source.value).toBe('<p class="zivo-note">Body</p>');
      expect(button("Edit").disabled).toBe(false);
      expect(container.querySelector('[role="alert"]')).toBeNull();
    } finally {
      await act(async () => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    }
  },
);
vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("@/styles/rich-text.css", () => ({}));
