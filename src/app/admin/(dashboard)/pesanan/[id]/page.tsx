import Link from "next/link";
import { notFound } from "next/navigation";
import { ubahStatusPesanan, verifikasiPembayaran } from "@/actions/admin";
import { ProductImage } from "@/components/ProductCard";
import { ConfirmButton, PendingButton } from "@/components/ui/ConfirmButton";
import { KontakCepat } from "@/components/ui/KontakCepat";
import { Badge, FlashMessage, Notice } from "@/components/ui/Ui";
import { formatRupiah, formatTanggal, toDateInput } from "@/lib/format";
import {
  LABEL_METODE_PEMBAYARAN,
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PENGIRIMAN,
  LABEL_STATUS_PESANAN,
} from "@/lib/pesanan";
import { getPesananById } from "@/lib/pesanan-data";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ pesan?: string; galat?: string }> };

// Wireframe A07 (Gambar 3.40) & Activity Diagram 4.
export default async function DetailPesananAdminPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = await searchParams;
  const p = await getPesananById(Number(id) || 0);
  if (!p) notFound();
  const subtotal = p.items.reduce((s, i) => s + i.subtotal, 0);
  const hariIni = toDateInput(new Date());

  const aksiForm = (aksi: string, label: string, children?: React.ReactNode) => (
    <form action={ubahStatusPesanan} className="space-y-3">
      <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
      <input type="hidden" name="aksi" value={aksi} />
      {children}
      <PendingButton className="btn-dark">{label}</PendingButton>
    </form>
  );

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/pesanan" className="text-sm text-stone-500 hover:underline">← Daftar pesanan</Link>
        <h1 className="h-page mt-1">Detail pesanan &amp; pemenuhan</h1>
      </div>
      <FlashMessage pesan={sp.pesan} galat={sp.galat} />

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
            <p>Subtotal {formatRupiah(subtotal)} • biaya pengantaran {formatRupiah(p.biaya_pengiriman)}</p>
            <p className="font-bold">Total {formatRupiah(p.total_harga)}</p>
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
            Bukti transfer: <a href={`/admin/bukti/${encodeURIComponent(p.bukti_transfer)}`} target="_blank" className="link">Lihat bukti ↗</a>
          </p>
        )}
        {p.status_pembayaran === "menunggu_verifikasi" && (
          <div className="mt-4 flex flex-wrap gap-2">
            <form action={verifikasiPembayaran}>
              <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
              <input type="hidden" name="keputusan" value="terima" />
              <ConfirmButton className="btn-dark" message="Nyatakan pembayaran ini lunas? Pastikan dana sudah diterima.">Terima — tandai lunas</ConfirmButton>
            </form>
            <form action={verifikasiPembayaran}>
              <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
              <input type="hidden" name="keputusan" value="tolak" />
              <ConfirmButton className="btn-outline" message="Tolak bukti transfer ini?">Tolak bukti</ConfirmButton>
            </form>
          </div>
        )}
      </section>

      <section className="card-pad">
        <h2 className="h-section">{p.metode_pengiriman === "pengantaran" ? "Pengantaran" : "Pickup"} / {p.kode_pesanan}</h2>
        <dl className="mt-3 grid gap-1 text-sm md:grid-cols-2">
          {p.metode_pengiriman === "pengantaran" ? (
            <>
              <div><dt className="inline text-stone-500">Layanan: </dt><dd className="inline">{p.layanan_pengiriman} • {formatRupiah(p.biaya_pengiriman)}</dd></div>
              <div><dt className="inline text-stone-500">Penerima: </dt><dd className="inline">{p.nama_penerima} • {p.no_hp_penerima}</dd></div>
              <div className="md:col-span-2"><dt className="inline text-stone-500">Alamat: </dt><dd className="inline">{p.alamat_pengiriman}, {p.kode_pos}</dd></div>
              {p.estimasi_pengiriman && <div><dt className="inline text-stone-500">Estimasi: </dt><dd className="inline">{p.estimasi_pengiriman}</dd></div>}
              <div><dt className="inline text-stone-500">Tanggal kirim: </dt><dd className="inline">{formatTanggal(p.tanggal_kirim)}</dd></div>
              <div><dt className="inline text-stone-500">No. resi: </dt><dd className="inline">{p.no_resi ?? "-"}</dd></div>
            </>
          ) : (
            <>
              <div><dt className="inline text-stone-500">Pengambil: </dt><dd className="inline">{p.nama_penerima} • {p.no_hp_penerima}</dd></div>
              <div><dt className="inline text-stone-500">Biaya: </dt><dd className="inline">{formatRupiah(0)}</dd></div>
              <div><dt className="inline text-stone-500">Tanggal pengambilan: </dt><dd className="inline">{formatTanggal(p.tanggal_diambil)}</dd></div>
            </>
          )}
          <div><dt className="inline text-stone-500">Status {p.metode_pengiriman === "pickup" ? "pickup" : "pengiriman"}: </dt><dd className="inline">{LABEL_STATUS_PENGIRIMAN[p.status_pengiriman]}</dd></div>
        </dl>

        <div className="mt-5 border-t border-stone-200 pt-4">
          {p.status_pesanan === "menunggu_pembayaran" && (
            <div className="space-y-3">
              <Notice tone="peringatan">Menunggu pembayaran. Proses pesanan (menyiapkan, mengirim, menandai siap diambil) tidak tersedia sampai pembayaran terkonfirmasi.</Notice>
              <form action={ubahStatusPesanan}>
                <input type="hidden" name="id_pesanan" value={p.id_pesanan} />
                <input type="hidden" name="aksi" value="batalkan" />
                <ConfirmButton className="btn-outline btn-sm" message="Batalkan pesanan yang belum dibayar ini?">Batalkan pesanan</ConfirmButton>
              </form>
            </div>
          )}
          {p.status_pesanan === "dibayar" && aksiForm("siapkan", "Proses: siapkan pesanan")}
          {p.status_pesanan === "disiapkan" && p.metode_pengiriman === "pengantaran" && (
            aksiForm(
              "kirim",
              "Simpan: pesanan dikirim",
              <>
              <div className="grid max-w-lg gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="tanggal_kirim" className="label">Tanggal kirim *</label>
                  <input id="tanggal_kirim" name="tanggal_kirim" type="date" defaultValue={hariIni} required className="input" />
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
              <p className="text-sm text-stone-600">
                Pelanggan dapat mengonfirmasi sendiri dari halaman Pesanan saya. Gunakan tombol ini bila barang sudah diterima
                tetapi pelanggan belum mengonfirmasi.
              </p>,
            )
          )}
          {p.status_pesanan === "disiapkan" && p.metode_pengiriman === "pickup" && aksiForm("siap_diambil", "Ubah status: siap diambil")}
          {p.status_pesanan === "siap_diambil" && (
            aksiForm(
              "diambil",
              "Konfirmasi sudah diambil",
              <>
              <div className="max-w-xs">
                <label htmlFor="tanggal_diambil" className="label">Tanggal pengambilan *</label>
                <input id="tanggal_diambil" name="tanggal_diambil" type="date" defaultValue={hariIni} required className="input" />
              </div>
            </>,
            )
          )}
          {(p.status_pesanan === "selesai" || p.status_pesanan === "dibatalkan") && (
            <p className="text-sm text-stone-600">Pesanan {LABEL_STATUS_PESANAN[p.status_pesanan].toLowerCase()}; tidak ada tindakan lanjutan.</p>
          )}
        </div>
      </section>
    </div>
  );
}
