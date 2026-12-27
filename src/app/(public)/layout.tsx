import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { GoogleAnalytics } from "@/components/Analytics";
import { cookies } from "next/headers";
import { Notifikasi } from "@/components/ui/Notifikasi";
import { TombolWhatsApp } from "@/components/TombolWhatsApp";
import { GulirKeAnchor } from "@/components/GulirKeAnchor";
import { getPengaturan } from "@/lib/data";
import { COOKIE_NOTIF } from "@/lib/notif";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const pengaturan = await getPengaturan();
  // Notifikasi titipan server action (mis. "Berhasil masuk") untuk ditampilkan di halaman ini.
  const notif = (await cookies()).get(COOKIE_NOTIF)?.value;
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
        {pengaturan.ga_measurement_id && <GoogleAnalytics measurementId={pengaturan.ga_measurement_id} />}
      </div>
    </Notifikasi>
  );
}
