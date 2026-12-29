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
      const hint = live && !input ? deploymentHint(bin, args, code) : "";
      reject(
        new Error(
          bin +
            " " +
            args.slice(0, 2).join(" ") +
            ": " +
            (input ? "secret operation failed" : err.trim() || "exit " + code) +
            hint,
        ),
      );
    });
  });
}

export function deploymentHint(
  bin,
  args,
  code,
  region = process.env.AWS_REGION,
) {
  if (
    bin !== "aws" ||
    args[0] !== "amplifygen3" ||
    args[1] !== "deploy" ||
    code !== 243
  )
    return "";
  const target = ["--app", "--env"].flatMap((flag) => {
    const index = args.indexOf(flag);
    return index >= 0 && args[index + 1] ? [flag, args[index + 1]] : [];
  });
  if (region) target.push("--region", region);
  return [
    "",
    "Amplify deploy failed. Exit code 243 does not identify the cause on its own. Check the AWS error above.",
    'If you see "The upload did not complete", the CLI could not confirm that the file upload finished.',
    "Look up the deployment record first. Confirm the time and status of this deploy so you do not submit it again.",
    "  aws amplifygen3 deployment list " + target.join(" "),
    "If there is no record for this attempt and the upload did not finish, check the network, proxy, or VPN, then retry the original deploy command.",
  ].join("\n");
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
