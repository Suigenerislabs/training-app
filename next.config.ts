import type { NextConfig } from "next";

const config: NextConfig = {
  poweredByHeader: false,
  env: { BUILD: process.env.VERCEL_GIT_COMMIT_SHA ?? "" },   // written into the app and the server, so a phone can tell it is behind
  headers: async () => [
    { source: "/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "same-origin" }, { key: "X-Robots-Tag", value: "noindex" }] },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};
export default config;
