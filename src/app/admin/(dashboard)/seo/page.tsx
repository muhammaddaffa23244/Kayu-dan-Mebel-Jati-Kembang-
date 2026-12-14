import { Suspense } from "react";
import { StatusGoogle, StatusGoogleMemuat } from "@/components/panel/StatusGoogle";
import Link from "next/link";
import { hapusSeo } from "@/actions/admin";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";
import { formatTanggal } from "@/lib/format";
import { getHalamanStatis } from "@/lib/seo";

type Props = { searchParams: Promise<{ q?: string; target?: string; pesan?: string; galat?: string }> };

// Panduan panjang (rekomendasi UX pada Wireframe A10, bukan batas mutlak Google).
const panjangTitle = (n: number) => (n >= 30 && n <= 60 ? "text-green-700" : "text-amber-700");
const panjangDesc = (n: number) => (n >= 120 && n <= 160 ? "text-green-700" : "text-amber-700");

// Wireframe A09 (Gambar 3.42)
export default async function DaftarSeoPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const where: string[] = [];
  const params: string[] = [];
  if (q) {
    where.push("(s.keyword ILIKE ? OR s.title ILIKE ?)");
    params.push(`%${q}%`, `%${q}%`);
  }
  if (sp.target === "produk") where.push("s.id_produk IS NOT NULL");
  if (sp.target === "halaman") where.push("s.id_produk IS NULL");

  const konten = await query<{
    id_seo: number;
    url: string;
    keyword: string;
    title: string;
    meta_description: string;
    status: string;
    nama_produk: string | null;
    diperbarui_pada: Date;
  }>(
    `SELECT s.id_seo, s.url, s.keyword, s.title, s.meta_description, s.status, s.diperbarui_pada, p.nama_produk
     FROM konten_seo s LEFT JOIN produk p ON p.id_produk = s.id_produk
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY s.diperbarui_pada DESC`,
    params,
  );
  const tanpaSeo = await query<{ id_produk: number; nama_produk: string }>(
    `SELECT p.id_produk, p.nama_produk FROM produk p LEFT JOIN konten_seo s ON s.id_produk = p.id_produk
     WHERE s.id_seo IS NULL ORDER BY p.nama_produk`,
  );
  const halaman = await getHalamanStatis();
  const label = (url: string, nama: string | null) => nama ?? halaman.find((h) => h.url === url)?.label ?? url;

  return (
    <div>
      <h1 className="h-page">Daftar konten SEO</h1>
      <p className="mt-1 text-sm text-stone-500">
        Elemen SEO On-Page per halaman: keyword, title, meta description, heading, URL, alt image, dan internal link.
        Hanya konten berstatus “Publikasi” yang diterapkan pada website.
      </p>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <div className="mb-6">
        <Suspense fallback={<StatusGoogleMemuat />}>
          <StatusGoogle ringkas />
        </Suspense>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <form method="get" className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="q" className="label">Cari keyword / judul</label>
            <input id="q" name="q" defaultValue={q} placeholder="Cari konten…" className="input w-60" />
          </div>
          <div>
            <label htmlFor="target" className="label">Target halaman</label>
            <select id="target" name="target" defaultValue={sp.target ?? ""} className="input w-48">
              <option value="">Semua target</option>
              <option value="produk">Halaman produk</option>
              <option value="halaman">Beranda / katalog / kategori / tentang</option>
            </select>
          </div>
          <button type="submit" className="btn-outline">Terapkan</button>
        </form>
        <Link href="/admin/seo/editor" className="btn-dark">Buat konten SEO</Link>
      </div>

      {konten.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="Belum ada konten SEO" icon="cari">
            Konten SEO mengatur judul, meta description, dan kata kunci yang dibaca Google untuk tiap produk atau halaman.
            <div className="mt-4"><Link href="/admin/seo/editor" className="btn-dark btn-sm">Buat konten SEO pertama</Link></div>
          </EmptyState>
        </div>
      ) : (
        <div className="table-wrap mt-4 bg-white">
          <table className="table">
            <thead><tr><th>Target produk / halaman</th><th>Keyword</th><th>Title tag</th><th>Panjang</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {konten.map((k) => (
                <tr key={k.id_seo}>
                  <td>
                    {label(k.url, k.nama_produk)}
                    <br />
                    <Link href={k.url} target="_blank" className="text-xs text-stone-500 hover:underline">{k.url}</Link>
                  </td>
                  <td>{k.keyword}</td>
                  <td>{k.title}<br /><span className="text-xs text-stone-500">Diperbarui {formatTanggal(k.diperbarui_pada)}</span></td>
                  <td className="whitespace-nowrap text-xs">
                    <span className={panjangTitle(k.title.length)}>Title {k.title.length}</span>
                    <br />
                    <span className={panjangDesc(k.meta_description.length)}>Deskripsi {k.meta_description.length}</span>
                  </td>
                  <td className={k.status === "publikasi" ? "text-green-700" : "text-amber-700"}>{k.status === "publikasi" ? "Publikasi" : "Draf"}</td>
                  <td>
                    <div className="flex gap-2">
                      <Link href={`/admin/seo/editor?id=${k.id_seo}`} className="btn-outline btn-sm">Ubah</Link>
                      <form action={hapusSeo}>
                        <input type="hidden" name="id_seo" value={k.id_seo} />
                        <ConfirmButton message={`Hapus konten SEO "${k.title}"? Hanya konten SEO yang dihapus, bukan produk terkait.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint mt-2">Panduan panjang: title ±30–60 karakter, meta description ±120–160 karakter (rekomendasi, bukan batas mutlak).</p>

      {tanpaSeo.length > 0 && (
        <section className="card-pad mt-8">
          <h2 className="h-section">Produk belum memiliki konten SEO ({tanpaSeo.length})</h2>
          <p className="mt-1 text-sm text-stone-600">Halaman ini masih memakai metadata bawaan (nama dan deskripsi produk).</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {tanpaSeo.map((p) => (
              <li key={p.id_produk}><Link href={`/admin/seo/editor?produk=${p.id_produk}`} className="btn-outline btn-sm">{p.nama_produk}</Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
