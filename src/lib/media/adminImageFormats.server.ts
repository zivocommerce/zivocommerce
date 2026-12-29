import { staticSvg } from "./staticSvg.server";
export const imageTypes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
} as const;

export function matchesImage(
  bytes: Buffer,
  type: keyof typeof imageTypes,
): boolean {
  switch (type) {
    case "image/jpeg":
      return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
    case "image/png":
      return bytes
        .subarray(0, 8)
        .equals(Buffer.from("89504e470d0a1a0a", "hex"));
    case "image/webp":
      return (
        bytes.toString("latin1", 0, 4) === "RIFF" &&
        bytes.toString("latin1", 8, 12) === "WEBP"
      );
    case "image/gif":
      return ["GIF87a", "GIF89a"].includes(bytes.toString("latin1", 0, 6));
    case "image/svg+xml":
      return staticSvg(bytes) !== null;
    case "image/x-icon":
    case "image/vnd.microsoft.icon": {
      if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x00010000)
        return false;
      const entries = bytes.readUInt16LE(4);
      return entries > 0 && 6 + entries * 16 < bytes.length;
    }
  }
}
