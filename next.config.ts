import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // browser dan crawler selalu meminta /favicon.ico; arahkan ke ikon yang sudah ada
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.png" }];
  },
  images: {
    // 75 untuk foto kecil (kartu, keranjang); 90 untuk foto besar (hero, model pilihan, pop-up)
    // agar foto katalog yang sumbernya sudah terkompres tidak makin buram saat dikompres ulang.
    qualities: [75, 90],
    // Foto produk diperkecil otomatis sesuai layar dan dikirim sebagai WebP (jauh lebih ringan dari JPG asli).
    // Hanya jalur foto produk yang boleh dioptimasi, tanpa query string.
    localPatterns: [
      { pathname: "/gambar/produk/**", search: "" },
      { pathname: "/brand/**", search: "" },
    ],
  },
  experimental: {
    serverActions: {
      // unggahan gambar produk, logo, dan bukti transfer (maks. 2 MB per file)
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
