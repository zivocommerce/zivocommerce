#!/usr/bin/env node
/**
 * Check local stylesheet imports and report the shared storefront source size.
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const STYLES_ROOT = path.join(ROOT, "src/styles");
const IMPORT_RE = /^(?:url\()?['"]([^'"]+)['"]\)?/;

function walkCss(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(full, out);
    else if (entry.name.endsWith(".css")) out.push(full);
  }
  return out;
}

const missing = [];
const imports = new Map();
const sizes = new Map();
for (const file of walkCss(STYLES_ROOT)) {
  const text = readFileSync(file, "utf8");
  const dependencies = [];
  imports.set(file, dependencies);
  sizes.set(file, Buffer.byteLength(text));
  const sheet = postcss.parse(text, { from: file });
  sheet.walkAtRules("import", ({ params }) => {
    const spec = params.match(IMPORT_RE)?.[1]?.trim();
    if (!spec || /^(?:https?:|data:|~|package:|\/\/)/.test(spec)) return;
    const resolved = path.resolve(path.dirname(file), spec);
    dependencies.push(resolved);
    if (!existsSync(resolved)) {
      missing.push(`${path.relative(ROOT, file)} -> ${spec}`);
    }
  });
}

if (missing.length) {
  console.error("Missing CSS @import targets:");
  for (const line of missing) console.error(`  ${line}`);
  process.exit(1);
}

const checked = new Set();
const visiting = new Set();
function check(file) {
  if (visiting.has(file)) {
    throw new Error("Circular CSS import at " + path.relative(ROOT, file));
  }
  if (checked.has(file) || !imports.has(file)) return;
  visiting.add(file);
  for (const child of imports.get(file)) check(child);
  visiting.delete(file);
  checked.add(file);
}

// Count each shared dependency once. This measures source files before bundling.
check(path.join(STYLES_ROOT, "frontend/default/zivo/index.css"));
const bytes = [...checked].reduce((sum, file) => sum + sizes.get(file), 0);
console.log(
  `Zivo shared CSS: ${checked.size} files, ${bytes} source bytes.`,
);
for (const file of imports.keys()) check(file);
console.log(`CSS syntax and import checks passed (${checked.size} files).`);
