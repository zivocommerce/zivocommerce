# Publish a post from another editor

Use the shop's own domain as the API base, for example `https://shop.example/api/blog-content`. Generate a random token with `openssl rand -hex 32` and set the server secret `BLOG_API_TOKEN` in Amplify or locally in `.env.local`. Restart the server after rotation. **System → Site Settings** only shows whether it is configured. Without the secret, requests return 401. Keep it in your server or CI environment and send it in the `Authorization` header.

## Try a read first

```sh
curl -H "Authorization: Bearer $BLOG_API_TOKEN" "$SHOP_URL/api/blog-content/categories"
```

Set `SHOP_URL` to the shop origin without a trailing slash. Pick a category slug from the response. For a Japanese translation, use `ja` even when the storefront page starts with `/jp`. The other [content codes](locales.md) are `en`, `zh` and `ko`.

## Write, review and publish

Use PUT to save a translation, GET to inspect it and the publish action when it's ready. Each path below starts after `/api/blog-content`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/categories` | Find a category slug |
| GET | `/posts/{language}` | List posts |
| GET | `/posts/{slug}/{language}` | Read a post, including a draft |
| PUT | `/posts/{slug}/{language}` | Create or update a translation |
| POST | `/posts/{slug}/{language}/publish` or `/posts/{slug}/{language}/unpublish` | Change publication status |
| POST | `/media/upload` | Upload JPEG, PNG, WebP or GIF as Base64 JSON, up to 4 MiB per image |

The [v1 handler](../../src/lib/blog/gen3BlogContentApi.server.ts) stores posts and categories in `blog_posts` and `blog_categories`. Convert Markdown in your editor. Manage categories and delete posts in Admin. Uploaded files remain until explicitly removed.

To embed a YouTube video in `content`, send this markup with the 11-character video ID in place of `VIDEO_ID`. The AWS Amplify Gen 3 firewall rejects requests containing `<iframe>` with a 403 before they reach the API. The storefront shows this markup as a video player.

```html
<div class="zivo-youtube"><a href="https://www.youtube.com/watch?v=VIDEO_ID">YouTube</a></div>
```

## Server setup

Supply `AMPLIFY_BACKEND_URL` and `AMPLIFY_BACKEND_PUBLISHABLE_KEY` for the same branch. Grant the server role `amplifygen3:Connect` on that branch and configure [upload storage](../../infra/media/README.md). Keep the token out of browser code. Use `BLOG_API_ALLOWED_ORIGINS` to restrict cross-origin requests.
