import type { NextConfig } from "next";

// Sent with every admin page and API answer, so they stay out of search indexes even if
// something links to them.
const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

const nextConfig: NextConfig = {
  basePath: "/woc",
  async headers() {
    return [
      { source: "/admin/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
  async redirects() {
    // Pages that were folded into others. Old links keep working.
    return [
      { source: "/", destination: "/woc", permanent: true, basePath: false },
      { source: "/get-started", destination: "/woc/register", permanent: true, basePath: false },
      { source: "/about", destination: "/#about", permanent: true, basePath: false },
      { source: "/how-it-works", destination: "/#timeline", permanent: true, basePath: false },
    ];
  },
};

export default nextConfig;
