import { clearLine, cursorTo } from "node:readline";

const pending = new Set();
const frames = "⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏";
let timer;
let visible = false;
const output = process.stderr;

function erase() {
  if (!visible) return;
  cursorTo(output, 0);
  clearLine(output, 0);
  visible = false;
}

function render() {
  const task = pending.values().next().value;
  const elapsed = performance.now() - task.start;
  if (elapsed < 400) return;
  const count = pending.size > 1 ? ` (+${pending.size - 1})` : "";
  const message = `${task.label}${count} · ${Math.floor(elapsed / 1000)}s`;
  const frame = frames[Math.floor(elapsed / 100) % frames.length];
  erase();
  output.write((frame + " " + message).slice(0, output.columns - 1));
  visible = true;
}

export function trackCommand(bin, args, live) {
  // Only display command names. Arguments can contain private configuration.
  const [service, operation, action] = args;
  const label =
    bin === "aws"
      ? [
          service,
          operation,
          service === "amplifygen3" || operation === "wait" ? action : null,
        ]
          .filter((part) => part && !part.startsWith("-"))
          .join(" ")
      : bin + " " + service;
  const start = performance.now();
  // Keep inherited terminal output intact and avoid escape codes in CI logs.
  if (
    live ||
    !output.isTTY ||
    !output.columns ||
    process.env.CI ||
    process.env.TERM === "dumb"
  ) {
    const heartbeat = setInterval(() => {
      const seconds = Math.floor((performance.now() - start) / 1000);
      output.write(`Still running: ${label} (${seconds}s)\n`);
    }, 15000);
    heartbeat.unref();
    return () => clearInterval(heartbeat);
  }

  const task = { label, start };
  pending.add(task);
  timer ??= setInterval(render, 100).unref();
  return () => {
    pending.delete(task);
    erase();
    if (!pending.size) {
      clearInterval(timer);
      timer = undefined;
    }
  };
}

export function successBanner(scope, seconds) {
  const title = `✓ Deployment successful · ${scope} · ${seconds}s`;
  if (!process.stdout.isTTY || process.env.CI || process.env.TERM === "dumb")
    return `\n${title}\n`;

  const line = "─".repeat(title.length + 4);
  const banner =
    process.stdout.columns > line.length + 2
      ? `╭${line}╮\n│  ${title}  │\n╰${line}╯`
      : title;
  return process.env.NO_COLOR
    ? `\n${banner}\n`
    : `\n\x1b[1;32m${banner}\x1b[0m\n`;
}
