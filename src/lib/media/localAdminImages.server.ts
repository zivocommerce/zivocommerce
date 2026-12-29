import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { isManagedLibraryKey } from "./mediaLibraryTypes";
import path from "node:path";
import { isManagedAdminImageKey } from "./adminImages";

export const root = path.join(process.cwd(), ".gen3-media");

export function localAdminImageAvailable(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    !process.env.BUCKET_NAME &&
    !process.env.BUCKET_REGION
  );
}

function localFile(key: string): string | null {
  if (
    !localAdminImageAvailable() ||
    !(isManagedAdminImageKey(key) || isManagedLibraryKey(key))
  )
    return null;
  const full = path.resolve(root, key);
  const base = path.resolve(root) + path.sep;
  return full.startsWith(base) ? full : null;
}

export async function writeLocalAdminImage(
  key: string,
  bytes: Buffer,
): Promise<void> {
  const file = localFile(key);
  if (!file) throw new Error("Invalid media key");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(/* turbopackIgnore: true */ file, bytes, { flag: "wx" });
}

export async function readLocalAdminImage(key: string): Promise<Buffer | null> {
  const file = localFile(key);
  if (!file) return null;
  try {
    return await readFile(/* turbopackIgnore: true */ file);
  } catch {
    return null;
  }
}

export async function deleteLocalAdminImages(keys: string[]): Promise<void> {
  await Promise.all(
    keys.map(async (key) => {
      const file = localFile(key);
      if (file) await rm(/* turbopackIgnore: true */ file, { force: true });
    }),
  );
}
