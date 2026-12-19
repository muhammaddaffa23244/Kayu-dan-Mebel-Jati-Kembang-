import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

// Robots File (Gambar 2.1): mengatur akses crawler; halaman akun,
// transaksi, dan pengelolaan tidak perlu diindeks.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/superadmin",
        "/staf",
        "/api",
        "/keranjang",
        "/checkout",
        "/pembayaran",
        "/invoice",
        "/pesanan-saya",
        "/pesanan-khusus",
        "/masuk",
        "/daftar",
        "/keluar",
      ],
    },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
