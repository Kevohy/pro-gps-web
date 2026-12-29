import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // Lets a separate build folder be used for shared preview builds.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Dev only: let phones and other devices open `npm run dev` through the
  // Cloudflare quick tunnel or the local network (Wi-Fi IP address).
  allowedDevOrigins: [
    "*.trycloudflare.com",
    "192.168.*.*",
    "10.*.*.*",
    "172.*.*.*",
  ],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
