import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Pages that were folded into others. Old links keep working.
    return [
      { source: "/get-started", destination: "/register", permanent: true },
      { source: "/about", destination: "/#about", permanent: true },
      { source: "/how-it-works", destination: "/#timeline", permanent: true },
    ];
  },
};

export default nextConfig;
