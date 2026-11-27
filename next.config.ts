import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // The old "get started" page became the register page.
    return [{ source: "/get-started", destination: "/register", permanent: true }];
  },
};

export default nextConfig;
