import type { NextConfig } from "next";

const config: NextConfig = {
  output: "export",
  reactStrictMode: true,
  transpilePackages: ["@outcraft/core", "@outcraft/gl", "@outcraft/motion", "@outcraft/react", "@outcraft/originals", "@outcraft/archive", "@outcraft/kit", "@outcraft/kit-core", "@outcraft/sections"],
  images: { unoptimized: true },
  devIndicators: false,
};

export default config;
