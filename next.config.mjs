import createNextIntlPlugin from "next-intl/plugin";

import liveChat from "./livechat.config.mjs";

function chatSources(kind) {
  return liveChat.domains[kind].map((origin) => {
    const url = new URL(origin);
    if (
      url.origin !== origin ||
      !(
        url.protocol === "https:" ||
        (kind === "connect" && url.protocol === "wss:")
      ) ||
      /[;,]/.test(origin) ||
      (origin.includes("*") &&
        !(
          kind === "connect" &&
          /^\*\.[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(url.hostname)
        ))
    ) {
      throw new Error(`Invalid live chat ${kind} origin: ${origin}`);
    }
    return origin;
  });
}

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
const mediaBaseUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
const mediaUrl = mediaBaseUrl ? new URL(mediaBaseUrl) : null;
if (mediaUrl && mediaUrl.protocol !== "https:") {
  throw new Error("NEXT_PUBLIC_MEDIA_BASE_URL must use HTTPS");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? "",
    AMPLIFY_BACKEND_PUBLISHABLE_KEY:
      process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "",
  },
  experimental: {
    // Storefront documents are dynamic. The client would otherwise keep the
    // previous payload for 30 seconds. A browser refresh does not use that cache.
    staleTimes: {
      dynamic: 0,
    },
  },
  images: {
    remotePatterns: [
      ...(mediaUrl
        ? [
            {
              protocol: "https",
              hostname: mediaUrl.hostname,
              port: mediaUrl.port,
              pathname: mediaUrl.pathname.replace(/\/+$/, "") + "/**",
            },
          ]
        : []),
      {
        protocol: "https",
        hostname: "placehold.co",
      },
    ],
    // Official zivocommerce packs and theme assets may use SVG marks.
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    const backend = process.env.AMPLIFY_BACKEND_URL ?? "";
    const media = mediaUrl ? mediaUrl.origin : "";
    const stripeCheckout = "https://checkout.stripe.com";
    const paypalSources = [
      "https://*.paypal.com",
      "https://*.paypalobjects.com",
      "https://*.venmo.com",
    ];
    const connect = [
      ...chatSources("connect"),
      "'self'",
      backend,
      media,
      "https://api.stripe.com",
      stripeCheckout,
      ...paypalSources,
      "https://www.googletagmanager.com",
      "https://*.google-analytics.com",
      "https://*.google.com",
    ].filter(Boolean);
    if (process.env.NODE_ENV !== "production") {
      connect.push("ws:", "http://localhost:*", "http://127.0.0.1:*");
    }
    const chatMedia = chatSources("media");
    const csp = [
      ...(chatMedia.length
        ? [["media-src 'self'", ...chatMedia].join(" ")]
        : []),
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "object-src 'none'",
      [
        "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://challenges.cloudflare.com https://www.googletagmanager.com",
        stripeCheckout,
        ...paypalSources,
        ...chatSources("script"),
      ].join(" "),
      [
        "style-src 'self' 'unsafe-inline'",
        ...paypalSources,
        ...chatSources("style"),
      ].join(" "),
      `img-src 'self' data: blob: https:${media ? " " + media : ""}`,
      ["font-src 'self' data:", ...chatSources("font")].join(" "),
      `connect-src ${connect.join(" ")}`,
      [
        "frame-src https://js.stripe.com https://hooks.stripe.com https://challenges.cloudflare.com https://www.youtube-nocookie.com",
        "https://*.js.stripe.com",
        stripeCheckout,
        ...paypalSources,
        ...chatSources("frame"),
      ].join(" "),
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
