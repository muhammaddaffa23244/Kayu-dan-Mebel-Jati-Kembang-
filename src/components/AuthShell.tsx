import type { ReactNode } from "react";
import { GoogleLogo, Icon, type IconName } from "@/components/ui/Icon";

const MANFAAT: { ikon: IconName; teks: string }[] = [
  { ikon: "keranjang", teks: "Simpan produk di keranjang dan checkout lebih cepat" },
  { ikon: "truk", teks: "Pilih pengantaran ke alamat atau pickup di lokasi" },
  { ikon: "paket", teks: "Pantau status pesanan dan unduh invoice" },
  { ikon: "bintang", teks: "Beri ulasan setelah pesanan selesai" },
];

/** Tata letak halaman masuk & daftar pelanggan (Wireframe P04 / P05). */
export function AuthShell({ judul, subjudul, children }: { judul: string; subjudul: string; children: ReactNode }) {
  return (
    <div className="container-page py-8 md:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-[1.75rem] border border-kayu-100 bg-white shadow-serat-lg md:grid-cols-[0.9fr_1.1fr]">
        <aside className="hero-cahaya hidden bg-kayu-900 p-10 text-kayu-50 md:flex md:flex-col">
          <p className="font-display text-3xl leading-tight font-semibold">Satu akun untuk semua pesanan Anda di Jati Kembang</p>
          <ul className="mt-8 space-y-5">
            {MANFAAT.map((m) => (
              <li key={m.teks} className="flex items-start gap-3 text-sm text-kayu-100">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-madu-300 ring-1 ring-white/10 shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]">
                  <Icon name={m.ikon} className="h-5 w-5" />
                </span>
                <span className="pt-2">{m.teks}</span>
              </li>
            ))}
          </ul>
          <p className="mt-auto border-t border-white/10 pt-6 text-sm text-kayu-300">Jati Kembang, Kota Madiun. Mengurus kayu jati sejak 2004.</p>
        </aside>
        <div className="p-6 sm:p-10">
          <h1 className="h-page">{judul}</h1>
          <p className="mt-1 text-sm text-stone-600">{subjudul}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Tombol "Masuk/Daftar dengan Google" + pemisah "atau". */
export function TombolGoogle({ next, label }: { next: string; label: string }) {
  return (
    <>
      <a href={`/api/auth/google?next=${encodeURIComponent(next)}`} className="btn w-full border border-kayu-200 bg-white py-3 text-kayu-950 shadow-serat-sm hover:-translate-y-px hover:bg-kayu-50 ">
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
