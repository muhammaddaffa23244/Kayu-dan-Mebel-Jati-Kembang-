import Link from "next/link";
import { notFound } from "next/navigation";
import { tandaiDanaDikembalikan, ubahStatusPesanan, verifikasiPembayaran } from "@/actions/admin";
import { ProductImage } from "@/components/ProductCard";
import { TahapanPesanan } from "@/components/TahapanPesanan";
import { ConfirmButton, TombolKonfirmasi } from "@/components/ui/ConfirmButton";
import { KontakCepat } from "@/components/ui/KontakCepat";
import { Icon } from "@/components/ui/Icon";
import { PilihTanggal } from "@/components/ui/PilihTanggal";
import { Badge, FlashMessage, Notice, Stars } from "@/components/ui/Ui";
import { getPerusahaan } from "@/lib/data";
import { queryOne } from "@/lib/db";
import { formatRupiah, formatTanggal, toDateInput, teksUlasan } from "@/lib/format";
import {
  keteranganStatusPelanggan,
  langkahBerikutnya,
  LABEL_METODE_PEMBAYARAN,
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PENGIRIMAN,
  LABEL_STATUS_PESANAN,
} from "@/lib/pesanan";
import { getPembayaranBermasalah, getPesananById, getUlasanPesanan } from "@/lib/pesanan-data";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Detail pesanan" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ pesan?: string; galat?: string }> };

