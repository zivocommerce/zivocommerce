import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "node_modules", "zivo-purify-bundle");
const outfile = path.join(outDir, "index.cjs");

function fail(message) {
  console.error(message);
  process.exit(1);
}

let esbuild;
try {
  esbuild = require("esbuild");
} catch {
  fail("esbuild is required to bundle the HTML sanitizer.");
}

const cssPath = path.join(
  root,
  "node_modules/jsdom/lib/jsdom/browser/default-stylesheet.css",
);
const workerPath = path.join(
  root,
  "node_modules/jsdom/lib/jsdom/living/xhr/xhr-sync-worker.js",
);
const entry = path.join(
  root,
  "node_modules/isomorphic-dompurify/dist/index.js",
);
const cssTreeCjs = path.join(root, "node_modules/css-tree/cjs/index.cjs");

for (const file of [cssPath, workerPath, entry, cssTreeCjs]) {
  if (!fs.existsSync(file)) fail("Missing sanitizer dependency: " + file);
}

const css = fs.readFileSync(cssPath, "utf8");

fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  absWorkingDir: root,
  entryPoints: [entry],
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile,
  external: ["canvas"],
  alias: {
    "css-tree": cssTreeCjs,
  },
  logLevel: "error",
  plugins: [
    {
      name: "inline-jsdom-css",
      setup(build) {
        build.onLoad({ filter: /computed-style\.js$/ }, async (args) => {
          let source = await fs.promises.readFile(args.path, "utf8");
          const next = source.replace(
            /const defaultStyleSheet = fs\.readFileSync\([\s\S]*?\);/,
            "const defaultStyleSheet = " + JSON.stringify(css) + ";",
          );
          if (next === source) {
            throw new Error(
              "jsdom default stylesheet load changed; update scripts/bundle-purify.mjs",
            );
          }
          return { contents: next, loader: "js" };
        });
      },
    },
  ],
});

fs.copyFileSync(workerPath, path.join(outDir, "xhr-sync-worker.js"));
fs.writeFileSync(
  path.join(outDir, "package.json"),
  JSON.stringify(
    {
      name: "zivo-purify-bundle",
      private: true,
      main: "index.cjs",
    },
    null,
    2,
  ) + "\n",
);
