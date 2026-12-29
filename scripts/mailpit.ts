import { execFileSync } from "node:child_process";
// amplify.local.json exposes the Mailpit UI port, not the SMTP listener.
export function mailpitPort(name: string) {
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw new Error("Invalid local project");
  const mapping = execFileSync(
    "docker",
    ["port", "amplify_" + name + "_mailpit", "1025/tcp"],
    { encoding: "utf8", timeout: 5000 },
  );
  const port = mapping.match(/^127\.0\.0\.1:(\d+)$/m);
  if (!port) throw new Error("Local Mailpit unavailable");
  return Number(port[1]);
}
