import path from "node:path";
import { fileURLToPath } from "node:url";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
const root = path.dirname(fileURLToPath(import.meta.url));
const mediaBaseUrl = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
const mediaUrl = mediaBaseUrl ? new URL(mediaBaseUrl) : null;
if (mediaUrl && mediaUrl.protocol !== "https:") {
  throw new Error("NEXT_PUBLIC_MEDIA_BASE_URL must use HTTPS");
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Lambda cannot require() jsdom's ESM dependencies. Load a prebundled
  // sanitizer on the server, and keep the browser build on DOMPurify.
  serverExternalPackages: ["zivo-purify-bundle"],
  outputFileTracingIncludes: {
    "/*": ["node_modules/zivo-purify-bundle/**/*"],
  },
  turbopack: {
    resolveAlias: {
      "@zivo/purify": {
        browser: "./src/lib/security/purify.browser.ts",
        default: "./src/lib/security/purify.server.ts",
      },
    },
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias["@zivo/purify"] = path.join(
      root,
      isServer
        ? "src/lib/security/purify.server.ts"
        : "src/lib/security/purify.browser.ts",
    );
    return config;
  },
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? "",
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "",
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
      ...(mediaUrl ? [{
        protocol: "https",
        hostname: mediaUrl.hostname,
        port: mediaUrl.port,
        pathname: mediaUrl.pathname.replace(/\/+$/, "") + "/**",
      }] : []),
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
    const connect = [
      "'self'",
      backend,
      media,
      "https://api.stripe.com",
      "https://api-m.paypal.com",
      "https://api-m.sandbox.paypal.com",
      "https://www.paypal.com",
      "https://www.sandbox.paypal.com",
      "https://www.googletagmanager.com",
      "https://*.google-analytics.com",
      "https://*.google.com",
    ].filter(Boolean);
    if (process.env.NODE_ENV !== "production") {
      connect.push("ws:", "http://localhost:*", "http://127.0.0.1:*");
    }
    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://www.paypal.com https://www.sandbox.paypal.com https://challenges.cloudflare.com https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline'",
      `img-src 'self' data: blob: https:${media ? " " + media : ""}`,
      "font-src 'self' data:",
      `connect-src ${connect.join(" ")}`,
      "frame-src https://js.stripe.com https://hooks.stripe.com https://www.paypal.com https://www.sandbox.paypal.com https://challenges.cloudflare.com https://www.youtube-nocookie.com",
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
