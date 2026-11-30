import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // The parent folder has its own lockfile; keep Next from treating it as the project root.
  turbopack: { root: process.cwd() },
};

export default nextConfig;
