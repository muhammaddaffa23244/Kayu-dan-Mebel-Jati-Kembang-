import Link from "next/link";
import { Icon, type IconName } from "@/components/ui/Icon";
import { formatTanggal } from "@/lib/format";
import type { Aktivitas } from "@/lib/statistik";

const JENIS: Record<Aktivitas["jenis"], { ikon: IconName; warna: string; teks: (a: Aktivitas) => string; href: (a: Aktivitas) => string }> = {
  pesanan: { ikon: "keranjang", warna: "bg-kayu-100 text-kayu-800", teks: (a) => `${a.nama} membuat pesanan ${a.ref}`, href: (a) => `/admin/pesanan/${a.id}` },
  lunas: { ikon: "centang", warna: "bg-green-100 text-green-800", teks: (a) => `Pembayaran ${a.ref} dari ${a.nama} lunas`, href: (a) => `/admin/pesanan/${a.id}` },
  ulasan: { ikon: "bintang", warna: "bg-madu-100 text-kayu-900", teks: (a) => `${a.nama} memberi ulasan ${a.rating}★ untuk ${a.ref}`, href: () => "/admin/ulasan" },
  pertanyaan: { ikon: "chat", warna: "bg-sky-50 text-sky-800", teks: (a) => `${a.nama} mengirim pesanan khusus: ${a.ref}`, href: (a) => `/admin/pertanyaan/${a.id}` },
};

/** Linimasa aktivitas pelanggan (dipakai dashboard Admin & Superadmin). */
export function AktivitasTerbaru({ data }: { data: Aktivitas[] }) {
  return (
    <section aria-labelledby="judul-aktivitas" className="card min-w-0 self-start overflow-hidden">
      <div className="border-b border-kayu-100 px-5 py-4">
        <h2 id="judul-aktivitas" className="h-section">Aktivitas pelanggan terbaru</h2>
        <p className="text-xs text-stone-500">Pesanan, pembayaran lunas, ulasan, dan pertanyaan dari pelanggan.</p>
      </div>
      {data.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-6 text-sm text-stone-600">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-kayu-50 text-kayu-500 ring-1 ring-kayu-100">
            <Icon name="jam" className="h-5 w-5" aria-hidden />
          </span>
          Belum ada aktivitas pelanggan. Aktivitas baru akan muncul di sini.
        </div>
      ) : (
        <ul className="divide-y divide-kayu-100">
          {data.map((a, i) => {
            const j = JENIS[a.jenis];
            return (
              <li key={`${a.jenis}-${a.id}-${i}`}>
                <Link href={j.href(a)} className="group flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-kayu-50 focus-visible:bg-kayu-50">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:scale-110 ${j.warna}`}>
                    <Icon name={j.ikon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-kayu-950">{j.teks(a)}</span>
                  <time dateTime={new Date(a.waktu).toISOString()} title={formatTanggal(a.waktu, true)} className="shrink-0 text-xs text-stone-500">
                    {a.lalu}
                  </time>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
