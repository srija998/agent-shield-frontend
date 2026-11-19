import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // `next build` also writes a self-contained server to .next/standalone — only the
  // node_modules files the app actually uses. The Docker image ships just that, which
  // keeps it small. `npm run dev` and `npm run start` are unaffected.
  output: "standalone",
};

export default nextConfig;
