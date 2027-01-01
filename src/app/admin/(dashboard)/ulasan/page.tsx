import Link from "next/link";
import type { Metadata } from "next";
import { EmptyState, Stars } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { angkaDesimal, formatTanggal, teksUlasan } from "@/lib/format";

export const metadata: Metadata = { title: "Ulasan pelanggan" };

type Props = { searchParams: Promise<{ rating?: string; q?: string }> };

// [TAMBAHAN] Ulasan dari pelanggan (Wireframe P11) dipantau admin: produk, pesanan asal, dan isi ulasan.
// Hanya baca: ulasan adalah pendapat pelanggan, admin tidak mengubahnya.
export default async function UlasanAdminPage({ searchParams }: Props) {
  const sp = await searchParams;
  const rating = Number(sp.rating);
  const q = sp.q?.trim() ?? "";
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (rating >= 1 && rating <= 5) {
    where.push("ul.rating = ?");
    params.push(rating);
  }
  if (q) {
    where.push("(pr.nama_produk ILIKE ? OR u.nama ILIKE ? OR p.kode_pesanan ILIKE ?)");
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  const [ringkas, sebaran, daftar] = await Promise.all([
    queryOne<{ total: number; rata: number | null }>("SELECT COUNT(*) AS total, AVG(rating)::float AS rata FROM ulasan"),
    query<{ rating: number; n: number }>("SELECT rating, COUNT(*) AS n FROM ulasan GROUP BY rating"),
    query<{
      id_ulasan: number;
      rating: number;
      komentar: string;
      tanggal_ulasan: Date;
      nama_produk: string;
      slug: string;
      nama: string;
      id_pesanan: number;
      kode_pesanan: string;
    }>(
      `SELECT ul.id_ulasan, ul.rating, ul.komentar, ul.tanggal_ulasan, pr.nama_produk, pr.slug, u.nama, p.id_pesanan, p.kode_pesanan
       FROM ulasan ul JOIN produk pr ON pr.id_produk = ul.id_produk JOIN "user" u ON u.id_user = ul.id_user
       JOIN pesanan p ON p.id_pesanan = ul.id_pesanan
       ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY ul.tanggal_ulasan DESC LIMIT 200`,
      params,
    ),
  ]);
  const total = ringkas?.total ?? 0;
  const jumlah = (r: number) => sebaran.find((s) => s.rating === r)?.n ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h-page">Ulasan pelanggan</h1>
        <p className="mt-1 text-sm text-stone-500">Ulasan masuk setelah pelanggan menyelesaikan pesanan. Ulasan juga tampil di halaman produk.</p>
      </div>

      <section className="grid gap-4 md:grid-cols-[220px_1fr]">
        <div className="card-pad flex flex-col items-center justify-center text-center">
          <p className="text-xs text-stone-500">Rata-rata rating</p>
          <p className="mt-1 font-display text-4xl text-kayu-900">{ringkas?.rata ? angkaDesimal(ringkas.rata) : "–"}</p>
          {ringkas?.rata ? <Stars value={ringkas.rata} className="mt-1" /> : null}
          <p className="mt-1 text-xs text-stone-500">{total} ulasan</p>
        </div>
        <div className="card-pad space-y-1.5">
          {[5, 4, 3, 2, 1].map((r) => {
            const n = jumlah(r);
            return (
              <Link key={r} href={`/admin/ulasan?rating=${r}`} className="flex items-center gap-3 rounded-lg px-1 py-0.5 text-sm hover:bg-kayu-50 pointer-coarse:py-2">
                <span className="w-10 shrink-0 text-stone-600">{r} ★</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-kayu-100">
                  <span className="block h-full rounded-full bg-madu-500" style={{ width: total ? `${(n / total) * 100}%` : "0%" }} />
                </span>
                <span className="w-8 shrink-0 text-right text-stone-600">{n}</span>
              </Link>
            );
          })}
        </div>
      </section>

      <form className="card-pad flex flex-wrap items-end gap-3" method="get">
        <div className="min-w-48 flex-1">
          <label htmlFor="q" className="label">Cari produk, pelanggan, atau ID pesanan</label>
          <input id="q" name="q" defaultValue={q} placeholder="mis. kursi / JK-001" className="input" />
        </div>
        <div>
          <label htmlFor="rating" className="label">Rating</label>
          <select id="rating" name="rating" defaultValue={rating >= 1 && rating <= 5 ? String(rating) : ""} className="input">
            <option value="">Semua</option>
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>{r} bintang</option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-dark">Terapkan</button>
        {(q || sp.rating) && <Link href="/admin/ulasan" className="btn-outline">Reset</Link>}
      </form>

      {daftar.length === 0 ? (
        <EmptyState icon="bintang" title={total ? "Tidak ada ulasan yang cocok." : "Belum ada ulasan."}>
          {total ? "Ubah kata kunci atau filter rating." : "Ulasan muncul setelah pelanggan menyelesaikan pesanan dan memberi penilaian."}
        </EmptyState>
      ) : (
        <ul className={`grid gap-3 ${daftar.length > 1 ? "xl:grid-cols-2" : ""}`}>
          {daftar.map((u) => (
            <li key={u.id_ulasan} className="card-pad">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={u.rating} />
                  <Link href={`/produk/${u.slug}`} target="_blank" className="font-semibold text-kayu-950 hover:underline">{u.nama_produk}</Link>
                </div>
                <span className="text-xs text-stone-500">{formatTanggal(u.tanggal_ulasan, true)}</span>
              </div>
              <p className="mt-2 text-sm text-stone-700">{teksUlasan(u.komentar)}</p>
              <p className="mt-2 text-xs text-stone-500">
                {u.nama} • pesanan <Link href={`/admin/pesanan/${u.id_pesanan}`} className="link">{u.kode_pesanan}</Link>
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
