import { spawn } from "node:child_process";
import { trackCommand } from "./progress.mjs";

export function run(bin, args, { input, live = false, cwd } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd,
      stdio: ["pipe", live ? "inherit" : "pipe", live ? "inherit" : "pipe"],
    });
    const stop = trackCommand(bin, args, live);
    child.once("error", stop);
    child.once("close", stop);
    let out = "",
      err = "";
    child.stdout?.on("data", (x) => (out += x));
    child.stderr?.on("data", (x) => (err += x));
    child.on("error", reject);
    child.stdin.on("error", () => {});
    child.stdin.end(input);
    child.on("close", (code) => {
      if (code === 0) return resolve(out.trim());
      reject(
        new Error(
          bin +
            " " +
            args.slice(0, 2).join(" ") +
            ": " +
            (input ? "secret operation failed" : err.trim() || "exit " + code),
        ),
      );
    });
  });
}
export async function aws(...args) {
  const data = await run("aws", [...args, "--output", "json"]);
  return data ? JSON.parse(data) : {};
}
export async function optional(p, missing) {
  try {
    return await p;
  } catch (e) {
    if (!missing.test(e.message)) throw e;
    return null;
  }
}
export function check(ok, message) {
  if (!ok) throw new Error(message);
}
export function single(items, test, label) {
  const matches = items.filter(test);
  check(
    matches.length <= 1,
    "Ambiguous " + label + "; refusing to create or replace resources.",
  );
  return matches[0];
}
