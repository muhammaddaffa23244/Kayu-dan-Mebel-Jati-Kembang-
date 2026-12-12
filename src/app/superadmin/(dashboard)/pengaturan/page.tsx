import Link from "next/link";
﻿import { hapusLayanan, simpanLayanan, simpanPengaturan, ubahPasswordSaya } from "@/actions/superadmin";
import { ActionForm, SubmitButton } from "@/components/ui/ActionForm";
import { ConfirmButton } from "@/components/ui/ConfirmButton";
import { FlashMessage } from "@/components/ui/Ui";
import { query } from "@/lib/db";
import { getPengaturan, type LayananPengantaran } from "@/lib/data";
import { formatRupiah } from "@/lib/format";

type Props = { searchParams: Promise<{ pesan?: string; galat?: string; ubah?: string }> };

// Wireframe S05 (Gambar 3.48) — atribut class PengaturanWebsite + pengaturan tambahan.
export default async function PengaturanWebsitePage({ searchParams }: Props) {
  const sp = await searchParams;
  const p = await getPengaturan();
  const layanan = await query<LayananPengantaran>("SELECT * FROM layanan_pengantaran ORDER BY id_layanan");
  const diubah = sp.ubah ? layanan.find((l) => l.id_layanan === Number(sp.ubah)) ?? null : null;

  return (
    <div className="space-y-8">
      <h1 className="h-page">Pengaturan website</h1>
      <FlashMessage pesan={sp.pesan} galat={sp.galat} />

      <ActionForm action={simpanPengaturan} className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section className="card-pad space-y-4">
          <h2 className="h-section">Identitas &amp; kontak website</h2>
          <div>
            <label htmlFor="nama_website" className="label">Nama website *</label>
            <input id="nama_website" name="nama_website" defaultValue={p.nama_website} required className="input" />
          </div>
          <div>
            <label htmlFor="kontak" className="label">Kontak</label>
            <textarea id="kontak" name="kontak" rows={2} defaultValue={p.kontak ?? ""} placeholder="Telepon / email — kosongkan bila belum ada data aktual" className="input" />
          </div>
          <div>
            <label htmlFor="alamat" className="label">Alamat *</label>
            <textarea id="alamat" name="alamat" rows={2} defaultValue={p.alamat} required className="input" />
          </div>
          <div>
            <label htmlFor="informasi_footer" className="label">Informasi footer *</label>
            <textarea id="informasi_footer" name="informasi_footer" rows={2} defaultValue={p.informasi_footer} required className="input" />
          </div>

          <h2 className="h-section pt-2">Pembayaran transfer manual</h2>
          <div>
            <label htmlFor="info_transfer_manual" className="label">Rekening tujuan transfer manual</label>
            <textarea id="info_transfer_manual" name="info_transfer_manual" rows={3} defaultValue={p.info_transfer_manual ?? ""} placeholder="Nama bank, nomor rekening, atas nama" className="input" />
            <p className="hint">Kosongkan untuk menonaktifkan opsi transfer manual. Isi hanya dengan rekening resmi perusahaan.</p>
          </div>

          <h2 className="h-section pt-2">Integrasi evaluasi SEO</h2>
          <div>
            <label htmlFor="google_site_verification" className="label">Kode verifikasi Google Search Console</label>
            <input id="google_site_verification" name="google_site_verification" defaultValue={p.google_site_verification ?? ""} placeholder='nilai content dari &lt;meta name="google-site-verification"&gt;' className="input" />
            <p className="hint">Dipasang sebagai tag meta di setiap halaman untuk verifikasi kepemilikan properti (metode “Tag HTML”).</p>
          </div>
          <div>
            <label htmlFor="ga_measurement_id" className="label">Measurement ID Google Analytics 4</label>
            <input id="ga_measurement_id" name="ga_measurement_id" defaultValue={p.ga_measurement_id ?? ""} placeholder="G-XXXXXXXXXX" className="input" />
            <p className="hint">Mengaktifkan pelacakan pengguna, views, dan event konversi add_to_cart, begin_checkout, purchase.</p>
          </div>
        </section>

        <aside className="space-y-4">
          <section className="card-pad space-y-3">
            <h2 className="h-section">Logo</h2>
            {p.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo dari folder unggahan
              <img src={`/gambar/logo/${encodeURIComponent(p.logo)}`} alt={`Logo ${p.nama_website}`} width={160} height={160} className="h-32 w-auto rounded border border-stone-200 object-contain" />
            ) : (
              <div className="placeholder-img h-32 rounded">Logo belum diberikan</div>
            )}
            <input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="input" aria-label="Unggah / ganti logo" />
            <p className="hint">JPG, PNG, WEBP, maks. 2 MB.</p>
            {p.logo && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="hapus_logo" /> Hapus logo</label>
            )}
          </section>
          <section className="card-pad text-sm">
            <h2 className="h-section">Pratinjau footer</h2>
            <p className="mt-2 font-bold uppercase">{p.nama_website}</p>
            <p className="text-stone-600">{p.informasi_footer}</p>
            <p className="text-stone-600">{p.alamat}</p>
          </section>
          <SubmitButton className="btn-dark w-full">Simpan pengaturan</SubmitButton>
        </aside>
      </ActionForm>

      <section className="card-pad">
        <h2 className="h-section">Layanan pengantaran</h2>
        <p className="mt-1 text-sm text-stone-600">
          Ditampilkan sebagai pilihan saat checkout metode pengantaran. Jika tidak ada layanan aktif, pelanggan hanya dapat memilih pickup.
        </p>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Layanan</th><th>Biaya</th><th>Estimasi</th><th>Status</th><th>Aksi</th></tr></thead>
              <tbody>
                {layanan.length === 0 && <tr><td colSpan={5} className="text-stone-500">Belum ada layanan pengantaran.</td></tr>}
                {layanan.map((l) => (
                  <tr key={l.id_layanan}>
                    <td>{l.nama_layanan}</td>
                    <td>{formatRupiah(l.biaya)}</td>
                    <td>{l.estimasi ?? "-"}</td>
                    <td>{l.aktif ? "Aktif" : "Nonaktif"}</td>
                    <td>
                      <div className="flex gap-2">
                        <Link href={`/superadmin/pengaturan?ubah=${l.id_layanan}`} className="btn-outline btn-sm">Ubah</Link>
                        <form action={hapusLayanan}>
                          <input type="hidden" name="id_layanan" value={l.id_layanan} />
                          <ConfirmButton message={`Hapus layanan "${l.nama_layanan}"?`} labelYa="Ya, hapus">Hapus</ConfirmButton>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ActionForm key={diubah?.id_layanan ?? "baru"} action={simpanLayanan} className="space-y-3">
            {diubah && <input type="hidden" name="id_layanan" value={diubah.id_layanan} />}
            <div>
              <label htmlFor="nama_layanan" className="label">Nama layanan *</label>
              <input id="nama_layanan" name="nama_layanan" defaultValue={diubah?.nama_layanan} placeholder="mis. Pengantaran lokal Kota Madiun" className="input" />
            </div>
            <div>
              <label htmlFor="biaya" className="label">Biaya (Rp) *</label>
              <input id="biaya" name="biaya" inputMode="numeric" defaultValue={diubah ? String(Math.round(diubah.biaya)) : ""} className="input" />
            </div>
            <div>
              <label htmlFor="estimasi" className="label">Estimasi</label>
              <input id="estimasi" name="estimasi" defaultValue={diubah?.estimasi ?? ""} placeholder="mis. 2–3 hari setelah siap" className="input" />
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="aktif" defaultChecked={diubah ? Boolean(diubah.aktif) : true} /> Aktif</label>
            <SubmitButton className="btn-dark">{diubah ? "Simpan perubahan" : "Tambah layanan"}</SubmitButton>
          </ActionForm>
        </div>
      </section>

      <section className="card-pad max-w-xl">
        <h2 className="h-section">Ganti password akun saya</h2>
        <ActionForm action={ubahPasswordSaya} className="mt-3 space-y-3" resetOnSuccess>
          <div>
            <label htmlFor="password_lama" className="label">Password lama *</label>
            <input id="password_lama" name="password_lama" type="password" autoComplete="current-password" className="input" />
          </div>
          <div>
            <label htmlFor="password" className="label">Password baru *</label>
            <input id="password" name="password" type="password" autoComplete="new-password" className="input" />
          </div>
          <div>
            <label htmlFor="konfirmasi" className="label">Konfirmasi password baru *</label>
            <input id="konfirmasi" name="konfirmasi" type="password" autoComplete="new-password" className="input" />
          </div>
          <SubmitButton className="btn-outline">Ganti password</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
