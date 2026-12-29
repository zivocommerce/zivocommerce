import { describe, expect, it } from "vitest";
import { validateLiveChatEmbedScript } from "./liveChat";

describe("validateLiveChatEmbedScript", () => {
  it("returns stable error codes for admin copy", () => {
    expect(validateLiveChatEmbedScript("")).toMatchObject({
      ok: false,
      code: "empty",
    });
    expect(
      validateLiveChatEmbedScript('<script src="http://example.com/chat.js">'),
    ).toMatchObject({ ok: false, code: "httpsOnly" });
    expect(
      validateLiveChatEmbedScript("<script>window.chat = true;</script>"),
    ).toMatchObject({ ok: false, code: "noHttpsUrl" });
  });

  it("accepts a usual https chat snippet", () => {
    expect(
      validateLiveChatEmbedScript(
        '<script src="https://embed.tawk.to/abc/default"></script>',
      ),
    ).toMatchObject({ ok: true, unknownHosts: [] });
  });
});
