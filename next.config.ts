import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // browser dan crawler selalu meminta /favicon.ico; arahkan ke ikon yang sudah ada
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.png" }];
  },
  experimental: {
    serverActions: {
      // unggahan gambar produk, logo, dan bukti transfer (maks. 2 MB per file)
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
