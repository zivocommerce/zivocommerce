import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

it("renders storefront HTML without a DOM or Lambda's optional require(ESM) support", () => {
  const html = execFileSync(
    process.execPath,
    [
      "--no-experimental-require-module",
      "--import",
      "tsx",
      "-e",
      `const {renderRichText} = require("./src/lib/richText/policy");
       const content = '<p class="zivo-note" style="color:red">Hello</p>' +
         '<script>untrusted</script>' +
         '<div class="zivo-youtube"><a href="https://www.youtube.com/watch?v=M7lc1UVf-VE">Video</a></div>';
       process.stdout.write(renderRichText(content));`,
    ],
    { encoding: "utf8" },
  );
  expect(html).toContain('<p class="zivo-note">Hello</p>');
  expect(html).toContain(
    'src="https://www.youtube-nocookie.com/embed/M7lc1UVf-VE"',
  );
  expect(html).not.toContain("untrusted");
});
