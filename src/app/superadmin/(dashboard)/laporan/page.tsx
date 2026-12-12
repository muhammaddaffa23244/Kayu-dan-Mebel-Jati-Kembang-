import Link from "next/link";
import { PrintButton } from "@/components/ui/PrintButton";
import { Badge, Notice } from "@/components/ui/Ui";
import { formatRupiah, formatTanggal, toDateInput } from "@/lib/format";
import { getLaporan, periodeValid } from "@/lib/laporan";
import { LABEL_PENGIRIMAN, LABEL_STATUS_PENGIRIMAN, LABEL_STATUS_PESANAN } from "@/lib/pesanan";

type Props = { searchParams: Promise<{ dari?: string; sampai?: string; jenis?: string }> };

// Wireframe S06 (Gambar 3.49) & Sequence Diagram 3.21.
export default async function LaporanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const hariIni = toDateInput(new Date());
  const awalBulan = hariIni.slice(0, 8) + "01";
  const diisi = sp.dari !== undefined || sp.sampai !== undefined;
  const periode = diisi ? periodeValid(sp.dari, sp.sampai) : { dari: awalBulan, sampai: hariIni };
  const jenis = sp.jenis === "pengiriman" ? "pengiriman" : "penjualan";
  const data = periode ? await getLaporan(periode.dari, periode.sampai) : null;
  const qs = periode ? `dari=${periode.dari}&sampai=${periode.sampai}` : "";

  return (
    <div className="space-y-6">
      <h1 className="h-page">Laporan penjualan &amp; pengiriman</h1>

      <form method="get" className="no-print card-pad flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="dari" className="label">Dari tanggal *</label>
          <input id="dari" name="dari" type="date" defaultValue={sp.dari ?? awalBulan} required className="input" />
        </div>
        <div>
          <label htmlFor="sampai" className="label">Sampai tanggal *</label>
          <input id="sampai" name="sampai" type="date" defaultValue={sp.sampai ?? hariIni} required className="input" />
        </div>
        <input type="hidden" name="jenis" value={jenis} />
        <button type="submit" className="btn-dark">Tampilkan laporan</button>
      </form>

      {!periode || !data ? (
        <Notice tone="bahaya">Periode tidak valid: tanggal awal tidak boleh melebihi tanggal akhir. Perbaiki periode sebelum menampilkan atau mengunduh.</Notice>
      ) : (
        <>
          <div className="no-print flex flex-wrap gap-2">
            <Link href={`/superadmin/laporan?${qs}&jenis=penjualan`} className={jenis === "penjualan" ? "btn-dark btn-sm" : "btn-outline btn-sm"}>Penjualan</Link>
            <Link href={`/superadmin/laporan?${qs}&jenis=pengiriman`} className={jenis === "pengiriman" ? "btn-dark btn-sm" : "btn-outline btn-sm"}>Pengiriman &amp; pickup</Link>
            <PrintButton className="btn-outline btn-sm">Unduh PDF (cetak)</PrintButton>
            <a href={`/superadmin/laporan/csv?${qs}&jenis=${jenis}`} className="btn-outline btn-sm">Unduh CSV</a>
          </div>

          <p className="text-sm text-stone-600">Periode tanggal bayar: {formatTanggal(periode.dari)} – {formatTanggal(periode.sampai)}</p>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Pembayaran terkonfirmasi", formatRupiah(data.ringkasan.totalDibayar)],
              ["Penjualan produk", formatRupiah(data.ringkasan.penjualanProduk)],
              ["Biaya pengantaran", formatRupiah(data.ringkasan.totalOngkir)],
              ["Pesanan dibayar", String(data.ringkasan.jumlahPesanan)],
            ].map(([l, v]) => (
              <div key={l} className="card-pad"><p className="text-xs text-stone-500">{l}</p><p className="mt-1 text-xl font-bold">{v}</p></div>
            ))}
          </div>

          {data.terkonfirmasi.length === 0 ? (
            <Notice>Belum ada transaksi terkonfirmasi pada periode yang dipilih. Ubah periode; total ditampilkan Rp0.</Notice>
          ) : jenis === "penjualan" ? (
            <section>
              <h2 className="h-section">Penjualan terkonfirmasi</h2>
              <div className="table-wrap mt-3 bg-white">
                <table className="table">
                  <thead><tr><th>Pesanan / pelanggan</th><th>Tanggal bayar</th><th className="text-right">Produk</th><th className="text-right">Biaya pengantaran</th><th className="text-right">Total dibayar</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.terkonfirmasi.map((r) => (
                      <tr key={r.id_pesanan}>
                        <td><Link href={`/admin/pesanan/${r.id_pesanan}`} className="hover:underline">{r.kode_pesanan}</Link> / {r.nama}</td>
                        <td>{formatTanggal(r.tanggal_bayar)}</td>
                        <td className="text-right">{formatRupiah(r.total_harga - r.biaya_pengiriman)}</td>
                        <td className="text-right">{formatRupiah(r.biaya_pengiriman)}</td>
                        <td className="text-right">{formatRupiah(r.total_harga)}</td>
                        <td><Badge status={r.status_pesanan}>{LABEL_STATUS_PESANAN[r.status_pesanan]}</Badge></td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td>TOTAL</td>
                      <td>{data.ringkasan.jumlahPesanan} dibayar</td>
                      <td className="text-right">{formatRupiah(data.ringkasan.penjualanProduk)}</td>
                      <td className="text-right">{formatRupiah(data.ringkasan.totalOngkir)}</td>
                      <td className="text-right">{formatRupiah(data.ringkasan.totalDibayar)}</td>
                      <td />
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <section>
              <h2 className="h-section">Pengiriman &amp; pickup</h2>
              <div className="table-wrap mt-3 bg-white">
                <table className="table">
                  <thead><tr><th>Pesanan</th><th>Jenis / alamat</th><th className="text-right">Biaya</th><th>Tanggal kirim / ambil</th><th>No. resi</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.terkonfirmasi.map((r) => (
                      <tr key={r.id_pesanan}>
                        <td>{r.kode_pesanan}</td>
                        <td>{LABEL_PENGIRIMAN[r.metode_pengiriman]}{r.layanan_pengiriman ? ` (${r.layanan_pengiriman})` : ""}<br /><span className="text-xs text-stone-500">{r.alamat_pengiriman ?? "Di lokasi perusahaan"}</span></td>
                        <td className="text-right">{formatRupiah(r.biaya_pengiriman)}</td>
                        <td>{r.metode_pengiriman === "pengantaran" ? (r.tanggal_kirim ? `Kirim ${formatTanggal(r.tanggal_kirim)}` : "Belum dikirim") : r.tanggal_diambil ? `Diambil ${formatTanggal(r.tanggal_diambil)}` : "Belum diambil"}</td>
                        <td>{r.no_resi ?? "-"}</td>
                        <td>{LABEL_STATUS_PENGIRIMAN[r.status_pengiriman]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {data.belumBayar.length > 0 && (
            <section className="card-pad bg-stone-50">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-600">Di luar penjualan terkonfirmasi</h2>
              <ul className="mt-2 space-y-1 text-sm text-stone-700">
                {data.belumBayar.map((b) => (
                  <li key={b.kode_pesanan}>
                    {b.kode_pesanan} • {b.nama} • {formatTanggal(b.tanggal_pesanan)} • {LABEL_PENGIRIMAN[b.metode_pengiriman]} • {formatRupiah(b.total_harga)} • belum dibayar
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
