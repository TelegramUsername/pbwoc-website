import type { NextConfig } from "next";
import { BASE_PATH } from "./content/site";

// Sent with every admin page and API answer, so they stay out of search indexes even if
// something links to them.
const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
const posthogAssetsHost = posthogHost.replace(".i.posthog.com", "-assets.i.posthog.com");

const nextConfig: NextConfig = {
  basePath: BASE_PATH,
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: "/ingest/static/:path*", destination: `${posthogAssetsHost}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `${posthogAssetsHost}/array/:path*` },
      { source: "/ingest/:path*", destination: `${posthogHost}/:path*` },
    ];
  },
  async headers() {
    return [
      { source: "/admin/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
      // Pages that only make sense to the person signed in.
      { source: "/:page(signin|signup|welcome|dashboard)", headers: noindex },
      { source: "/dashboard/:path*", headers: noindex },
    ];
  },
  async redirects() {
    // Pages that were folded into others. Old links keep working.
    return [
      { source: "/", destination: BASE_PATH, permanent: true, basePath: false },
      { source: "/get-started", destination: "/register", permanent: true },
      { source: "/about", destination: "/#about", permanent: true },
      { source: "/how-it-works", destination: "/#timeline", permanent: true },
    ];
  },
};

export default nextConfig;
