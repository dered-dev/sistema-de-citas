import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fija la raíz al proyecto (hay otro lockfile en el home del usuario).
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
