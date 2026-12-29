import Link from "next/link";
import type { ReactNode } from "react";
import { PanelFotoMasuk } from "@/components/PanelFotoMasuk";
import { GoogleLogo } from "@/components/ui/Icon";
import { getFotoHero } from "@/lib/foto-hero";

const MANFAAT = [
  "Keranjang dan alamat pengantaran tersimpan",
  "Status pesanan dan invoice di satu tempat",
  "Ulasan untuk produk yang sudah Anda terima",
];

/**
 * Tata letak halaman masuk & daftar pelanggan (Wireframe P04 / P05).
 * Kiri: foto produk asli dengan label harga gantung (sama seperti di Beranda). Kanan: formulir,
 * dengan saklar Masuk / Daftar di atasnya supaya pembeli bisa pindah tanpa mencari tautan di bawah.
 */
export async function AuthShell({
  judul,
  subjudul,
  aktif,
  next = "",
  children,
}: {
  judul: string;
  subjudul: string;
  aktif: "masuk" | "daftar";
  next?: string;
  children: ReactNode;
}) {
  const foto = await getFotoHero().catch(() => []);
  const q = next && next !== "/" ? `?next=${encodeURIComponent(next)}` : "";
  const tab = [
    { kunci: "masuk", label: "Masuk", href: `/masuk${q}` },
    { kunci: "daftar", label: "Daftar", href: `/daftar${q}` },
  ] as const;

  return (
    <div className="container-page py-6 md:py-12">
      <div className={`mx-auto grid max-w-5xl overflow-clip rounded-[1.75rem] border border-kayu-100 bg-white shadow-serat-lg ${foto.length ? "md:grid-cols-[0.95fr_1.05fr]" : ""}`}>
        {foto.length > 0 && (
          <>
            <aside className="relative hidden bg-kayu-950 text-kayu-50 md:block">
              {/* Formulir daftar lebih panjang dari layar: foto ikut diam di samping saat formulir di-scroll. */}
              <div className="sticky top-16 h-full max-h-[calc(100dvh-4rem)]">
                <PanelFotoMasuk foto={foto}>
                  <p className="font-display text-3xl font-semibold leading-tight text-white">Satu akun untuk semua pesanan Anda</p>
                  <ul className="mt-4 space-y-2 text-sm text-kayu-100">
                    {MANFAAT.map((m) => (
                      <li key={m} className="flex items-baseline gap-2.5">
                        <span aria-hidden className="h-1.5 w-1.5 shrink-0 translate-y-[-1px] rounded-full bg-madu-300" />
                        {m}
                      </li>
                    ))}
                  </ul>
                </PanelFotoMasuk>
              </div>
            </aside>
            <div className="md:hidden">
              <PanelFotoMasuk foto={foto.slice(0, 1)} ringkas />
            </div>
          </>
        )}
        <div className="p-6 sm:p-10">
          <nav aria-label="Masuk atau daftar" className="grid grid-cols-2 rounded-2xl bg-kayu-50 p-1 ring-1 ring-kayu-100 shadow-[inset_0_1px_2px_rgb(43_29_18/0.08)]">
            {tab.map((t) =>
              t.kunci === aktif ? (
                <span key={t.kunci} aria-current="page" className="rounded-xl bg-white py-2.5 text-center text-sm font-semibold text-kayu-950 shadow-serat-sm ring-1 ring-kayu-100">
                  {t.label}
                </span>
              ) : (
                <Link
                  key={t.kunci}
                  href={t.href}
                  className="rounded-xl py-2.5 text-center text-sm font-semibold text-stone-500 transition-colors hover:text-kayu-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-madu-500"
                >
                  {t.label}
                </Link>
              ),
            )}
          </nav>
          <h1 className="h-page mt-7">{judul}</h1>
          <p className="mt-1 text-sm text-stone-600">{subjudul}</p>
          <div className="mt-6">{children}</div>
          <p className="mt-8 border-t border-kayu-100 pt-5 text-xs text-stone-500">Jati Kembang, Kota Madiun. Mengurus kayu jati sejak 2004.</p>
        </div>
      </div>
    </div>
  );
}

/** Tombol "Masuk/Daftar dengan Google" + pemisah "atau". */
export function TombolGoogle({ next, label }: { next: string; label: string }) {
  return (
    <>
      <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="btn w-full border border-kayu-200 bg-white py-3 text-kayu-950 shadow-serat-sm hover:-translate-y-px hover:bg-kayu-50">
        <GoogleLogo /> {label}
      </a>
      <div className="my-5 flex items-center gap-3 text-xs text-stone-400">
        <span className="h-px flex-1 bg-kayu-100" /> atau dengan email <span className="h-px flex-1 bg-kayu-100" />
      </div>
    </>
  );
}

/**
 * Hanya tampil saat pengembangan (npm run dev) bila kunci Google belum diisi, agar pengembang tahu
 * kenapa tombol Google tidak muncul. Di website yang dipublikasikan, catatan ini tidak pernah tampil.
 */
export function CatatanGoogleDev() {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <div className="mb-5 rounded-xl border border-dashed border-madu-500/60 bg-madu-100/50 px-4 py-3 text-xs leading-relaxed text-kayu-800">
      <p className="font-semibold">Tombol &quot;Masuk dengan Google&quot; belum aktif</p>
      <p className="mt-1">
        Isi <code className="rounded bg-white px-1">GOOGLE_CLIENT_ID</code> dan{" "}
        <code className="rounded bg-white px-1">GOOGLE_CLIENT_SECRET</code> di file <code className="rounded bg-white px-1">.env</code>,
        lalu muat ulang halaman. Catatan ini hanya terlihat saat pengembangan.
      </p>
    </div>
  );
}

export const PESAN_GALAT_GOOGLE: Record<string, string> = {
  google_batal: "Login Google dibatalkan.",
  google_sesi: "Sesi login Google sudah kedaluwarsa. Coba tekan tombol Google sekali lagi.",
  google_gagal: "Login Google gagal. Coba lagi atau masuk dengan email.",
  google_nonaktif: "Login Google belum diaktifkan di website ini.",
};
