import type { NextConfig } from "next";

/** Header keamanan untuk semua halaman. */
const HEADER_AMAN = [
  // Website tidak boleh ditampilkan di dalam iframe situs lain (mencegah clickjacking).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'" },
  // Browser tidak menebak jenis file (mencegah file unggahan dijalankan sebagai skrip).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Alamat lengkap halaman (berisi kode pesanan) tidak dikirim ke situs lain.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // Selalu memakai HTTPS.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

/** Halaman pengelolaan & login staf: jangan pernah diindeks mesin pencari. */
const HEADER_INTERNAL = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

/**
 * Alamat lama di Vercel dialihkan permanen ke domain utama (SITE_URL), agar pengunjung, login,
 * dan mesin pencari hanya memakai satu alamat. Jalur /api/pembayaran/ tidak dialihkan: notifikasi pembayaran
 * DOKU untuk transaksi lama masih dikirim ke alamat lama dan tidak boleh dibelokkan.
 */
const HOST_LAMA = "jati-kembang.vercel.app";
const domainUtama = (() => {
  try {
    return new URL(process.env.SITE_URL ?? "").origin;
  } catch {
    return "";
  }
})();
const alihkanHostLama = domainUtama !== "" && new URL(domainUtama).host !== HOST_LAMA;

const nextConfig: NextConfig = {
  // Jangan umumkan teknologi server di header respons.
  poweredByHeader: false,
  // Hosting cPanel (Setup Node.js App): satu folder siap unggah berisi server.js (lihat scripts/siapkan-cpanel.mjs).
  // Build biasa (localhost, Vercel) tidak berubah.
  output: process.env.BUILD_CPANEL === "1" ? "standalone" : undefined,
  async headers() {
    return [
      { source: "/:path*", headers: HEADER_AMAN },
      { source: "/admin/:path*", headers: HEADER_INTERNAL },
      { source: "/admin", headers: HEADER_INTERNAL },
      { source: "/superadmin/:path*", headers: HEADER_INTERNAL },
      { source: "/superadmin", headers: HEADER_INTERNAL },
      { source: "/staf/:path*", headers: HEADER_INTERNAL },
    ];
  },
  async redirects() {
    if (!alihkanHostLama) return [];
    // Alamat tanpa www (jatikembang.my.id) juga dialihkan ke www. Di Vercel ini diatur di dashboard domain;
    // di hosting cPanel harus dilakukan website sendiri agar tidak ada dua alamat dengan isi sama (SEO).
    const hostUtama = new URL(domainUtama).host;
    const hostTanpaWww = hostUtama.startsWith("www.") ? hostUtama.slice(4) : "";
    return [HOST_LAMA, hostTanpaWww].filter(Boolean).map((host) => ({
      source: "/:path((?!api/pembayaran/).*)",
      has: [{ type: "host" as const, value: host }],
      destination: `${domainUtama}/:path`,
      permanent: true,
    }));
  },
  // browser dan crawler selalu meminta /favicon.ico; arahkan ke ikon yang sudah ada
  async rewrites() {
    return [{ source: "/favicon.ico", destination: "/icon.png" }];
  },
  images: {
    // 75 untuk foto kecil (kartu, keranjang); 90 untuk foto besar (hero, model pilihan, pop-up)
    // agar foto katalog yang sumbernya sudah terkompres tidak makin buram saat dikompres ulang.
    qualities: [75, 90],
    // Hasil kompresi foto disimpan 30 hari (bawaan hanya 4 jam), jadi foto yang sama tidak dikompres
    // dan diambil ulang dari server berkali-kali. Aman: foto pengganti selalu bernama file baru.
    minimumCacheTTL: 2592000,
    // Foto produk diperkecil otomatis sesuai layar dan dikirim sebagai WebP (jauh lebih ringan dari JPG asli).
    // Hanya jalur foto produk yang boleh dioptimasi, tanpa query string.
    localPatterns: [
      { pathname: "/gambar/produk/**", search: "" },
      { pathname: "/brand/**", search: "" },
      // Foto tumpukan hero di beranda (sudah dipertajam, lihat HERO_DEK di halaman beranda).
      { pathname: "/hero/**", search: "" },
    ],
  },
  experimental: {
    // Hosting cPanel membatasi 50 proses/thread per akun. Pengolah foto (sharp) bawaannya memakai satu thread
    // per inti CPU server; dibatasi 1 supaya aplikasi tidak kehabisan jatah thread (website jadi 503).
    imgOptConcurrency: 1,
    serverActions: {
      // unggahan gambar produk, logo, dan bukti transfer (maks. 2 MB per file)
      bodySizeLimit: "3mb",
    },
  },
};

export default nextConfig;
