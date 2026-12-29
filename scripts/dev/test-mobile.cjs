// Requires playwright-core and local Chrome. No order is submitted.
const assert = require("node:assert/strict");
const { chromium, devices } = require("playwright-core");
const { local } = require("../../amplify.local.json");
const base = `http://localhost:${local.frontend_port}`;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    await Promise.all(
      ["iPhone SE", "iPhone 13", "Pixel 5", "iPad Mini"].map(async (device) => {
        const p = await b.newPage({ ...devices[device] });
        p.setDefaultTimeout(15000);
        const check = async (name) => {
          await p.waitForTimeout(1100);
          const metrics = await p.evaluate(() => [
            innerWidth,
            document.documentElement.scrollWidth,
            document.body.innerText.includes("Application error"),
          ]);
          assert.deepEqual(
            metrics,
            [metrics[0], metrics[0], false],
            device + " " + name,
          );
          console.log("PASS", device, name, metrics[0]);
        };
        await p.goto(`${base}/product/vecaro-pebble-buds`, {
          waitUntil: "domcontentloaded",
        });
        await p.waitForLoadState("load");
        await check("detail");
        await p
          .getByRole("button", { name: /add to cart/i })
          .first()
          .click();
        await p
          .getByText("Item is in your cart.", { exact: true })
          .first()
          .waitFor();
        await p.goto(`${base}/cart`, {
          waitUntil: "domcontentloaded",
        });
        await check("cart");
        await p
          .getByRole("button", { name: /checkout/i })
          .first()
          .click();
        await p.locator("input[type=email]").waitFor();
        await check("checkout");
        await p.getByText("Pickup", { exact: true }).click();
        await check("pickup");
        await p
          .getByText("Zivo Devices Demo Counter", { exact: true })
          .first()
          .waitFor();
      }),
    );
  } finally {
    await b.close();
  }
})();
