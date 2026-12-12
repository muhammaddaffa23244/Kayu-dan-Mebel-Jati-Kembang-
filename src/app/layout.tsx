import type { Metadata, Viewport } from "next";
import { Charis_SIL } from "next/font/google";
import "./globals.css";
import { SmoothScroll } from "@/components/ui/SmoothScroll";
import { getPengaturan } from "@/lib/data";
import { siteUrl } from "@/lib/seo";

// Seluruh halaman membaca data terbaru dari basis data PostgreSQL (Supabase) pada setiap permintaan
// (Server-Side Rendering), sehingga perubahan Admin langsung tampil.
export const dynamic = "force-dynamic";

// Huruf utama: Lucida Bright (dipakai bila terpasang di perangkat pengunjung).
// Lucida Bright adalah font berlisensi (Monotype) yang tidak tersedia di Android, iPhone, dan kebanyakan
// laptop, jadi disiapkan cadangan gratis yang bentuknya paling mirip: Charis SIL (turunan Charter, serif
// kokoh dengan huruf kecil tinggi). next/font menyimpan file huruf di server sendiri, tanpa meminta ke Google.
const cadangan = Charis_SIL({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-cadangan", display: "swap" });

// Warna bilah browser di Android/iOS mengikuti navbar; viewportFit "cover" + env(safe-area-inset-*)
// di CSS menjaga isi tidak tertutup poni (notch) iPhone saat dimiringkan.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#2b1d12",
};

export async function generateMetadata(): Promise<Metadata> {
  const pengaturan = await getPengaturan();
  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: `${pengaturan.nama_website} | Kayu dan Mebel Jati Madiun`,
      template: `%s | ${pengaturan.nama_website}`,
    },
    description: pengaturan.informasi_footer || undefined,
    // Kode verifikasi kepemilikan situs untuk Google Search Console (diisi Superadmin)
    verification: pengaturan.google_site_verification ? { google: pengaturan.google_site_verification } : undefined,
    icons: pengaturan.logo ? { icon: `/gambar/logo/${encodeURIComponent(pengaturan.logo)}` } : undefined,
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={cadangan.variable}>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
