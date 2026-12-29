# Storefront images, video and ticket attachments

A published product photo should load for anyone. A ticket attachment should open only for someone who can read the message. Test both cases whenever you change storage or CDN settings.

## Development

Start the [local backend](../../docs/guide/getting-started.md) and leave `BUCKET_NAME`, `BUCKET_REGION` and `NEXT_PUBLIC_MEDIA_BASE_URL` unset. Partial bucket settings disable the local fallback. Production never serves files from disk.

Each checkout needs its own ignored `.gen3-media/` directory. The server creates `.grant-key` there. Keep the directory out of builds. Local HMAC grants expire in five minutes and bind the method, key and MIME type. Uploads also bind the byte count and require `If-None-Match: *`. Keep signed URLs private.

Library uploads land in staging. Only committed public assets appear under `/media/`. Uploads can trigger an hourly cleanup of staged files at least a day old. File signatures check format only.

Run `npm test -- src/app/api/local-media src/app/api/admin/media-library src/lib/media` to exercise local transfers with mocked authorization, database and S3 dependencies.

## Upload limits and production access

| Upload | Accepted content | Access |
| --- | --- | --- |
| Image API | JPEG, PNG, WebP and GIF up to 4 MiB. Site assets also accept ICO. Site, brand and banner artwork can use SVG rebuilt from allowed elements. | Serve public images, including `zivo-gallery/pennants/` and `zivo-gallery/storefrontsite/` |
| Blog API | Raster images only, up to 4 MiB | Public article media |
| Shared library | Up to 50 MiB per file, including MP4 and WebM | Publish `zivo-gallery/vault/`. Keep `zivo-gallery/vault-hold/` private. |
| Support tickets | Images with five-minute signed read and upload URLs | Exclude `helpdesk-sealed/` from public delivery |

## Production checklist for an existing private bucket

Use a dedicated bucket for each environment. The JSON examples here need manual review. Merge them with existing rules to preserve unrelated settings.

1. Enable the four S3 public access blocks, bucket owner enforced ownership and default encryption. If using SSE-KMS, check key access for both the application role and distribution.
2. Configure a CloudFront S3 REST origin with [OAC](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html) set to always sign. Fill in the bucket, account and distribution placeholders in [bucket-policy.json](bucket-policy.json). Remove overly broad grants and obsolete OAI or distribution access. Invalidate cached private paths. Set `nosniff` and a restrictive content security policy.
3. Enter the exact HTTPS shop origins in [cors.json](cors.json). Browser PUT requests need `Content-Type` and `If-None-Match`. Check the prefix in [lifecycle.json](lifecycle.json) before enabling cleanup. Limit it to abandoned staging objects, including older staged versions in versioned buckets. [S3 expiration](https://docs.aws.amazon.com/AmazonS3/latest/userguide/lifecycle-expire-general-considerations.html) runs asynchronously.
4. Connect the Gen 3 integration. Supply `BUCKET_NAME` and `BUCKET_REGION` on the server. Runtime credentials need read, write and delete access to library and staging objects, plus read and write access to ticket attachments. Set `NEXT_PUBLIC_MEDIA_BASE_URL` to the HTTPS media origin at build time.
5. Try a Unicode filename, a video and a private attachment. Verify a signed upload from the shop succeeds. Check that anonymous S3 reads fail, the CDN serves the published file and denies known staging and ticket keys, and an unrelated account cannot obtain a ticket URL.

If publication succeeds but the database write fails, retry the commit with the same key. Compare unmatched objects with `media_assets` and live pages before removing anything. Age alone is insufficient grounds to delete published media or ticket attachments.
