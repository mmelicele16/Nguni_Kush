import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Keeps the isolated Playwright dev server from sharing build state or the
  // dev lock with the interactive preview on port 3000.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  cacheComponents: true,
  partialPrefetching: true,
  // The application already carries a persistent local-preview disclosure;
  // hide the Next.js route badge so it does not obscure the mobile interface.
  // Build and runtime errors still surface in the terminal and error overlay.
  devIndicators: false,
};

export default nextConfig;
