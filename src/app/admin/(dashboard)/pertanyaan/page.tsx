import Link from "next/link";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatRupiah, formatTanggal, truncate } from "@/lib/format";
import { type PesananKhusus, STATUS_PK, type StatusPK } from "@/lib/pesanan-khusus";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pesanan khusus" };

// Pertanyaan produk / pesanan khusus (job order) dari halaman Tentang & kontak (Wireframe P12).
// [TAMBAHAN] Setiap pertanyaan dibuka untuk dibalas, diberi penawaran harga, dan ditindaklanjuti sampai selesai.

const FILTER: { kunci: string; label: string; where: string }[] = [
  { kunci: "perlu", label: "Perlu ditanggapi", where: "sudah_ditanggapi = 0" },
  { kunci: "proses", label: "Dalam proses", where: "status IN ('dibalas','penawaran','disetujui','ditolak')" },
  { kunci: "selesai", label: "Selesai", where: "status = 'selesai'" },
  { kunci: "semua", label: "Semua", where: "TRUE" },
];

type Baris = PesananKhusus & { pesan_terakhir: string | null; pengirim_terakhir: string | null };

export default async function PertanyaanPage({ searchParams }: { searchParams: Promise<{ pesan?: string; filter?: string }> }) {
  const sp = await searchParams;
  const f = FILTER.find((x) => x.kunci === sp.filter) ?? FILTER[0];
  const [data, jumlah] = await Promise.all([
    query<Baris>(
      `SELECT q.*, b.isi AS pesan_terakhir, b.pengirim AS pengirim_terakhir
       FROM pertanyaan q
       LEFT JOIN LATERAL (
         SELECT isi, pengirim FROM balasan_pertanyaan WHERE id_pertanyaan = q.id_pertanyaan ORDER BY dikirim_pada DESC, id_balasan DESC LIMIT 1
       ) b ON TRUE
       WHERE ${f.where}
       ORDER BY q.sudah_ditanggapi, q.diperbarui_pada DESC LIMIT 200`,
    ),
    queryOne<Record<string, number>>(
      `SELECT ${FILTER.map((x) => `(SELECT COUNT(*) FROM pertanyaan WHERE ${x.where}) AS ${x.kunci}`).join(", ")}`,
    ),
  ]);

  return (
    <div>
      <h1 className="h-page">Pesanan khusus &amp; pertanyaan</h1>
      <p className="mt-1 text-sm text-stone-500">
        Buka setiap pertanyaan untuk membalas, mengirim penawaran harga, dan menindaklanjuti sampai selesai. Pelanggan melihat balasan di halaman status pesanan khususnya.
      </p>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} /></div>

      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Filter pesanan khusus">
        {FILTER.map((x) => (
          <Link
            key={x.kunci}
            href={x.kunci === "perlu" ? "/admin/pertanyaan" : `/admin/pertanyaan?filter=${x.kunci}`}
            aria-current={x.kunci === f.kunci ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold transition ${x.kunci === f.kunci ? "bg-kayu-800 text-white" : "bg-white text-kayu-800 ring-1 ring-kayu-200 hover:bg-kayu-50"}`}
          >
            {x.label} <span className="tabular-nums opacity-80">({Number(jumlah?.[x.kunci] ?? 0)})</span>
          </Link>
        ))}
      </nav>

      {data.length === 0 ? (
        <EmptyState title={f.kunci === "perlu" ? "Semua pertanyaan sudah ditanggapi." : "Belum ada data."} icon="chat" />
      ) : (
        <ul className="space-y-3">
          {data.map((d) => {
            const s = STATUS_PK[d.status as StatusPK];
            const balasanPelanggan = d.sudah_ditanggapi === 0 && d.status !== "baru";
            return (
              <li key={d.id_pertanyaan}>
                <Link
                  href={`/admin/pertanyaan/${d.id_pertanyaan}`}
                  className={`card-pad block transition hover:-translate-y-0.5 hover:shadow-md ${d.sudah_ditanggapi ? "" : "ring-2 ring-madu-300"}`}
                  data-id-pertanyaan={d.id_pertanyaan}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs text-stone-500">{d.kode} · {d.nama} · {d.no_hp} · {formatTanggal(d.diperbarui_pada, true)}</p>
                      <p className="font-semibold text-kayu-950">{d.kebutuhan}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {d.status === "baru" && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Baru</span>}
                      {balasanPelanggan && <span className="rounded-full bg-red-600 px-2 py-0.5 text-xs font-bold text-white">Balasan pelanggan</span>}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.kelas}`}>{s.label}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-stone-700">
                    {d.pesan_terakhir ? (
                      <>
                        <span className="text-stone-500">{d.pengirim_terakhir === "admin" ? "Anda: " : `${d.nama}: `}</span>
                        {truncate(d.pesan_terakhir, 160)}
                      </>
                    ) : (
                      truncate(d.detail, 160)
                    )}
                  </p>
                  {d.harga_penawaran != null && <p className="mt-1 text-xs text-stone-500">Penawaran: {formatRupiah(d.harga_penawaran)}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
