import { afterEach, expect, it, vi } from "vitest";
import { POST, DELETE } from "./route";
import {
  readLocalAdminImage,
  deleteLocalAdminImages,
} from "@/lib/media/localAdminImages.server";
import { uploadAdminImage } from "@/lib/media/adminImageClient";

vi.mock("@/lib/admin/gen3AdminAccess.server", () => ({
  readGen3RequestAdmin: async () => ({ access: "admin", token: "a.b.c" }),
}));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each(["zivo-gallery/shelfitems", "zivo-gallery/pennants"] as const)(
  "uploads, reads and removes a named local file under %s",
  async (prefix) => {
    vi.stubEnv("BUCKET_NAME", "");
    vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
      POST(new Request("http://localhost" + url, init)),
    );
    const bytes = Buffer.from("89504e470d0a1a0a", "hex");
    const key = await uploadAdminImage(
      new File([bytes], "白色 Sample Product.PNG", { type: "image/png" }),
      prefix,
    );
    try {
      expect(key).toMatch(
        /^zivo-gallery\/(shelfitems|pennants)\/白色-sample-product-[a-f0-9-]{36}\.png$/,
      );
      expect(await readLocalAdminImage(key)).toEqual(bytes);
      const response = await DELETE(
        new Request("http://localhost/api/admin/images", {
          method: "DELETE",
          headers: { cookie: "session=admin" },
          body: JSON.stringify([key]),
        }),
      );
      expect(response.status).toBe(204);
      expect(await readLocalAdminImage(key)).toBeNull();
    } finally {
      await deleteLocalAdminImages([key]);
    }
  },
);
