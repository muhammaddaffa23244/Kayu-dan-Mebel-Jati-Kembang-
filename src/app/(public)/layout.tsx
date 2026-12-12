import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { GoogleAnalytics } from "@/components/Analytics";
import { getPengaturan } from "@/lib/data";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const pengaturan = await getPengaturan();
  return (
    <div className="flex min-h-dvh flex-col bg-kayu-50">
      <a href="#konten" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Lewati ke konten
      </a>
      <Navbar />
      <main id="konten" className="flex-1">
        {children}
      </main>
      <Footer />
      {pengaturan.ga_measurement_id && <GoogleAnalytics measurementId={pengaturan.ga_measurement_id} />}
    </div>
  );
}
