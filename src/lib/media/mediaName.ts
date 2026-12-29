/** Only the descriptive basename becomes public. Bound the UTF-8 filename even for 4-byte letters. */
export function mediaStem(fileName: unknown): string {
  if (typeof fileName !== "string") return "";
  const basename = fileName.normalize("NFKC").split(/[\\/]/).at(-1) ?? "";
  const words = basename
    .replace(/\.[^.]*$/, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{Nd}]+/gu, "-");
  return Array.from(words).slice(0, 48).join("").replace(/^-|-$/g, "");
}

/** The caller supplies the extension from the validated content type. */
export function mediaFileName(fileName: unknown, extension: string): string {
  const stem = mediaStem(fileName);
  return `${stem ? stem + "-" : ""}${crypto.randomUUID()}.${extension}`;
}

// A missing stem is valid for existing objects and clients without a filename.
export function isManagedMediaName(
  name: string,
  extensions: readonly string[],
): boolean {
  const dot = name.lastIndexOf(".");
  if (dot < 0 || !extensions.includes(name.slice(dot + 1))) return false;
  const match =
    /^(?:([\p{L}\p{Nd}-]{1,48})-)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.exec(
      name.slice(0, dot),
    );
  return !!match && (!match[1] || mediaStem(match[1]) === match[1]);
}
