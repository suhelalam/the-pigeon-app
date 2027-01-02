import type { NextConfig } from "next";

// Pages may only talk to this server and to Google's sign-in, so nothing can send a home's data anywhere else.
const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST ? ` http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}` : "";
const authDomain = process.env.FIREBASE_AUTH_DOMAIN ? ` https://${process.env.FIREBASE_AUTH_DOMAIN}` : "";
const dev = process.env.NODE_ENV === "development";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' https://apis.google.com${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  `connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com${emulator}`,
  `frame-src https://*.firebaseapp.com${authDomain}${emulator}`,
  "object-src 'none'", "base-uri 'none'", "form-action 'self'",
  // Stops another site from framing the panel and tricking someone into tapping Approve.
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: [
        { key: "Content-Security-Policy", value: csp },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "no-referrer" },
      ] },
      { source: "/api/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }] },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
