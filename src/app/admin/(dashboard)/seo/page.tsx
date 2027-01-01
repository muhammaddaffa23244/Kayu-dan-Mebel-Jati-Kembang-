import { Suspense } from "react";
import { CatatanHarian } from "@/components/panel/CatatanHarian";
import { DataGoogleLengkap, DataGoogleMemuat } from "@/components/panel/DataGoogle";
import { StatusGoogle, StatusGoogleMemuat } from "@/components/panel/StatusGoogle";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { buatDrafSeoOtomatis, hapusSeo, publikasikanSemuaDrafSeo } from "@/actions/admin";
import { ConfirmButton, PendingButton } from "@/components/ui/ConfirmButton";
import { EmptyState, FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";
import { formatTanggal } from "@/lib/format";
import { getHalamanStatis } from "@/lib/seo";
import { susunDrafSeoBaru } from "@/lib/seo-draf";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Konten SEO" };

type Props = { searchParams: Promise<{ q?: string; target?: string; pesan?: string; galat?: string; periode?: string }> };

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

  // Semua query halaman ini saling lepas, jadi dijalankan bersamaan agar halaman (dan tombol filternya) cepat tampil.
  const [konten, tanpaSeo, halaman, drafBaru, menunggu] = await Promise.all([
    query<{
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
    ),
    query<{ id_produk: number; nama_produk: string; nama_kategori: string }>(
      `SELECT p.id_produk, p.nama_produk, k.nama_kategori FROM produk p JOIN kategori k ON k.id_kategori = p.id_kategori
       LEFT JOIN konten_seo s ON s.id_produk = p.id_produk
       WHERE s.id_seo IS NULL ORDER BY k.nama_kategori, p.nama_produk`,
    ),
    getHalamanStatis(),
    susunDrafSeoBaru(),
    query<{ n: number }>("SELECT COUNT(*)::int AS n FROM konten_seo WHERE status = 'draf'"),
  ]);
  const tanpaSeoPerKategori = Map.groupBy(tanpaSeo, (p) => p.nama_kategori);
  const disaring = Boolean(q || sp.target);
  const jumlahDraf = menunggu[0]?.n ?? 0;
  const label = (url: string, nama: string | null) => nama ?? halaman.find((h) => h.url === url)?.label ?? url;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl min-w-0 flex-1 basis-80">
          <h1 className="h-page">Daftar konten SEO</h1>
          <p className="mt-1 text-sm text-stone-500">
            Keyword, title, meta description, heading, URL, alt image, dan internal link per halaman.
            Hanya konten berstatus “Publikasi” yang diterapkan pada website.
          </p>
        </div>
        <Link href="/admin/seo/editor" className="btn-dark" data-kop-aksi>Buat konten SEO</Link>
      </div>
      <div className="mt-4"><FlashMessage pesan={sp.pesan} galat={sp.galat} /></div>

      <div className="mb-6">
        <Suspense key={sp.periode ?? "28h"} fallback={<DataGoogleMemuat />}>
          <DataGoogleLengkap periode={sp.periode} basePath="/admin/seo" />
        </Suspense>
      </div>

      <div className="mb-6">
        <Suspense fallback={<DataGoogleMemuat />}>
          <CatatanHarian hrefCsv="/admin/seo/harian-csv" hrefPdf="/admin/seo/rekap-pdf" />
        </Suspense>
      </div>

      <div className="mb-6">
        <Suspense fallback={<StatusGoogleMemuat />}>
          <StatusGoogle ringkas />
        </Suspense>
      </div>

      <section className="card-pad mb-6" aria-labelledby="judul-draf-otomatis">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl min-w-0 flex-1 basis-80">
            <h2 id="judul-draf-otomatis" className="h-section">Draf SEO otomatis</h2>
            <p className="mt-1 text-sm text-stone-600">
              Website menyusun keyword, title, meta description, heading, alt image, dan internal link dari nama, kategori, harga,
              dan foto produk. Draf belum tampil di Google sampai dipublikasikan, dan setiap draf tetap bisa diubah satu per satu.
            </p>
            <p className="mt-2 text-sm font-semibold text-kayu-950 tabular-nums">
              {drafBaru.length > 0 ? `${drafBaru.length} halaman belum punya konten SEO` : "Semua halaman sudah punya konten SEO"}
              {jumlahDraf > 0 && <span className="font-normal text-stone-600">, {jumlahDraf} draf menunggu publikasi</span>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:grow">
            {drafBaru.length > 0 && (
              <form action={buatDrafSeoOtomatis} className="max-sm:flex max-sm:*:grow">
                <PendingButton className="btn-outline">Buat draf otomatis ({drafBaru.length})</PendingButton>
              </form>
            )}
            {jumlahDraf > 0 && (
              <form action={publikasikanSemuaDrafSeo} className="max-sm:flex max-sm:*:grow">
                <ConfirmButton
                  nada="sukses"
                  className="btn-dark"
                  labelYa="Ya, publikasikan"
                  message={`Publikasikan ${jumlahDraf} draf SEO? Judul dan deskripsi baru langsung tampil di website dan mulai dibaca Google. Catat tanggal hari ini sebagai awal periode sesudah optimasi.`}
                >
                  Publikasikan semua draf ({jumlahDraf})
                </ConfirmButton>
              </form>
            )}
          </div>
        </div>
      </section>

      <form method="get" className="card flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-0 flex-1 basis-56">
          <label htmlFor="q" className="label">Cari keyword / judul</label>
          <input id="q" name="q" defaultValue={q} placeholder="Cari konten…" className="input" />
        </div>
        <div className="basis-48 max-sm:grow">
          <label htmlFor="target" className="label">Target halaman</label>
          <select id="target" name="target" defaultValue={sp.target ?? ""} className="input">
            <option value="">Semua target</option>
            <option value="produk">Halaman produk</option>
            <option value="halaman">Beranda / katalog / kategori / tentang</option>
          </select>
        </div>
        <button type="submit" className="btn-outline">Terapkan</button>
        {disaring && <Link href="/admin/seo" className="link self-center text-sm">Reset</Link>}
      </form>

      {konten.length === 0 ? (
        <div className="mt-4">
          {disaring ? (
            <EmptyState title="Tidak ada konten SEO yang cocok" icon="cari">Ubah kata kunci atau pilih target halaman lain.</EmptyState>
          ) : (
            <EmptyState title="Belum ada konten SEO" icon="cari">
              Konten SEO mengatur judul, meta description, dan kata kunci yang dibaca Google untuk tiap produk atau halaman.
              Klik Buat draf otomatis di atas, atau mulai dari salah satu produk di bawah.
            </EmptyState>
          )}
        </div>
      ) : (
        <div className="table-wrap mt-4 bg-white">
          <table className="table tabel-hp">
            <thead><tr><th>Target produk / halaman</th><th>Keyword</th><th>Title tag</th><th>Panjang</th><th>Status</th><th className="text-right">Aksi</th></tr></thead>
            <tbody>
              {konten.map((k) => (
                <tr key={k.id_seo}>
                  <td className="penuh align-middle">
                    <span className="font-semibold text-kayu-950">{label(k.url, k.nama_produk)}</span>
                    <Link href={k.url} target="_blank" className="block text-xs break-words text-stone-500 hover:underline">{k.url}</Link>
                  </td>
                  <td data-label="Keyword" className="penuh align-middle">{k.keyword}</td>
                  <td className="penuh align-middle">{k.title}<span className="block text-xs text-stone-500">Diperbarui {formatTanggal(k.diperbarui_pada)}</span></td>
                  <td className="align-middle text-xs whitespace-nowrap">
                    <span className={panjangTitle(k.title.length)}>Title {k.title.length}</span>
                    <br />
                    <span className={panjangDesc(k.meta_description.length)}>Deskripsi {k.meta_description.length}</span>
                  </td>
                  <td className="ujung align-middle">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${k.status === "publikasi" ? "text-green-700" : "text-amber-700"}`}>
                      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${k.status === "publikasi" ? "bg-green-600" : "bg-amber-500"}`} />
                      {k.status === "publikasi" ? "Publikasi" : "Draf"}
                    </span>
                  </td>
                  <td className="penuh align-middle">
                    <div className="flex justify-end gap-2">
                      <Link href={`/admin/seo/editor?id=${k.id_seo}`} className="btn-outline btn-sm">Ubah</Link>
                      <form action={hapusSeo}>
                        <input type="hidden" name="id_seo" value={k.id_seo} />
                        <ConfirmButton message={`Hapus konten SEO "${k.title}"? Hanya konten SEO yang dihapus, bukan produk terkait.`} labelYa="Ya, hapus" className="btn-ikon-hapus" label={`Hapus konten SEO ${k.title}`}><Icon name="hapus" className="h-4 w-4" aria-hidden /></ConfirmButton>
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
          <p className="mt-1 text-sm text-stone-600">Halaman ini masih memakai metadata bawaan (nama dan deskripsi produk). Pilih produk untuk membuat konten SEO-nya.</p>
          <div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-6 md:grid-cols-3 xl:grid-cols-4">
            {[...tanpaSeoPerKategori].map(([kategori, daftar]) => (
              <div key={kategori} className="min-w-0">
                <h3 className="border-b border-kayu-100 pb-1.5 text-sm font-semibold text-kayu-950">
                  {kategori} <span className="font-normal text-stone-500">({daftar.length})</span>
                </h3>
                <ul className="mt-1.5 text-sm">
                  {daftar.map((p) => (
                    <li key={p.id_produk}>
                      <Link href={`/admin/seo/editor?produk=${p.id_produk}`} className="block py-1 text-stone-700 hover:text-kayu-950 hover:underline pointer-coarse:py-2.5">{p.nama_produk}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
