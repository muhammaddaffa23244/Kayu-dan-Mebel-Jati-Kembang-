import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { hapusProduk } from "@/actions/admin";
import { ProductImage } from "@/components/ProductCard";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { getKategoriList, type Produk } from "@/lib/data";
import { formatRupiah } from "@/lib/format";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Daftar produk" };

type Props = { searchParams: Promise<{ q?: string; kategori?: string; halaman?: string; pesan?: string; galat?: string }> };
const PER = 20;

// Wireframe A03 (Gambar 3.36)
export default async function DaftarProdukAdminPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const idKategori = Number(sp.kategori) || 0;
  const halaman = Math.max(1, Number(sp.halaman) || 1);

  const where: string[] = [];
  const params: (string | number)[] = [];
  if (q) {
    where.push("p.nama_produk ILIKE ?");
    params.push(`%${q}%`);
  }
  if (idKategori) {
    where.push("p.id_kategori = ?");
    params.push(idKategori);
  }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const total = (await queryOne<{ n: number }>(`SELECT COUNT(*) AS n FROM produk p ${w}`, params))?.n ?? 0;
  const produk = await query<Produk & { seo_status: string | null }>(
    `SELECT p.*, k.nama_kategori, k.slug AS slug_kategori, s.status AS seo_status
     FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori LEFT JOIN konten_seo s ON s.id_produk = p.id_produk
     ${w} ORDER BY p.id_produk DESC LIMIT ? OFFSET ?`,
    [...params, PER, (halaman - 1) * PER],
  );
  const kategori = await getKategoriList();
  const jumlahHalaman = Math.max(1, Math.ceil(total / PER));
  const qs = (h: number) => `/admin/produk?${new URLSearchParams({ ...(q && { q }), ...(idKategori && { kategori: String(idKategori) }), halaman: String(h) })}`;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-page">Daftar produk</h1>
          <p className="mt-1 text-sm text-stone-500">{total} produk{q || idKategori ? " sesuai filter" : " di katalog"}</p>
        </div>
        <Link href="/admin/produk/tambah" className="btn-dark" data-kop-aksi>Tambah produk</Link>
      </div>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <form method="get" className="card mt-5 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="q" className="label">Cari produk</label>
          <input id="q" name="q" defaultValue={q} placeholder="Nama produk…" className="input" />
        </div>
        <div className="basis-48 max-sm:grow">
          <label htmlFor="kategori" className="label">Kategori</label>
          <select id="kategori" name="kategori" defaultValue={idKategori || ""} className="input">
            <option value="">Semua kategori</option>
            {kategori.map((k) => <option key={k.id_kategori} value={k.id_kategori}>{k.nama_kategori}</option>)}
          </select>
        </div>
        <button type="submit" className="btn-outline">Terapkan</button>
        {(q || idKategori > 0) && <Link href="/admin/produk" className="link self-center text-sm">Reset</Link>}
      </form>
      {produk.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="Produk tidak ditemukan.">Coba kata kunci lain atau tampilkan semua kategori. Produk baru bisa ditambahkan lewat tombol Tambah produk.</EmptyState>
        </div>
      ) : (
        <div className="table-wrap mt-4 bg-white">
          <table className="table tabel-hp">
            <thead>
              <tr><th>Produk</th><th>Kategori</th><th className="text-right">Harga</th><th>Ukuran</th><th>Konten SEO</th><th className="text-right">Aksi</th></tr>
            </thead>
            <tbody>
              {produk.map((p) => (
                <tr key={p.id_produk}>
                  <td className="penuh">
                    <div className="flex min-w-56 items-center gap-3">
                      <ProductImage produk={p} className="w-14 shrink-0 rounded-lg" width={80} height={60} />
                      <div className="min-w-0">
                        <Link href={`/produk/${p.slug}`} prefetch={false} target="_blank" className="inline-block py-1 font-semibold text-kayu-950 hover:underline">{p.nama_produk}</Link>
                        <p className="truncate text-xs text-stone-500">/produk/{p.slug}</p>
                      </div>
                    </div>
                  </td>
                  <td className="align-middle"><span className="rounded-full bg-kayu-50 px-2.5 py-0.5 text-xs font-medium text-kayu-800 ring-1 ring-kayu-100">{p.nama_kategori}</span></td>
                  <td className="ujung text-right align-middle font-semibold whitespace-nowrap text-kayu-950">{formatRupiah(p.harga)}</td>
                  <td data-label="Ukuran" className="penuh align-middle text-xs text-stone-500">{p.ukuran}</td>
                  <td className="align-middle">
                    {p.seo_status ? (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${p.seo_status === "publikasi" ? "text-green-700" : "text-amber-700"}`}>
                        <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${p.seo_status === "publikasi" ? "bg-green-600" : "bg-amber-500"}`} />
                        {p.seo_status === "publikasi" ? "Publikasi" : "Draf"}
                      </span>
                    ) : (
                      <Link href={`/admin/seo/editor?produk=${p.id_produk}`} className="group inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-kayu-900 pointer-coarse:min-h-11">
                        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-stone-300" />
                        SEO belum ada <span className="text-kayu-700 underline decoration-kayu-300 underline-offset-2 group-hover:decoration-kayu-700">buat</span>
                      </Link>
                    )}
                  </td>
                  <td className="align-middle">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/produk/${p.id_produk}`} className="btn-outline btn-sm">Ubah</Link>
                      <form action={hapusProduk}>
                        <input type="hidden" name="id_produk" value={p.id_produk} />
                        <ConfirmButton message={`Hapus produk "${p.nama_produk}"? Produk hilang dari katalog. Produk yang sudah pernah dipesan tidak dapat dihapus.`} labelYa="Ya, hapus" className="btn-ikon-hapus" label={`Hapus ${p.nama_produk}`}><Icon name="hapus" className="h-4 w-4" aria-hidden /></ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {jumlahHalaman > 1 && (
        <nav aria-label="Halaman daftar produk" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-stone-500">
            {produk.length > 0 && <>Menampilkan {(halaman - 1) * PER + 1}–{(halaman - 1) * PER + produk.length} dari {total} produk</>}
          </p>
          <div className="flex items-center gap-2">
            {halaman > 1 && <Link href={qs(halaman - 1)} className="btn-outline btn-sm">Sebelumnya</Link>}
            <span>Halaman {halaman} / {jumlahHalaman}</span>
            {halaman < jumlahHalaman && <Link href={qs(halaman + 1)} className="btn-outline btn-sm">Berikutnya</Link>}
          </div>
        </nav>
      )}
    </div>
  );
}
