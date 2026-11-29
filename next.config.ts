import type { NextConfig } from "next";

const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  assetPrefix: process.env.NODE_ENV === "production" ? "https://woc.pointblank.club" : undefined,
  async headers() {
    return [
      { source: "/admin/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
  async redirects() {
    return [
      { source: "/get-started", destination: "/register", permanent: true },
      { source: "/about", destination: "/#about", permanent: true },
      { source: "/how-it-works", destination: "/#timeline", permanent: true },
    ];
  },
};

export default nextConfig;
