import { afterEach, expect, it, vi } from "vitest";
import { uploadAdminImage } from "./adminImageClient";

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([
  [403, "text/html; charset=utf-8", "<!DOCTYPE html>", "Image upload failed"],
  [400, "application/json", '{"message":"Invalid image"}', "Invalid image"],
  [200, "application/json", '{"key":"invalid"}', "Image upload failed"],
  [502, null, null, "Image upload failed"],
] as const)(
  "logs the HTTP status and content type on upload failure (%i)",
  async (status, contentType, body, message) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(body, {
          status,
          headers: contentType ? { "Content-Type": contentType } : {},
        }),
    );

    await expect(
      uploadAdminImage(
        new File(["<svg/>"], "favicon.svg", { type: "image/svg+xml" }),
        "zivo-gallery/storefrontsite",
      ),
    ).rejects.toThrow(message);
    expect(log).toHaveBeenCalledWith("POST /api/admin/images failed", {
      status,
      contentType,
    });
  },
);
