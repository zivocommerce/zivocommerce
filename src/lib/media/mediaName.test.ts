import { afterEach, describe, expect, it, vi } from "vitest";
import { mediaFileName, mediaStem } from "./mediaName";
import { isManagedAdminImageKey, ADMIN_IMAGE_PREFIXES } from "./adminImages";
import { isManagedLibraryKey } from "./mediaLibraryTypes";
import { resolveSiteAssetUrl } from "@/lib/site/resolveSiteAssetUrl";
import { toStorageImageKey } from "@/lib/blog/storageCleanup";

const uuid = "12345678-1234-1234-1234-123456789abc";
afterEach(() => vi.unstubAllEnvs());

describe("public image names", () => {
  it("preserves descriptive words without exposing folders or trusting an extension", () => {
    expect(mediaStem("C:\\private\\示例 商品_2026.JPG")).toBe("示例-商品-2026");
    expect(mediaStem("../../promo/Big  Summer.Sale (2).PNG")).toBe(
      "big-summer-sale-2",
    );
    expect(mediaFileName("Sample Product.php", "jpg")).toMatch(
      /^sample-product-[a-f0-9-]{36}\.jpg$/,
    );
    expect(mediaFileName("🔥.png", "png")).toMatch(/^[a-f0-9-]{36}\.png$/);
    expect(mediaFileName("sample-product.jpg", "jpg")).not.toBe(
      mediaFileName("sample-product.jpg", "jpg"),
    );
  });
  it("keeps names bounded and readable in every image folder", () => {
    const name = mediaFileName("桌".repeat(200) + ".jpg", "jpg");
    expect(Buffer.byteLength(name)).toBeLessThan(256);
    for (const prefix of ADMIN_IMAGE_PREFIXES) {
      expect(isManagedAdminImageKey(prefix + "/" + name)).toBe(true);
      expect(isManagedAdminImageKey(prefix + "/" + uuid + ".png")).toBe(true);
    }
    expect(isManagedLibraryKey("zivo-gallery/vault/" + name)).toBe(true);
    expect(isManagedLibraryKey("zivo-gallery/vault/" + uuid + ".png")).toBe(
      true,
    );
  });
  it.each(["../", "a/", "a%2f", "a..", "x\\", "foo--", "a".repeat(49) + "-"])(
    "rejects invalid prefixes %s",
    (prefix) => {
      const name = prefix + uuid + ".jpg";
      expect(isManagedAdminImageKey("zivo-gallery/shelfitems/" + name)).toBe(
        false,
      );
      expect(isManagedLibraryKey("zivo-gallery/vault/" + name)).toBe(false);
    },
  );
  it("round trips escaped CDN keys without adding a cache version", () => {
    vi.stubEnv("NEXT_PUBLIC_MEDIA_BASE_URL", "https://cdn.example.test");
    const key = "zivo-gallery/storefrontsite/商店-logo-" + uuid + ".png";
    const url = resolveSiteAssetUrl(key, "Logo", "9");
    expect(url).toBe("https://cdn.example.test/" + encodeURI(key));
    expect(toStorageImageKey(url)).toBe(key);
  });
});
