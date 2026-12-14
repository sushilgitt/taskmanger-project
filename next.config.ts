import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Produces a small, self-contained server bundle for Docker deployments.
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
};

export default nextConfig;
