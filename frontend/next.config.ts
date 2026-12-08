import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Las pruebas de punta a punta levantan su propia copia en otra carpeta, sin pisar el servidor en uso.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
