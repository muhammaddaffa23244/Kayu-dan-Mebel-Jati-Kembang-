import Link from "next/link";
import type { Metadata } from "next";
import { hapusLayanan, simpanLayanan, simpanPengaturan } from "@/actions/superadmin";
import { PilihGambar } from "@/app/admin/(dashboard)/produk/PilihGambar";
import { ActionForm, FieldError, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { Icon } from "@/components/ui/Icon";
import { query } from "@/lib/db";
import { getPengaturan, type LayananPengantaran } from "@/lib/data";
import { formatRupiah } from "@/lib/format";
import { kelengkapanWebsite } from "@/lib/statistik";
import { PESAN_TUTUP_BAWAAN, statusDariPengaturan } from "@/lib/toko";

export const metadata: Metadata = { title: "Pengaturan website" };

type Props = { searchParams: Promise<{ ubah?: string }> };

// Wireframe S05 (Gambar 3.48) — atribut class PengaturanWebsite + pengaturan tambahan.
export default async function PengaturanWebsitePage({ searchParams }: Props) {
  const sp = await searchParams;
  const [p, layanan, kelengkapan] = await Promise.all([
    getPengaturan(),
    query<LayananPengantaran>("SELECT * FROM layanan_pengantaran ORDER BY id_layanan"),
    kelengkapanWebsite(),
  ]);
  const diubah = sp.ubah ? layanan.find((l) => l.id_layanan === Number(sp.ubah)) ?? null : null;
  const siap = kelengkapan.filter((k) => k.siap).length;
  const tokoTutup = statusDariPengaturan(p).tutup;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="h-page">Pengaturan website</h1>
        <p className="mt-1 text-sm text-stone-500">Identitas, kontak, pembayaran, pengantaran, dan integrasi Google yang dipakai seluruh website.</p>
      </div>

      <ActionForm action={simpanPengaturan} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <section className="card-pad grid gap-x-5 gap-y-4 xl:grid-cols-2">
            <h2 className="h-section xl:col-span-2">Identitas &amp; kontak</h2>
            <div className="xl:col-span-2">
              <label htmlFor="nama_website" className="label">Nama website *</label>
              <input id="nama_website" name="nama_website" defaultValue={p.nama_website} required className="input" />
              <FieldError name="nama_website" />
            </div>
            <div className="xl:col-span-2">
              <label htmlFor="kontak" className="label">Kontak</label>
              <textarea id="kontak" name="kontak" rows={2} defaultValue={p.kontak ?? ""} placeholder="Telepon / WhatsApp / email resmi perusahaan" className="input" />
              <p className="hint">Kosongkan bila belum ada data aktual; footer tidak menampilkan kontak palsu.</p>
            </div>
            <div>
              <label htmlFor="alamat" className="label">Alamat *</label>
              <textarea id="alamat" name="alamat" rows={2} defaultValue={p.alamat} required className="input" />
              <FieldError name="alamat" />
            </div>
            <div>
              <label htmlFor="informasi_footer" className="label">Informasi footer *</label>
              <textarea id="informasi_footer" name="informasi_footer" rows={2} defaultValue={p.informasi_footer} required className="input" />
              <FieldError name="informasi_footer" />
            </div>
          </section>

          <section className="card-pad space-y-4">
            <h2 className="h-section">Pembayaran transfer manual</h2>
            <div>
              <label htmlFor="info_transfer_manual" className="label">Rekening tujuan transfer manual</label>
              <textarea id="info_transfer_manual" name="info_transfer_manual" rows={3} defaultValue={p.info_transfer_manual ?? ""} placeholder="Nama bank, nomor rekening, atas nama" className="input" />
              <p className="hint">Tampil di halaman pembayaran pelanggan. Kosongkan untuk menonaktifkan transfer manual; isi hanya dengan rekening resmi perusahaan.</p>
              <p role="note" className="mt-2 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                <Icon name="perisai" className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden />
                Periksa nomor rekening dua kali sebelum menyimpan. Pelanggan mentransfer uang ke rekening yang tertulis di sini.
              </p>
            </div>
          </section>

          <section id="integrasi-google" className="card-pad grid items-start gap-x-5 gap-y-4 xl:grid-cols-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 xl:col-span-2">
              <h2 className="h-section">Integrasi Google (evaluasi SEO)</h2>
              <Link href="/superadmin/monitoring-seo" className="link text-sm">Cek status koneksi</Link>
            </div>
            <div>
              <label htmlFor="google_site_verification" className="label">Kode verifikasi Google Search Console</label>
              <input id="google_site_verification" name="google_site_verification" defaultValue={p.google_site_verification ?? ""} placeholder='nilai content dari &lt;meta name="google-site-verification"&gt;' className="input" />
              <FieldError name="google_site_verification" />
              <p className="hint">Dipasang sebagai tag meta di setiap halaman (metode verifikasi “Tag HTML”). Boleh menempelkan tag lengkapnya.</p>
            </div>
            <div>
              <label htmlFor="ga_measurement_id" className="label">Measurement ID Google Analytics 4</label>
              <input id="ga_measurement_id" name="ga_measurement_id" defaultValue={p.ga_measurement_id ?? ""} placeholder="G-XXXXXXXXXX" className="input" />
              <FieldError name="ga_measurement_id" />
              <p className="hint">Mencatat kunjungan dan event view_item, add_to_cart, begin_checkout, purchase.</p>
            </div>
          </section>

          {/* [TAMBAHAN] Mode maintenance (Subbab 3.7.4.7): toko tutup sementara tanpa mematikan website. */}
          <section
            id="maintenance"
            className={`card-pad space-y-4 ${tokoTutup ? "ring-2 ring-amber-400" : ""}`}
            aria-labelledby="judul-maintenance"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="judul-maintenance" className="h-section">Mode maintenance (toko tutup)</h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${tokoTutup ? "bg-amber-100 text-amber-900" : "bg-green-100 text-green-800"}`}
              >
                {tokoTutup ? "Toko sedang tutup" : "Toko buka"}
              </span>
            </div>
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" name="maintenance_aktif" defaultChecked={tokoTutup} className="mt-0.5 size-5 shrink-0 accent-kayu-800" />
              <span>
                <span className="font-semibold text-kayu-950">Aktifkan mode maintenance</span>
                <span className="mt-0.5 block text-stone-500">
                  Pengunjung tetap bisa membuka semua halaman dan melihat produk, tetapi tidak bisa menambah ke keranjang, checkout,
                  membuat pesanan, membayar, atau menyetujui penawaran pesanan khusus. Admin dan Superadmin tetap bisa membuka panel seperti biasa.
                </span>
              </span>
            </label>
            <div>
              <label htmlFor="maintenance_pesan" className="label">Pesan untuk pengunjung</label>
              <textarea
                id="maintenance_pesan"
                name="maintenance_pesan"
                rows={2}
                maxLength={300}
                defaultValue={p.maintenance_pesan ?? ""}
                placeholder={PESAN_TUTUP_BAWAAN}
                className="input"
              />
              <p className="hint">Tampil di bagian atas setiap halaman pelanggan. Contoh: “Toko tutup sampai 5 Januari, pesanan dibuka kembali tanggal 6.”</p>
            </div>
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className="card-pad space-y-3">
            <h2 className="h-section">Logo</h2>
            <PilihGambar
              name="logo"
              label={p.logo ? "Ganti logo" : "Unggah logo"}
              adaGambar={Boolean(p.logo)}
              kelasPratinjau="h-32 w-full bg-white object-contain"
              awal={
                p.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element -- logo dari folder unggahan
                  <img src={`/gambar/logo/${encodeURIComponent(p.logo)}`} alt={`Logo ${p.nama_website}`} width={160} height={128} className="h-32 w-full rounded-xl border border-stone-200 bg-white object-contain" />
                ) : (
                  <div className="placeholder-img h-32 rounded-xl">Logo belum diunggah</div>
                )
              }
            />
            {p.logo && (
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"><input type="checkbox" name="hapus_logo" className="size-5 accent-kayu-800" /> Hapus logo</label>
            )}
          </section>
          <section className="card-pad text-sm">
            <h2 className="h-section">Pratinjau footer</h2>
            <p className="mt-2 font-semibold text-kayu-950">{p.nama_website}</p>
            <p className="text-stone-600">{p.informasi_footer}</p>
            <p className="text-stone-600">{p.alamat}</p>
            {p.kontak && <p className="text-stone-600">{p.kontak}</p>}
          </section>
          <SubmitButton className="btn-dark w-full">Simpan pengaturan</SubmitButton>
          <p className="flex items-center gap-2 text-xs text-stone-500">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-kayu-100" aria-hidden>
              <span className="block h-full rounded-full bg-green-600 transition-[width] duration-500" style={{ width: `${(siap / kelengkapan.length) * 100}%` }} />
            </span>
            {siap} dari {kelengkapan.length} siap
          </p>
        </aside>
      </ActionForm>

      <section className="card-pad" id="layanan">
        <h2 className="h-section">Layanan pengantaran</h2>
        <p className="mt-1 text-sm text-stone-600">
          Pilihan pengantaran saat checkout. Bila tidak ada layanan aktif, pelanggan hanya dapat memilih pickup di lokasi.
        </p>
        {/* Daftar layanan di atas, formulir tambah/ubah mendatar di bawahnya: tidak menyisakan kolom kosong berapa pun jumlah layanannya. */}
        <div className="mt-4 space-y-4">
          {layanan.length === 0 ? (
            <p className="rounded-xl bg-kayu-50 p-4 text-sm text-stone-600">Belum ada layanan pengantaran. Tambahkan lewat formulir di bawah.</p>
          ) : (
            <ul className="space-y-2">
              {layanan.map((l) => (
                <li
                  key={l.id_layanan}
                  className={`flex flex-wrap items-center gap-3 rounded-xl border border-kayu-100 p-3 transition hover:border-kayu-300 ${diubah?.id_layanan === l.id_layanan ? "ring-2 ring-madu-400" : ""}`}
                >
                  <Icon name="truk" className="h-5 w-5 shrink-0 text-kayu-700" />
                  <div className="min-w-40 flex-1">
                    <p className="font-semibold text-kayu-950">{l.nama_layanan}</p>
                    <p className="text-xs text-stone-500">{formatRupiah(l.biaya)} • {l.estimasi ?? "estimasi belum diisi"}</p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${l.aktif ? "bg-green-50 text-green-800 ring-1 ring-green-600/20" : "bg-stone-100 text-stone-600"}`}>
                    {l.aktif ? "Aktif" : "Nonaktif"}
                  </span>
                  <div className="flex gap-2">
                    <Link href={`/superadmin/pengaturan?ubah=${l.id_layanan}#layanan`} className="btn-outline btn-sm">Ubah</Link>
                    <form action={hapusLayanan}>
                      <input type="hidden" name="id_layanan" value={l.id_layanan} />
                      <ConfirmButton message={`Hapus layanan "${l.nama_layanan}"? Layanan tidak lagi muncul saat checkout; pesanan lama tetap tersimpan.`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <ActionForm key={diubah?.id_layanan ?? "baru"} action={simpanLayanan} className="rounded-2xl bg-kayu-50/60 p-4 ring-1 ring-kayu-100 sm:p-5">
            <h3 className="font-semibold text-kayu-950">{diubah ? `Ubah ${diubah.nama_layanan}` : "Tambah layanan"}</h3>
            {diubah && <input type="hidden" name="id_layanan" value={diubah.id_layanan} />}
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
            <div>
              <label htmlFor="nama_layanan" className="label">Nama layanan *</label>
              <input id="nama_layanan" name="nama_layanan" defaultValue={diubah?.nama_layanan} placeholder="mis. Pengantaran lokal Kota Madiun" className="input" />
              <FieldError name="nama_layanan" />
            </div>
            <div>
              <label htmlFor="biaya" className="label">Biaya (Rp) *</label>
              <input id="biaya" name="biaya" inputMode="numeric" defaultValue={diubah ? String(Math.round(diubah.biaya)) : ""} placeholder="mis. 150000" className="input" />
              <FieldError name="biaya" />
            </div>
            <div>
              <label htmlFor="estimasi" className="label">Estimasi</label>
              <input id="estimasi" name="estimasi" defaultValue={diubah?.estimasi ?? ""} placeholder="mis. 2–3 hari setelah siap" className="input" />
            </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" name="aktif" defaultChecked={diubah ? Boolean(diubah.aktif) : true} className="size-5 accent-kayu-800" /> Aktif (tampil saat checkout)
            </label>
            <div className="flex gap-2">
              <SubmitButton className="btn-dark">{diubah ? "Simpan perubahan" : "Tambah layanan"}</SubmitButton>
              {diubah && <Link href="/superadmin/pengaturan#layanan" className="btn-outline">Batal</Link>}
            </div>
            </div>
          </ActionForm>
        </div>
      </section>

      <section className="card-pad flex flex-wrap items-center justify-between gap-4" id="cadangan" aria-labelledby="judul-cadangan">
        <div className="max-w-xl">
          <h2 id="judul-cadangan" className="h-section">Cadangan data</h2>
          <p className="mt-1 text-sm text-stone-600">
            Unduh isi seluruh tabel database (produk, kategori, pesanan, akun, konten SEO, pengaturan) dalam satu file JSON.
            File berisi email pelanggan dan hash password, jadi simpan di tempat yang aman.
          </p>
        </div>
        <a href="/superadmin/pengaturan/cadangan" download className="btn-outline btn-sm">
          <Icon name="paket" className="h-4 w-4" /> Unduh cadangan data
        </a>
      </section>

      <p className="flex flex-wrap items-center gap-2 rounded-2xl bg-white p-4 text-sm text-stone-600 ring-1 ring-kayu-100">
        <Icon name="kunci" className="h-4 w-4 text-kayu-700" />
        <span>Nama dan password akun Superadmin diubah di <Link href="/superadmin/akun" className="link">Akun saya</Link>.</span>
      </p>
    </div>
  );
}
