import {
  CopyObjectCommand,
  DeleteObjectCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  readLocalAdminImage,
  localAdminImageAvailable,
  writeLocalAdminImage,
  deleteLocalAdminImages,
} from "./localAdminImages.server";
import {
  inspectLocal,
  localGrant,
  removeLocalStage,
} from "./localGrants.server";

export function mediaStorage() {
  const bucket = process.env.BUCKET_NAME;
  const region = process.env.BUCKET_REGION;
  const s3 =
    bucket && region
      ? new S3Client({ region, requestChecksumCalculation: "WHEN_REQUIRED" })
      : null;
  if (!s3 && !localAdminImageAvailable()) return null;
  return {
    local: !s3,
    close() {
      s3?.destroy();
    },
    async putImage(key: string, bytes: Buffer, type: string) {
      if (!s3) return writeLocalAdminImage(key, bytes);
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: bytes,
          ContentType: type,
          IfNoneMatch: "*",
          CacheControl: "public,max-age=86400",
        }),
      );
    },
    uploadUrl(key: string, type: string, size: number) {
      if (!s3) return localGrant(key, type, size);
      return getSignedUrl(
        s3,
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          ContentType: type,
          ContentLength: size,
          IfNoneMatch: "*",
        }),
        {
          expiresIn: 300,
          signableHeaders: new Set([
            "content-type",
            "content-length",
            "if-none-match",
          ]),
        },
      );
    },
    async inspect(key: string) {
      if (!s3) return inspectLocal(key);
      const media = await s3.send(
        new GetObjectCommand({ Bucket: bucket, Key: key, Range: "bytes=0-15" }),
      );
      return {
        contentType: media.ContentType,
        size: Number(
          media.ContentRange?.split("/").at(-1) ?? media.ContentLength,
        ),
        bytes: Buffer.from((await media.Body?.transformToByteArray()) ?? []),
        etag: media.ETag,
      };
    },
    readUrl(key: string, type: string) {
      if (!s3) return localGrant(key, type);
      return getSignedUrl(
        s3,
        new GetObjectCommand({
          Bucket: bucket,
          Key: key,
          ResponseContentType: type,
          ResponseCacheControl: "private, no-store",
        }),
        { expiresIn: 300 },
      );
    },
    async publish(
      source: string,
      key: string,
      media: { bytes: Buffer; etag?: string },
    ) {
      if (!s3) {
        // A metadata failure may leave this exact upload ready for retry.
        try {
          await writeLocalAdminImage(key, media.bytes);
        } catch (error) {
          if (
            (error as NodeJS.ErrnoException).code !== "EEXIST" ||
            !(await readLocalAdminImage(key))?.equals(media.bytes)
          )
            throw error;
        }
        return;
      }
      if (!media.etag) throw new Error("Missing staged object ETag");
      await s3.send(
        new CopyObjectCommand({
          Bucket: bucket,
          Key: key,
          CopySource: bucket + "/" + encodeURI(source),
          CopySourceIfMatch: media.etag,
        }),
      );
    },
    async remove(keys: string[]) {
      if (!s3) return deleteLocalAdminImages(keys);
      if (keys.length === 1) {
        await s3.send(
          new DeleteObjectCommand({ Bucket: bucket, Key: keys[0] }),
        );
        return;
      }
      const result = await s3.send(
        new DeleteObjectsCommand({
          Bucket: bucket,
          Delete: {
            Objects: [...new Set(keys)].map((Key) => ({ Key })),
            Quiet: true,
          },
        }),
      );
      if (result.Errors?.length) throw new Error("Media cleanup failed");
    },
    async discardStage(key: string) {
      if (!s3) return removeLocalStage(key);
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}
