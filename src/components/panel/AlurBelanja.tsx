import type { EventGa4 } from "@/lib/google-inti";

/*
 * [TAMBAHAN] Alur belanja pengunjung dari Google Analytics 4: sampai tahap mana pengunjung memakai website,
 * dari datang (sesi) sampai membeli (event purchase). Dipakai di dashboard Admin & Superadmin dan di catatan per hari.
 * Tanpa state, jadi bisa dipakai di komponen server maupun klien.
 */

export type DataAlur = { sesi: number; event: Record<EventGa4, number> };

const TAHAP: { kunci: "sesi" | EventGa4; label: string; ket: string }[] = [
  { kunci: "sesi", label: "Datang ke website", ket: "kunjungan" },
  { kunci: "view_item", label: "Melihat produk", ket: "kali halaman produk dibuka" },
  { kunci: "add_to_cart", label: "Masuk keranjang", ket: "kali produk ditambahkan" },
  { kunci: "begin_checkout", label: "Mulai checkout", ket: "kali checkout dimulai" },
  { kunci: "purchase", label: "Membeli", ket: "pembelian lunas" },
];

const bil = (n: number) => n.toLocaleString("id-ID");
const persen = (n: number) => `${n.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
const desimal = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export function nilaiTahap(d: DataAlur) {
  return TAHAP.map((t) => ({ ...t, nilai: t.kunci === "sesi" ? d.sesi : d.event[t.kunci] }));
}

/** Tahap terakhir yang dicapai pengunjung pada data ini, untuk ringkasan satu baris. */
export function tahapTerjauh(d: DataAlur): string {
  const ada = nilaiTahap(d).filter((t) => t.nilai > 0);
  return ada.length ? ada[ada.length - 1].label.toLowerCase() : "belum ada kunjungan";
}

export function AlurBelanja({ data, judul = "Alur belanja pengunjung" }: { data: DataAlur; judul?: string }) {
  const tahap = nilaiTahap(data);
  const puncak = Math.max(1, ...tahap.map((t) => t.nilai));
  return (
    <figure className="rounded-2xl bg-white p-4 ring-1 ring-kayu-100 md:p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-semibold text-kayu-900">{judul}</span>
        <span className="text-xs text-stone-500">Persen = bagian yang lanjut dari tahap sebelumnya</span>
      </figcaption>
      <ol className="mt-3 space-y-2.5">
        {tahap.map((t, i) => {
          const lalu = i > 0 ? tahap[i - 1].nilai : 0;
          const lanjut = i > 0 && lalu > 0 ? (t.nilai / lalu) * 100 : null;
          // Tahap kedua membandingkan kejadian dengan kunjungan, jadi ditulis "per kunjungan", bukan persen yang bisa lewat 100%.
          const ket = i === 0 ? "awal" : lanjut === null ? "-" : i === 1 ? `${desimal(t.nilai / lalu)} per kunjungan` : `${persen(lanjut)} lanjut`;
          const terakhir = i === tahap.length - 1;
          return (
            <li
              key={t.kunci}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm sm:grid-cols-[minmax(0,9.5rem)_minmax(0,1fr)_auto]"
            >
              <span className="min-w-0">
                <span className="block truncate text-kayu-950">{t.label}</span>
                <span className="block truncate text-[11px] text-stone-500">{t.ket}</span>
              </span>
              {/* HP: batang pindah ke baris sendiri selebar kartu; tablet ke atas: di tengah. */}
              <span className="col-span-2 row-start-2 h-2 overflow-hidden rounded-full bg-kayu-100 sm:col-span-1 sm:row-start-auto" aria-hidden>
                <span
                  className={`block h-full rounded-full ${terakhir ? "bg-madu-500" : "bg-kayu-700"}`}
                  style={{ width: `${t.nilai > 0 ? Math.max(2, (t.nilai / puncak) * 100) : 0}%` }}
                />
              </span>
              <span className="text-right tabular-nums sm:w-28">
                <span className="font-semibold text-kayu-950">{bil(t.nilai)}</span>
                <span className="block text-[11px] text-stone-500">{ket}</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[11px] leading-relaxed text-stone-500">
        Tahap produk, keranjang, dan checkout dihitung per kejadian, jadi satu pengunjung yang melihat tiga produk tercatat tiga kali.
      </p>
    </figure>
  );
}
