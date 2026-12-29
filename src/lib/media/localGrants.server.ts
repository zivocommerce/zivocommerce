import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  mkdir,
  readFile,
  writeFile,
  rm,
  readdir,
  stat,
} from "node:fs/promises";
import path from "node:path";
import { root, localAdminImageAvailable } from "./localAdminImages.server";
import {
  isManagedLibraryKey,
  LIBRARY_MEDIA_EXTENSIONS,
  MAX_LIBRARY_FILE_BYTES,
  type LibraryContentType,
} from "./mediaLibraryTypes";

export const supportKey =
  /^helpdesk-sealed\/[a-f0-9-]{36}\/[a-f0-9-]{36}\.(jpg|png|webp|gif)$/;
const staging = "zivo-gallery/vault-hold/";
function privatePath(key: string) {
  if (
    !localAdminImageAvailable() ||
    !(
      supportKey.test(key) ||
      (key.startsWith(staging) &&
        isManagedLibraryKey(key.replace(staging, "zivo-gallery/vault/")))
    )
  )
    throw new Error("Invalid private media key");
  return path.join(root, key);
}

export async function inspectLocal(key: string) {
  const bytes = await readFile(/* turbopackIgnore: true */ privatePath(key));
  const contentType = (
    Object.keys(LIBRARY_MEDIA_EXTENSIONS) as LibraryContentType[]
  ).find((type) => key.endsWith("." + LIBRARY_MEDIA_EXTENSIONS[type]));
  return { bytes, size: bytes.length, contentType, etag: undefined };
}

export function removeLocalStage(key: string) {
  return rm(/* turbopackIgnore: true */ privatePath(key), { force: true });
}

// Separate route bundles and development workers must share the signing key.
async function sign(payload: string) {
  if (!localAdminImageAvailable()) throw new Error("Local storage disabled");
  const file = path.join(root, ".grant-key");
  let secret;
  try {
    secret = await readFile(/* turbopackIgnore: true */ file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    await mkdir(root, { recursive: true });
    await writeFile(/* turbopackIgnore: true */ file, randomBytes(32), {
      flag: "wx",
      mode: 0o600,
    }).catch((error) => {
      if (error.code !== "EEXIST") throw error;
    });
    secret = await readFile(/* turbopackIgnore: true */ file);
  }
  if (secret.length !== 32) throw new Error("Invalid local key");
  return createHmac("sha256", secret).update(payload).digest();
}

export async function localGrant(key: string, type: string, size?: number) {
  privatePath(key);
  if (size === undefined && !supportKey.test(key))
    throw new Error("Private object");
  const payload = Buffer.from(
    JSON.stringify({ key, type, size, expires: Date.now() + 300000 }),
  ).toString("base64url");
  return (
    "/api/local-media?grant=" +
    payload +
    "." +
    (await sign(payload)).toString("base64url")
  );
}

export async function verifyLocalGrant(request: Request) {
  if (!localAdminImageAvailable()) return null;
  const token = new URL(request.url).searchParams.get("grant") ?? "";
  if (!/^[\w-]{1,2048}\.[\w-]{43}$/.test(token)) return null;
  const [payload, signature] = token.split(".");
  if (
    !timingSafeEqual(await sign(payload), Buffer.from(signature, "base64url"))
  )
    return null;
  const { key, type, size, expires } = JSON.parse(
    Buffer.from(payload, "base64url").toString(),
  ) as { key: string; type: string; size?: number; expires: number };
  if (Date.now() >= expires) return null;
  if (request.method === "GET" && size === undefined && supportKey.test(key))
    return { key, type };
  if (
    request.method !== "PUT" ||
    !size ||
    size > MAX_LIBRARY_FILE_BYTES ||
    request.headers.get("content-type") !== type ||
    request.headers.get("if-none-match") !== "*"
  )
    return null;
  return { key, type, size };
}

let nextSweep = 0;
async function expireLocalStages(directory: string) {
  const now = Date.now();
  if (now < nextSweep) return;
  nextSweep = now + 3600000;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (
      !entry.isFile() ||
      !isManagedLibraryKey("zivo-gallery/vault/" + entry.name)
    )
      continue;
    const key = staging + entry.name;
    const info = await stat(privatePath(key)).catch(() => null);
    if (info && now - info.mtimeMs >= 86400000) await removeLocalStage(key);
  }
}

export async function writePrivate(key: string, bytes: Buffer) {
  const file = privatePath(key);
  await mkdir(path.dirname(file), { recursive: true });
  if (key.startsWith(staging) && process.env.NODE_ENV === "development") {
    await expireLocalStages(path.dirname(file)).catch(() =>
      console.warn("Local staging cleanup failed"),
    );
  }
  await writeFile(file, bytes, { flag: "wx", mode: 0o600 });
}
