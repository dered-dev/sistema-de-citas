import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Fija la raíz al proyecto (hay otro lockfile en el home del usuario).
  turbopack: {
    root: __dirname,
  },
  // Permite los recursos de desarrollo (HMR, hidratación) desde estos hosts.
  // Sin esto, Next 16 los bloquea por origen cruzado y la página no hidrata
  // (los botones no responden).
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
