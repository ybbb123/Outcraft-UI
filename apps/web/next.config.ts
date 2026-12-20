import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  reactStrictMode: true,
  transpilePackages: ["@outcraft/core", "@outcraft/gl", "@outcraft/motion", "@outcraft/react", "@outcraft/originals", "@outcraft/archive"],
  images: { unoptimized: true },
  devIndicators: false,
};

export default config;
