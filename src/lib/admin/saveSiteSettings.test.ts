import { beforeEach, expect, it, vi } from "vitest";
import { saveSiteSettings } from "./saveSiteSettings";

const { rpc, remove } = vi.hoisted(() => ({ rpc: vi.fn(), remove: vi.fn() }));
vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: () => ({ rpc }),
}));
vi.mock("@/lib/media/adminImageClient", () => ({ deleteAdminImages: remove }));
const asset =
  "zivo-gallery/storefrontsite/12345678-1234-1234-1234-123456789abc.png";
const entry = { key: "site.logoUrl", value: asset };
beforeEach(() => {
  vi.resetAllMocks();
});

it("saves several fields in one revision without writing a cache version", async () => {
  rpc.mockResolvedValue({ error: null });
  await saveSiteSettings(
    [entry, { key: "site.name", value: "Store" }],
    [asset],
  );
  expect(rpc).toHaveBeenCalledExactlyOnceWith("save_gen3_config_entries", {
    settings: { "site.logoUrl": asset, "site.name": "Store" },
  });
  expect(remove).not.toHaveBeenCalled();
});
it("cleans only fresh managed site uploads on a definite database rejection", async () => {
  rpc.mockResolvedValue({ error: { code: "22023", message: "rejected" } });
  await expect(
    saveSiteSettings(
      [entry],
      [asset, "/logo.png", asset.replace("/storefrontsite/", "/shelfitems/")],
    ),
  ).rejects.toThrow("rejected");
  expect(remove).toHaveBeenCalledExactlyOnceWith([asset]);
});
it("preserves the image if save confirmation is lost", async () => {
  rpc.mockRejectedValue(new Error("timeout"));
  await expect(saveSiteSettings([entry], [asset])).rejects.toThrow("timeout");
  expect(remove).not.toHaveBeenCalled();
});
