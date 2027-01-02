"use client";

import Link from "next/link";
import { useState } from "react";
import { simpanSeo } from "@/actions/admin";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";

type ProdukOpsi = { id_produk: number; nama_produk: string; slug: string; alt_gambar: string | null; deskripsi: string; terpakai: boolean };
type Awal = {
  id_seo: number | null;
  id_produk: number | null;
  url: string;
  keyword: string;
  title: string;
  meta_description: string;
  heading: string;
  alt_image: string;
  internal_link: string;
  deskripsi: string;
  status: "draf" | "publikasi";
};

function Counter({ n, min, max }: { n: number; min: number; max: number }) {
  const ok = n >= min && n <= max;
  return (
    <span className={`text-xs ${ok ? "text-green-700" : "text-amber-700"}`}>
      {n} karakter (panduan ±{min}–{max})
    </span>
  );
}

/** Wireframe A10: metadata On-Page + pratinjau SERP (bukan ranking Google). */
export function SeoEditorForm({
  awal,
  produk,
  halaman,
  domain,
}: {
  awal: Awal;
  produk: ProdukOpsi[];
  halaman: { url: string; label: string; terpakai: boolean }[];
  domain: string;
}) {
  const [idProduk, setIdProduk] = useState<number | null>(awal.id_produk);
  const pilihan = produk.find((p) => p.id_produk === idProduk) ?? null;
  const [slug, setSlug] = useState(awal.id_produk ? awal.url.replace(/^\/produk\//, "") : "");
  const [urlHalaman, setUrlHalaman] = useState(awal.id_produk ? "" : awal.url);
  const [title, setTitle] = useState(awal.title);
  const [desc, setDesc] = useState(awal.meta_description);
  const [alt, setAlt] = useState(awal.alt_image);
  const [deskripsi, setDeskripsi] = useState(awal.deskripsi);

  const urlAkhir = idProduk ? `/produk/${slug}` : urlHalaman;

  return (
    <ActionForm action={simpanSeo} className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      {awal.id_seo && <input type="hidden" name="id_seo" value={awal.id_seo} />}
      <section className="card-pad space-y-4">
        <h2 className="h-section">Metadata On-Page</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="id_produk" className="label">Produk terkait (opsional)</label>
            <select
              id="id_produk"
              name="id_produk"
              value={idProduk ?? ""}
              onChange={(e) => {
                const id = Number(e.target.value) || null;
                setIdProduk(id);
                const p = produk.find((x) => x.id_produk === id);
                if (p) {
                  setSlug(p.slug);
                  if (!deskripsi) setDeskripsi(p.deskripsi);
                  if (!alt) setAlt(p.alt_gambar ?? "");
                }
              }}
              className="input"
            >
              <option value="">Tanpa produk (halaman lain)</option>
              {produk.map((p) => (
                <option key={p.id_produk} value={p.id_produk} disabled={p.terpakai && p.id_produk !== awal.id_produk}>
                  {p.nama_produk}{p.terpakai && p.id_produk !== awal.id_produk ? " (sudah punya konten SEO)" : ""}
                </option>
              ))}
            </select>
            <FieldError name="id_produk" />
            <p className="hint">Boleh dikosongkan untuk halaman Beranda, Katalog, Kategori, atau Tentang.</p>
          </div>

          {idProduk ? (
            <div>
              <label htmlFor="slug" className="label">URL / slug *</label>
              <div className="flex items-center gap-1">
                <span className="text-sm text-stone-500">/produk/</span>
                <input id="slug" name="slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"))} required className="input" />
              </div>
              <FieldError name="slug" />
              <p className="hint">Huruf kecil dan tanda hubung, berisi kata kunci. Mengubah slug juga mengubah URL halaman produk.</p>
            </div>
          ) : (
            <div>
              <label htmlFor="url_halaman" className="label">Halaman target *</label>
              <select id="url_halaman" name="url_halaman" value={urlHalaman} onChange={(e) => setUrlHalaman(e.target.value)} required className="input">
                <option value="">Pilih halaman</option>
                {halaman.map((h) => (
                  <option key={h.url} value={h.url} disabled={h.terpakai && h.url !== awal.url}>
                    {h.label} ({h.url}){h.terpakai && h.url !== awal.url ? " (sudah ada)" : ""}
                  </option>
                ))}
              </select>
              <FieldError name="url_halaman" />
            </div>
          )}
          <div>
            <label htmlFor="keyword" className="label">Keyword *</label>
            <input id="keyword" name="keyword" defaultValue={awal.keyword} maxLength={150} required placeholder="mis. gawang pintu jati Madiun" className="input" />
            <FieldError name="keyword" />
            <p className="hint">Kata kunci utama halaman; pisahkan dengan koma bila lebih dari satu.</p>
          </div>
          <div>
            <label htmlFor="heading" className="label">Heading (H1) *</label>
            <input id="heading" name="heading" defaultValue={awal.heading} maxLength={150} required className="input" />
            <FieldError name="heading" />
            <p className="hint">Satu H1 per halaman yang menggambarkan isi halaman.</p>
          </div>
        </div>
        <div>
          <label htmlFor="title" className="label">Title / title tag *</label>
          <input id="title" name="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} required className="input" />
          <FieldError name="title" />
          <Counter n={title.length} min={30} max={60} />
        </div>
        <div>
          <label htmlFor="meta_description" className="label">Meta description *</label>
          <textarea id="meta_description" name="meta_description" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} required className="input" />
          <FieldError name="meta_description" />
          <Counter n={desc.length} min={120} max={160} />
        </div>
        <div>
          <label htmlFor="deskripsi_seo" className="label">{idProduk ? "Deskripsi produk *" : "Deskripsi halaman (opsional)"}</label>
          <textarea
            id="deskripsi_seo"
            name="deskripsi_seo"
            rows={6}
            value={deskripsi}
            onChange={(e) => setDeskripsi(e.target.value)}
            maxLength={5000}
            required={Boolean(idProduk)}
            className="input"
          />
          <FieldError name="deskripsi_seo" />
          <p className="hint">
            {idProduk
              ? "Teks di bagian Deskripsi halaman produk. "
              : "Teks pembuka di bawah judul halaman kategori (halaman lain tidak menampilkannya). "}
            Baru tampil di website setelah status Publikasi. Selama masih draf, halaman memakai deskripsi lama. Pisahkan paragraf dengan baris kosong.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="alt_image" className="label">Alt image {idProduk ? "*" : ""}</label>
            <input id="alt_image" name="alt_image" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={255} className="input" />
            <FieldError name="alt_image" />
            <p className="hint">Tulis apa yang terlihat di foto, misalnya jenis kayu dan modelnya. Jangan hanya mengulang keyword.</p>
          </div>
          <div>
            <label htmlFor="internal_link" className="label">Internal link</label>
            <input id="internal_link" name="internal_link" defaultValue={awal.internal_link} placeholder="/produk/kusen-pintu-jati" className="input" />
            <FieldError name="internal_link" />
            <p className="hint">Tautan ke halaman relevan dalam website ini (URL internal), bukan URL eksternal.</p>
          </div>
        </div>
      </section>

      <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
        <section className="card-pad">
          <h2 className="h-section">Pratinjau SERP</h2>
          <p className="mb-3 mt-1 inline-block rounded border border-stone-200 px-2 py-0.5 text-xs text-stone-500">Pratinjau / bukan ranking Google</p>
          <p className="truncate text-xs text-stone-600">{domain}{urlAkhir || "/…"}</p>
          <p className="text-lg leading-snug text-[#1a0dab]">{title || "Title halaman"}</p>
          <p className="text-sm text-stone-600">{desc || "Meta description halaman…"}</p>
          {pilihan && <p className="hint mt-3">Produk: {pilihan.nama_produk}</p>}
        </section>
        <section className="card-pad">
          <h2 className="h-section">Status konten</h2>
          <select name="status" defaultValue={awal.status} className="input mt-2" aria-label="Status konten">
            <option value="draf">Draf (belum diterapkan)</option>
            <option value="publikasi">Publikasi (diterapkan di website)</option>
          </select>
          <p className="hint">Menyimpan tidak menjamin indeks atau peringkat. Evaluasi dilakukan melalui Google Search Console setelah website berjalan.</p>
        </section>
        <div className="flex gap-2">
          <SubmitButton className="btn-dark flex-1">Simpan konten SEO</SubmitButton>
          <Link href="/admin/seo" className="btn-outline">Batal</Link>
        </div>
      </aside>
    </ActionForm>
  );
}
