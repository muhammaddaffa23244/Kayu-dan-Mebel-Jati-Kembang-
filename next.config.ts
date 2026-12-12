import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // unggahan gambar produk, logo, dan bukti transfer (maks. 2 MB per file)
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
