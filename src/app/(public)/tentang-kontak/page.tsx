import Link from "next/link";
import type { Metadata } from "next";
import { kirimPertanyaan } from "@/actions/pesanan-khusus";
import { SeoInternalLink } from "@/components/SeoInternalLink";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { Breadcrumb } from "@/components/ui/Ui";
import { getSession } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getKategoriList, getPerusahaan } from "@/lib/data";
import { truncate } from "@/lib/format";
import { buildMetadata, getSeoByUrl } from "@/lib/seo";

// Wireframe P12 (Gambar 3.25) — profil perusahaan, alamat & kontak, pertanyaan pesanan khusus.

export async function generateMetadata(): Promise<Metadata> {
  const [seo, perusahaan] = await Promise.all([getSeoByUrl("/tentang-kontak"), getPerusahaan()]);
  return buildMetadata({
    path: "/tentang-kontak",
    title: seo?.title ?? `Tentang ${perusahaan?.nama_perusahaan ?? "Jati Kembang"} | Kayu & Mebel Jati Kota Madiun`,
    description: seo?.meta_description ?? truncate(perusahaan?.profil ?? "", 160),
    keyword: seo?.keyword,
  });
}

export default async function TentangKontakPage({ searchParams }: { searchParams: Promise<{ kebutuhan?: string }> }) {
  const { kebutuhan } = await searchParams;
  const [seo, perusahaan, kategori, sesi] = await Promise.all([
    getSeoByUrl("/tentang-kontak"),
    getPerusahaan(),
    getKategoriList(),
    getSession("user"),
  ]);
  // Pelanggan yang login: data diri terisi otomatis dan pesanan khusus tersimpan di akunnya.
  const pelanggan = sesi
    ? await queryOne<{ nama: string; email: string; no_hp: string }>(`SELECT nama, email, no_hp FROM "user" WHERE id_user = ?`, [sesi.id])
    : null;
  const nama = perusahaan?.nama_perusahaan ?? "Jati Kembang";
  const mapsUrl = perusahaan?.alamat
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(perusahaan.alamat)}`
    : null;
  const kontak = [
    ["Telepon", perusahaan?.no_telepon],
    ["Email", perusahaan?.email],
    ["Website", perusahaan?.website],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <div className="container-page py-8">
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Tentang & kontak" }]} />
      <h1 className="h-page">{seo?.heading ?? "Tentang & kontak perusahaan"}</h1>

      <section className="mt-6 max-w-3xl" aria-labelledby="judul-profil">
        <h2 id="judul-profil" className="h-section">Profil {nama}</h2>
        <p className="mt-2 whitespace-pre-line leading-relaxed text-stone-700">{perusahaan?.profil}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href="/katalog" className="btn-dark btn-sm">Lihat katalog produk</Link>
          {kategori.map((k) => (
            <Link key={k.id_kategori} href={`/kategori/${k.slug}`} className="btn-outline btn-sm">{k.nama_kategori}</Link>
          ))}
        </div>
        <SeoInternalLink href={seo?.internal_link} />
      </section>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <section className="card-pad" aria-labelledby="judul-alamat">
          <h2 id="judul-alamat" className="h-section">Alamat &amp; kontak</h2>
          <p className="mt-3 font-semibold">{nama}</p>
          <address className="mt-1 not-italic text-sm text-stone-700">{perusahaan?.alamat}</address>
          {kontak.length > 0 ? (
            <dl className="mt-3 space-y-1 text-sm">
              {kontak.map(([label, v]) => (
                <div key={label} className="flex gap-2">
                  <dt className="w-20 shrink-0 text-stone-500">{label}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-stone-500">Kontak telepon dan email belum dicantumkan perusahaan.</p>
          )}
          {mapsUrl && (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm mt-4">
              Buka lokasi di Google Maps ↗
            </a>
          )}
          <p className="hint mt-4">Pickup pesanan dilakukan di alamat ini setelah status pesanan “Siap diambil”.</p>
        </section>

        <section id="tanya" className="card-pad scroll-mt-32" aria-labelledby="judul-tanya">
          <h2 id="judul-tanya" className="h-section">Tanyakan produk / pesanan khusus</h2>
          <p className="mt-1 text-sm text-stone-600">
            Untuk pesanan dengan ukuran atau model khusus (job order), jelaskan kebutuhan Anda. Admin membalas dan mengirim
            penawaran harga di halaman status pesanan khusus Anda; DP dan jadwal pengerjaan dikonfirmasi langsung oleh perusahaan.
          </p>
          <ActionForm action={kirimPertanyaan} className="mt-4 space-y-3" resetOnSuccess>
            <div>
              <label htmlFor="t-nama" className="label">Nama *</label>
              <input id="t-nama" name="nama" required maxLength={100} defaultValue={pelanggan?.nama ?? ""} autoComplete="name" className="input" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="t-email" className="label">Email</label>
                <input id="t-email" name="email" type="email" defaultValue={pelanggan?.email ?? ""} autoComplete="email" className="input" />
              </div>
              <div>
                <label htmlFor="t-hp" className="label">Nomor HP *</label>
                <input id="t-hp" name="no_hp" type="tel" required defaultValue={pelanggan?.no_hp ?? ""} autoComplete="tel" className="input" />
              </div>
            </div>
            <div>
              <label htmlFor="t-kebutuhan" className="label">Produk / kebutuhan *</label>
              <input
                id="t-kebutuhan"
                name="kebutuhan"
                list="daftar-kebutuhan"
                defaultValue={kebutuhan?.slice(0, 150) ?? ""}
                placeholder="Kusen / pintu / jendela / lemari / lainnya"
                required
                className="input"
              />
              <datalist id="daftar-kebutuhan">
                {kategori.map((k) => (
                  <option key={k.id_kategori} value={k.nama_kategori} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="t-detail" className="label">Ukuran &amp; spesifikasi kebutuhan *</label>
              <textarea id="t-detail" name="detail" rows={4} required placeholder="Jelaskan ukuran, jumlah, dan kebutuhan pesanan…" className="input" />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1">
              <SubmitButton pendingText="Mengirim…">Kirim pertanyaan</SubmitButton>
              <p className="text-xs text-stone-500">
                Balasan dan penawaran harga dari admin tampil di halaman status pesanan khusus Anda.{" "}
                <Link href="/pesanan-khusus" className="link">{pelanggan ? "Pesanan khusus saya" : "Lacak pesanan khusus"}</Link>
              </p>
            </div>
          </ActionForm>
        </section>
      </div>
    </div>
  );
}
