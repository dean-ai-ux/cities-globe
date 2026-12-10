import type { NextConfig } from "next";

// GitHub Pages serves this project under /<repo-name>. The deploy workflow sets
// NEXT_PUBLIC_BASE_PATH; local dev leaves it empty so the site runs at /.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // Static export for GitHub Pages. Cache Components and Partial Prefetching
  // are not supported with output: "export", so they stay off.
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
