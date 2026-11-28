import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Keeps the isolated Playwright dev server from sharing build state or the
  // dev lock with the interactive preview on port 3000.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
