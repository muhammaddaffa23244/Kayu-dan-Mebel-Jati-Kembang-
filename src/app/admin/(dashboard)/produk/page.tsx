import Link from "next/link";
import { hapusProduk } from "@/actions/admin";
import { ProductImage } from "@/components/ProductCard";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { getKategoriList, type Produk } from "@/lib/data";
import { formatRupiah } from "@/lib/format";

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
      <h1 className="h-page">Daftar produk</h1>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="q" className="label">Cari produk</label>
            <input id="q" name="q" defaultValue={q} placeholder="Nama produk…" className="input w-56" />
          </div>
          <div>
            <label htmlFor="kategori" className="label">Kategori</label>
            <select id="kategori" name="kategori" defaultValue={idKategori || ""} className="input w-48">
              <option value="">Semua kategori</option>
              {kategori.map((k) => <option key={k.id_kategori} value={k.id_kategori}>{k.nama_kategori}</option>)}
            </select>
          </div>
          <button type="submit" className="btn-outline">Terapkan</button>
        </form>
        <Link href="/admin/produk/tambah" className="btn-dark">Tambah produk</Link>
      </div>

      <p className="mt-4 text-sm text-stone-500">{total} produk</p>
      {produk.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="Produk tidak ditemukan.">Ubah kata kunci atau reset kategori; tambah produk jika diperlukan.</EmptyState>
        </div>
      ) : (
        <div className="table-wrap mt-3 bg-white">
          <table className="table">
            <thead>
              <tr><th>Gambar</th><th>Nama produk</th><th>Kategori</th><th>Harga</th><th>Ukuran</th><th>Konten SEO</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {produk.map((p) => (
                <tr key={p.id_produk}>
                  <td><ProductImage produk={p} className="w-16 rounded" width={80} height={60} /></td>
                  <td>
                    <Link href={`/produk/${p.slug}`} target="_blank" className="font-medium hover:underline">{p.nama_produk}</Link>
                    <br /><span className="text-xs text-stone-500">/produk/{p.slug}</span>
                  </td>
                  <td>{p.nama_kategori}</td>
                  <td>{formatRupiah(p.harga)}</td>
                  <td>{p.ukuran}</td>
                  <td>
                    {p.seo_status ? (
                      <span className={p.seo_status === "publikasi" ? "text-green-700" : "text-amber-700"}>{p.seo_status === "publikasi" ? "Publikasi" : "Draf"}</span>
                    ) : (
                      <Link href={`/admin/seo/editor?produk=${p.id_produk}`} className="link text-xs">Buat konten SEO</Link>
                    )}
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <Link href={`/admin/produk/${p.id_produk}`} className="btn-outline btn-sm">Ubah</Link>
                      <form action={hapusProduk}>
                        <input type="hidden" name="id_produk" value={p.id_produk} />
                        <ConfirmButton message={`Hapus produk "${p.nama_produk}"? Produk hilang dari katalog. Produk yang sudah pernah dipesan tidak dapat dihapus.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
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
        <div className="mt-4 flex items-center gap-2 text-sm">
          {halaman > 1 && <Link href={qs(halaman - 1)} className="btn-outline btn-sm">Sebelumnya</Link>}
          <span>Halaman {halaman} / {jumlahHalaman}</span>
          {halaman < jumlahHalaman && <Link href={qs(halaman + 1)} className="btn-outline btn-sm">Berikutnya</Link>}
        </div>
      )}
    </div>
  );
}
