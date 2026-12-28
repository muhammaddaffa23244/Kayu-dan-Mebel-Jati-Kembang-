import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { GoogleAnalytics } from "@/components/Analytics";
import { cookies } from "next/headers";
import { Notifikasi } from "@/components/ui/Notifikasi";
import { TombolWhatsApp } from "@/components/TombolWhatsApp";
import { GulirKeAnchor } from "@/components/GulirKeAnchor";
import { getPengaturan } from "@/lib/data";
import { COOKIE_NOTIF } from "@/lib/notif";
import { COOKIE_PERANGKAT_STAF } from "@/lib/sesi-token";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const pengaturan = await getPengaturan();
  // Notifikasi titipan server action (mis. "Berhasil masuk") untuk ditampilkan di halaman ini.
  const store = await cookies();
  const notif = store.get(COOKIE_NOTIF)?.value;
  // Perangkat yang pernah dipakai login Admin/Superadmin tidak dihitung Google Analytics (data pengujian SEO tetap bersih).
  const perangkatStaf = store.get(COOKIE_PERANGKAT_STAF)?.value === "1";
  return (
    <Notifikasi dariServer={notif}>
      <div className="flex min-h-dvh flex-col bg-kayu-50">
        <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
          Lewati ke konten
        </a>
        <Navbar />
        <main id="konten" className="flex-1">
          {children}
        </main>
        <Footer />
        <TombolWhatsApp />
        <GulirKeAnchor />
        {pengaturan.ga_measurement_id && !perangkatStaf && <GoogleAnalytics measurementId={pengaturan.ga_measurement_id} />}
      </div>
    </Notifikasi>
  );
}