// Wireframe A07 (Gambar 3.40) & Activity Diagram 4.
export default async function DetailPesananAdminPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const p = await getPesananById(Number(id) || 0);
  if (!p) notFound();
  const subtotal = p.items.reduce((s, i) => s + i.subtotal, 0);
  const hariIni = toDateInput(new Date());
  const [ulasan, riwayatPelanggan, perusahaan, danaBermasalah] = await Promise.all([
    getUlasanPesanan(p.id_pesanan),
    queryOne<{ total: number; selesai: number }>(
      `SELECT COUNT(*) AS total, COUNT(*) FILTER (WHERE status_pesanan = 'selesai') AS selesai FROM pesanan WHERE id_user = ?`,
      [p.id_user],
    ),
    getPerusahaan(),
    getPembayaranBermasalah(p.id_pesanan),
  ]);
  const langkah = langkahBerikutnya(p);
  const antar = p.metode_pengiriman === "pengantaran";
  // Riwayat waktu hanya dari tanggal yang benar-benar tercatat di database.
  const riwayat = [
    { label: "Pesanan dibuat pelanggan", waktu: p.tanggal_pesanan, jam: true },
    p.tanggal_bayar && p.status_pembayaran === "lunas" ? { label: "Pembayaran lunas", waktu: p.tanggal_bayar, jam: true } : null,
    p.tanggal_kirim ? { label: `Dikirim${p.no_resi ? ` (resi ${p.no_resi})` : ""}`, waktu: p.tanggal_kirim, jam: false } : null,
    p.tanggal_diambil ? { label: "Barang diambil pelanggan", waktu: p.tanggal_diambil, jam: false } : null,
    ...ulasan.map((u) => ({ label: `Ulasan ${u.rating}★ untuk ${u.nama_produk}`, waktu: u.tanggal_ulasan, jam: true })),
  ].filter((r): r is { label: string; waktu: Date; jam: boolean } => Boolean(r));

  // Perubahan status langsung terlihat pelanggan dan tidak bisa dikembalikan dari panel, jadi selalu dikonfirmasi dulu.
  const aksiForm = (aksi: string, label: string, judul: string, pesan: string, children?: React.ReactNode) => (
    <form action={ubahStatusPesanan} className="space-y-3">
      <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
      <input type="hidden" name="aksi" value={aksi} />
      {children}
      <TombolKonfirmasi className="btn-dark" nada="sukses" judul={judul} pesan={pesan} labelYa="Ya, lanjutkan" labelTidak="Periksa lagi">
        {label}
      </TombolKonfirmasi>
    </form>
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/pesanan" className="inline-flex items-center gap-1 text-sm text-stone-500 hover:underline"><Icon name="panah" className="h-4 w-4 rotate-180" aria-hidden /> Daftar pesanan</Link>
        <h1 className="h-page mt-1">Detail pesanan &amp; pemenuhan</h1>
      </div>
      <FlashMessage pesan={sp.pesan} galat={sp.galat} />

      {danaBermasalah.map((d) => (
        <section key={d.id} className={`card-pad border-l-4 ${d.ditangani_pada ? "border-l-stone-300" : "border-l-red-500"}`}>
          <h2 className="h-section">{d.ditangani_pada ? "Dana sudah dikembalikan" : "Dana perlu dikembalikan ke pelanggan"}</h2>
          <p className="mt-1 text-sm text-stone-700">
            Payment gateway menerima <strong>{formatRupiah(d.jumlah)}</strong> lewat tagihan <code>{d.referensi_trx}</code> pada{" "}
            {formatTanggal(d.diterima_pada, true)}, padahal {d.alasan === "ganda" ? "pesanan sudah lunas lewat tagihan lain (dibayar dua kali)" : "pesanan sudah dibatalkan"}.
            {d.ditangani_pada
              ? ` Ditandai selesai pada ${formatTanggal(d.ditangani_pada, true)}.`
              : " Kembalikan dana lewat menu refund di dashboard DOKU (atau transfer ke pelanggan), lalu tandai selesai."}
          </p>
          {!d.ditangani_pada && (
            <form action={tandaiDanaDikembalikan} className="mt-3">
              <input type="hidden" name="id" value={d.id} />
              <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
              <ConfirmButton className="btn-outline btn-sm" nada="sukses" labelYa="Ya, sudah dikembalikan" message={`Dana ${formatRupiah(d.jumlah)} sudah dikembalikan ke pelanggan?`}>
                Tandai dana sudah dikembalikan
              </ConfirmButton>
            </form>
          )}
        </section>
      ))}

      <section
        aria-labelledby="judul-langkah"
        className={`card-pad border-l-4 ${langkah.giliran === "admin" ? "border-l-madu-500" : langkah.giliran === "pelanggan" ? "border-l-sky-500" : "border-l-stone-300"}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="judul-langkah" className="h-section">Langkah berikutnya</h2>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              langkah.giliran === "admin" ? "bg-madu-100 text-kayu-900" : langkah.giliran === "pelanggan" ? "bg-sky-50 text-sky-800" : "bg-stone-100 text-stone-600"
            }`}
          >
            {langkah.giliran === "admin" ? "Giliran admin" : langkah.giliran === "pelanggan" ? "Menunggu pelanggan" : "Tidak ada tindakan"}
          </span>
        </div>
        <p className="mt-2 font-semibold text-kayu-950">{langkah.teks}</p>
        <p className="mt-2 rounded-xl bg-kayu-50 px-3 py-2 text-sm text-stone-700">
          <span className="font-semibold text-kayu-900">Yang dilihat pelanggan di halaman Pesanan saya:</span> “{keteranganStatusPelanggan(p)}”
        </p>
        <TahapanPesanan metode={p.metode_pengiriman} status={p.status_pesanan} className="mt-5 max-w-2xl" />
      </section>

      <section className="card-pad">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-bold">{p.kode_pesanan} / {formatTanggal(p.tanggal_pesanan, true)}</h2>
          <div className="flex gap-2">
            <Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge>
            <span className="text-sm text-stone-600">{LABEL_PENGIRIMAN[p.metode_pengiriman]}</span>
          </div>
        </div>
        <div className="mt-3 grid gap-4 text-sm md:grid-cols-2">
          <div>
            <p className="font-semibold">{p.nama_user}</p>
            <p className="text-stone-600">{p.email_user} • {p.no_hp_user}</p>
            <p className="mt-1 text-xs text-stone-500">
              {riwayatPelanggan?.total ?? 1} pesanan dari pelanggan ini ({riwayatPelanggan?.selesai ?? 0} selesai) •{" "}
              <Link href={`/admin/pesanan?q=${encodeURIComponent(p.email_user)}`} className="link">Lihat semua pesanannya</Link>
            </p>
            <div className="mt-2">
              <KontakCepat
                noHp={p.no_hp_user}
                email={p.email_user}
                labelWa="WhatsApp pelanggan"
                subjek={`Pesanan ${p.kode_pesanan} - Jati Kembang`}
                pesan={`Halo ${p.nama_user}, kami dari Jati Kembang ingin mengabarkan pesanan ${p.kode_pesanan}.`}
              />
            </div>
          </div>
          <div className="md:text-right">
            <p>Subtotal {formatRupiah(subtotal)}, biaya pengantaran {formatRupiah(p.biaya_pengiriman)}</p>
            <p className="font-bold">Total {formatRupiah(p.total_harga)}</p>
            {p.status_pembayaran === "lunas" && (
              <Link href={`/invoice/${p.kode_pesanan}`} target="_blank" className="btn-outline btn-sm mt-2">
                <Icon name="struk" className="h-4 w-4" /> Invoice pelanggan
              </Link>
            )}
          </div>
        </div>
        <div className="table-wrap mt-4">
          <table className="table">
            <thead><tr><th>Produk</th><th className="text-right">Harga satuan</th><th className="text-right">Jumlah</th><th className="text-right">Subtotal</th></tr></thead>
            <tbody>
              {p.items.map((i) => (
                <tr key={i.id_produk}>
                  <td><div className="flex items-center gap-3"><ProductImage produk={i} className="w-14 rounded" width={80} height={60} />{i.nama_produk}<span className="text-xs text-stone-500">{i.ukuran}</span></div></td>
                  <td className="text-right">{formatRupiah(i.harga)}</td>
                  <td className="text-right">{i.jumlah}</td>
                  <td className="text-right">{formatRupiah(i.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card-pad">
        <h2 className="h-section">Verifikasi pembayaran</h2>
        <div className="table-wrap mt-3">
          <table className="table">
            <thead><tr><th>Metode</th><th>Jumlah</th><th>Tanggal bayar</th><th>Referensi</th><th>Status pembayaran</th></tr></thead>
            <tbody>
              <tr>
                <td>{p.metode_pembayaran ? LABEL_METODE_PEMBAYARAN[p.metode_pembayaran] : "Belum dipilih"}</td>
                <td>{formatRupiah(p.jumlah_pembayaran)}</td>
                <td>{formatTanggal(p.tanggal_bayar, true)}</td>
                <td className="break-all text-xs">{p.referensi_trx ?? "-"}</td>
                <td><Badge status={p.status_pembayaran}>{LABEL_STATUS_PEMBAYARAN[p.status_pembayaran]}</Badge></td>
              </tr>
            </tbody>
          </table>
        </div>
        {p.metode_pembayaran !== "transfer_manual" && p.status_pembayaran === "lunas" && (
          <p className="hint mt-2">Status lunas tercatat dari konfirmasi penyedia pembayaran; tidak memerlukan verifikasi manual.</p>
        )}
        {p.bukti_transfer && (
          <p className="mt-3 text-sm">
            Bukti transfer: <a href={`/admin/bukti/${encodeURIComponent(p.bukti_transfer)}`} target="_blank" className="link">Lihat bukti<span className="sr-only"> (tab baru)</span></a>
          </p>
        )}
        {p.status_pembayaran === "menunggu_verifikasi" && (
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={verifikasiPembayaran}>
              <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
              <input type="hidden" name="keputusan" value="terima" />
              <ConfirmButton className="btn-dark" nada="sukses" labelYa="Ya, tandai lunas" message="Nyatakan pembayaran ini lunas? Pastikan dana sudah masuk ke rekening sesuai total tagihan. Pelanggan langsung melihat status Lunas.">Terima, tandai lunas</ConfirmButton>
            </form>
            <form action={verifikasiPembayaran}>
              <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
              <input type="hidden" name="keputusan" value="tolak" />
              <ConfirmButton className="btn-outline" labelYa="Ya, tolak bukti" message="Tolak bukti transfer ini? Pelanggan akan melihat pembayaran gagal dan diminta mengirim ulang bukti atau memilih metode lain.">Tolak bukti</ConfirmButton>
            </form>
          </div>
        )}
      </section>

      <section className="card-pad">
        <h2 className="h-section">{p.metode_pengiriman === "pengantaran" ? "Pengantaran" : "Pickup"} / {p.kode_pesanan}</h2>
        {/* Data pengantaran/pickup: label kecil di atas nilai, disusun dalam kolom agar mudah dipindai. */}
        <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 xl:grid-cols-4">
          {p.metode_pengiriman === "pengantaran" ? (
            <>
              <Data label="Layanan">{p.layanan_pengiriman}</Data>
              <Data label="Biaya pengantaran"><span className="tabular-nums">{formatRupiah(p.biaya_pengiriman)}</span></Data>
              <Data label="Penerima">{p.nama_penerima}</Data>
              <Data label="No. HP penerima"><span className="tabular-nums">{p.no_hp_penerima}</span></Data>
              <Data label="Dikirim dari" lebar>Kantor Jati Kembang{perusahaan?.alamat ? `, ${perusahaan.alamat}` : ""}</Data>
              <Data label="Alamat tujuan" lebar>{p.alamat_pengiriman}, {p.kode_pos}</Data>
              <Data label="Estimasi">{p.estimasi_pengiriman || "-"}</Data>
              <Data label="Tanggal kirim">{formatTanggal(p.tanggal_kirim)}</Data>
              <Data label="No. resi">{p.no_resi ?? "-"}</Data>
            </>
          ) : (
            <>
              <Data label="Pengambil">{p.nama_penerima}</Data>
              <Data label="No. HP pengambil"><span className="tabular-nums">{p.no_hp_penerima}</span></Data>
              <Data label="Biaya"><span className="tabular-nums">{formatRupiah(0)}</span></Data>
              <Data label="Tanggal pengambilan">{formatTanggal(p.tanggal_diambil)}</Data>
            </>
          )}
          <Data label={`Status ${p.metode_pengiriman === "pickup" ? "pickup" : "pengiriman"}`}>
            <Badge status={p.status_pengiriman}>{LABEL_STATUS_PENGIRIMAN[p.status_pengiriman]}</Badge>
          </Data>
        </dl>

        <div className="mt-5 border-t border-stone-200 pt-4">
          {p.status_pesanan === "menunggu_pembayaran" && (
            <div className="space-y-3">
              <Notice tone="peringatan">Menunggu pembayaran. Proses pesanan (menyiapkan, mengirim, menandai siap diambil) tidak tersedia sampai pembayaran terkonfirmasi.</Notice>
              <form action={ubahStatusPesanan}>
                <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
                <input type="hidden" name="aksi" value="batalkan" />
                <ConfirmButton className="btn-outline btn-sm" labelYa="Ya, batalkan pesanan" message="Batalkan pesanan yang belum dibayar ini? Pelanggan akan melihat pesanan berstatus Dibatalkan dan tidak dapat membayarnya lagi.">Batalkan pesanan</ConfirmButton>
              </form>
            </div>
          )}
          {p.status_pesanan === "dibayar" && aksiForm("siapkan", "Proses: siapkan pesanan", `Mulai siapkan pesanan ${p.kode_pesanan}?`, "Status berubah menjadi Disiapkan dan langsung terlihat oleh pelanggan. Status tidak bisa dikembalikan dari panel.")}
          {p.status_pesanan === "disiapkan" && p.metode_pengiriman === "pengantaran" && (
            aksiForm(
              "kirim",
              "Simpan: pesanan dikirim",
              `Tandai pesanan ${p.kode_pesanan} sudah dikirim?`,
              "Pastikan barang sudah berangkat dan tanggal kirim serta nomor resi (bila ada) sudah benar. Pelanggan akan diminta mengonfirmasi penerimaan.",
              <>
              <div className="grid max-w-lg gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tanggal_kirim" className="label">Tanggal kirim *</label>
                  <PilihTanggal id="tanggal_kirim" name="tanggal_kirim" defaultValue={hariIni} required />
                </div>
                <div>
                  <label htmlFor="no_resi" className="label">No. resi (bila memakai ekspedisi)</label>
                  <input id="no_resi" name="no_resi" maxLength={100} className="input" />
                </div>
              </div>
            </>,
            )
          )}
          {p.status_pesanan === "dikirim" && (
            aksiForm(
              "diterima",
              "Tandai pesanan telah diterima",
              `Tandai pesanan ${p.kode_pesanan} sudah diterima?`,
              "Pesanan menjadi Selesai dan pelanggan dapat memberi ulasan. Gunakan hanya bila barang benar-benar sudah sampai.",
              <p className="text-sm text-stone-600">
                Pelanggan dapat mengonfirmasi sendiri dari halaman Pesanan saya. Gunakan tombol ini bila barang sudah diterima
                tetapi pelanggan belum mengonfirmasi.
              </p>,
            )
          )}
          {p.status_pesanan === "disiapkan" && p.metode_pengiriman === "pickup" && aksiForm("siap_diambil", "Ubah status: siap diambil", `Tandai pesanan ${p.kode_pesanan} siap diambil?`, "Pelanggan akan melihat bahwa barang bisa diambil di lokasi. Pastikan barangnya sudah benar-benar siap.")}
          {p.status_pesanan === "siap_diambil" && (
            aksiForm(
              "diambil",
              "Konfirmasi sudah diambil",
              `Pesanan ${p.kode_pesanan} sudah diambil pelanggan?`,
              "Pesanan menjadi Selesai. Pastikan barang sudah diserahkan dan tanggal pengambilan sudah benar.",
              <>
              <div className="max-w-xs">
                <label htmlFor="tanggal_diambil" className="label">Tanggal pengambilan *</label>
                <PilihTanggal id="tanggal_diambil" name="tanggal_diambil" defaultValue={hariIni} required />
              </div>
            </>,
            )
          )}
          {(p.status_pesanan === "selesai" || p.status_pesanan === "dibatalkan") && (
            <p className="text-sm text-stone-600">Pesanan {LABEL_STATUS_PESANAN[p.status_pesanan].toLowerCase()}; tidak ada tindakan lanjutan.</p>
          )}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card-pad" aria-labelledby="judul-riwayat">
          <h2 id="judul-riwayat" className="h-section">Riwayat waktu</h2>
          <ol className="mt-3 space-y-3 border-l-2 border-kayu-100 pl-4 text-sm">
            {riwayat.map((r, i) => (
              <li key={i} className="relative">
                <span aria-hidden className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-kayu-700 ring-4 ring-white" />
                <p className="font-semibold text-kayu-950">{r.label}</p>
                <p className="text-xs text-stone-500">{formatTanggal(r.waktu, r.jam)}</p>
              </li>
            ))}
          </ol>
          {p.status_pesanan === "dibatalkan" && <p className="mt-3 text-sm text-red-700">Pesanan ini dibatalkan.</p>}
        </section>

        <section className="card-pad" aria-labelledby="judul-ulasan">
          <h2 id="judul-ulasan" className="h-section">Ulasan pelanggan</h2>
          {ulasan.length === 0 ? (
            <p className="mt-2 text-sm text-stone-600">
              {p.status_pesanan === "selesai"
                ? `Belum ada ulasan. Pelanggan dapat mengulas ${p.items.length} produk dari halaman Pesanan saya.`
                : `Ulasan dapat diberikan pelanggan setelah pesanan selesai (${antar ? "barang diterima" : "barang diambil"}).`}
            </p>
          ) : (
            <ul className="mt-3 space-y-3">
              {ulasan.map((u) => (
                <li key={u.id_produk} className="rounded-xl border border-kayu-100 p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/produk/${u.slug}`} target="_blank" className="font-semibold text-kayu-950 hover:underline">{u.nama_produk}</Link>
                    <Stars value={u.rating} />
                  </div>
                  <p className="mt-1 text-stone-700">{teksUlasan(u.komentar)}</p>
                  <p className="mt-1 text-xs text-stone-500">{formatTanggal(u.tanggal_ulasan, true)}</p>
                </li>
              ))}
              {ulasan.length < p.items.length && (
                <li className="text-xs text-stone-500">{p.items.length - ulasan.length} produk belum diulas.</li>
              )}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

/** Satu pasangan label-nilai pada kartu pengantaran/pickup. `lebar` memakai dua kolom (untuk alamat). */
function Data({ label, lebar, children }: { label: string; lebar?: boolean; children: React.ReactNode }) {
  return (
    <div className={lebar ? "sm:col-span-2" : undefined}>
      <dt className="text-xs font-medium text-stone-500">{label}</dt>
      <dd className="mt-1 break-words text-kayu-950">{children}</dd>
    </div>
  );
}
