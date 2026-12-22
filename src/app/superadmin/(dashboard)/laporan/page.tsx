import Link from "next/link";
import type { Metadata } from "next";
import { GrafikPendapatan } from "@/components/panel/GrafikPendapatan";
import { PrintButton } from "@/components/ui/PrintButton";
import { PilihTanggal } from "@/components/ui/PilihTanggal";
import { Badge, Notice } from "@/components/ui/Ui";
import { formatRupiah, formatTanggal, toDateInput } from "@/lib/format";
import { getLaporan, periodeValid } from "@/lib/laporan";
import { LABEL_PENGIRIMAN, LABEL_STATUS_PENGIRIMAN, LABEL_STATUS_PESANAN } from "@/lib/pesanan";
import { pendapatanHarian, pendapatanPerBulan, produkTerlaris } from "@/lib/statistik";

export const metadata: Metadata = { title: "Laporan" };

type Props = { searchParams: Promise<{ dari?: string; sampai?: string; jenis?: string }> };

/** Pintasan periode: [label, dari, sampai] dihitung dari tanggal hari ini (WIB). */
function PINTASAN(hariIni: string): [string, string, string][] {
  const [t, b] = hariIni.split("-").map(Number);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const awalBulanLalu = iso(new Date(Date.UTC(t, b - 2, 1)));
  const akhirBulanLalu = iso(new Date(Date.UTC(t, b - 1, 0)));
  const tujuhHari = iso(new Date(Date.UTC(t, b - 1, Number(hariIni.slice(8)) - 6)));
  return [
    ["7 hari terakhir", tujuhHari, hariIni],
    ["Bulan ini", hariIni.slice(0, 8) + "01", hariIni],
    ["Bulan lalu", awalBulanLalu, akhirBulanLalu],
    ["Tahun ini", `${t}-01-01`, hariIni],
  ];
}

// Wireframe S06 (Gambar 3.49) & Sequence Diagram 3.21.
export default async function LaporanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const hariIni = toDateInput(new Date());
  const awalBulan = hariIni.slice(0, 8) + "01";
  const diisi = sp.dari !== undefined || sp.sampai !== undefined;
  const periode = diisi ? periodeValid(sp.dari, sp.sampai) : { dari: awalBulan, sampai: hariIni };
  const jenis = sp.jenis === "pengiriman" ? "pengiriman" : "penjualan";
  const [data, harian, terlaris] = periode
    ? await Promise.all([getLaporan(periode.dari, periode.sampai), pendapatanHarian(periode.dari, periode.sampai), produkTerlaris(5, periode)])
    : [null, null, []];
  // Periode panjang (> 3 bulan) ditampilkan per bulan agar grafik tetap terbaca.
  const grafik = periode ? harian ?? (await pendapatanPerBulan(periode.dari, periode.sampai)) : null;
  const qs = periode ? `dari=${periode.dari}&sampai=${periode.sampai}` : "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="h-page">Laporan penjualan &amp; pengiriman</h1>
        <p className="mt-1 text-sm text-stone-500">Penjualan dihitung dari pembayaran yang lunas, menurut tanggal bayarnya. Unduh sebagai PDF atau CSV untuk arsip.</p>
      </div>

      <form method="get" className="no-print card-pad flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="dari" className="label">Dari tanggal *</label>
          <PilihTanggal id="dari" name="dari" defaultValue={sp.dari ?? awalBulan} required />
        </div>
        <div>
          <label htmlFor="sampai" className="label">Sampai tanggal *</label>
          <PilihTanggal id="sampai" name="sampai" defaultValue={sp.sampai ?? hariIni} required />
        </div>
        <input type="hidden" name="jenis" value={jenis} />
        <button type="submit" className="btn-dark">Tampilkan laporan</button>
        {/* Di layar lebar pintasan periode duduk di kanan, sebaris dengan tanggal, agar kartu tidak kosong separuh. */}
        <div className="flex w-full flex-wrap items-center gap-2 text-xs lg:ml-auto lg:w-auto lg:pb-2">
          <span className="text-stone-500">Pintasan:</span>
          {PINTASAN(hariIni).map(([label, d, sm]) => (
            <Link key={label} href={`/superadmin/laporan?dari=${d}&sampai=${sm}&jenis=${jenis}`} className={`inline-flex items-center rounded-full px-3 py-1 ring-1 transition pointer-coarse:min-h-9 ${periode?.dari === d && periode?.sampai === sm ? "bg-kayu-900 text-white ring-kayu-900" : "bg-white text-kayu-900 ring-kayu-200 hover:ring-kayu-400"}`}>
              {label}
            </Link>
          ))}
        </div>
      </form>

      {!periode || !data ? (
        <Notice tone="bahaya">Periode tidak valid: tanggal awal tidak boleh melebihi tanggal akhir. Perbaiki periode sebelum menampilkan atau mengunduh.</Notice>
      ) : (
        <>
          {/* Kiri: jenis laporan yang ditampilkan. Kanan: unduhan untuk arsip. */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="no-print flex flex-wrap gap-2">
              <Link href={`/superadmin/laporan?${qs}&jenis=penjualan`} className={jenis === "penjualan" ? "btn-dark btn-sm" : "btn-outline btn-sm"}>Penjualan</Link>
              <Link href={`/superadmin/laporan?${qs}&jenis=pengiriman`} className={jenis === "pengiriman" ? "btn-dark btn-sm" : "btn-outline btn-sm"}>Pengiriman &amp; pickup</Link>
            </div>
            <div className="no-print flex flex-wrap gap-2">
              <PrintButton className="btn-outline btn-sm">Unduh PDF (cetak)</PrintButton>
              <a href={`/superadmin/laporan/csv?${qs}&jenis=${jenis}`} className="btn-outline btn-sm">Unduh CSV</a>
            </div>
          </div>

          <p className="text-sm text-stone-600">Periode tanggal bayar: {formatTanggal(periode.dari)} – {formatTanggal(periode.sampai)}</p>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {[
              ["Pembayaran terkonfirmasi", formatRupiah(data.ringkasan.totalDibayar)],
              ["Penjualan produk", formatRupiah(data.ringkasan.penjualanProduk)],
              ["Biaya pengantaran", formatRupiah(data.ringkasan.totalOngkir)],
              ["Pesanan dibayar", String(data.ringkasan.jumlahPesanan)],
            ].map(([l, v]) => (
              <div key={l} className="card-pad"><p className="text-xs text-stone-500">{l}</p><p className="mt-1 text-lg font-bold tabular-nums sm:text-xl">{v}</p></div>
            ))}
          </div>

          {grafik && (
            <div className="no-print">
              <GrafikPendapatan data={grafik} judul={harian ? "Pendapatan lunas per hari" : "Pendapatan lunas per bulan"} />
            </div>
          )}

          {terlaris.length > 0 && (
            <section className="card-pad">
              <h2 className="h-section">Produk terlaris pada periode ini</h2>
              <ol className="mt-3 divide-y divide-kayu-100 text-sm">
                {terlaris.map((t, i) => (
                  <li key={t.id_produk} className="flex items-center gap-3 py-2">
                    <span className="w-5 text-right font-semibold text-stone-500">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-kayu-950">{t.nama_produk}</span>
                    <span className="tabular-nums text-stone-600">{t.unit} unit</span>
                    <span className="w-32 text-right tabular-nums">{formatRupiah(t.pendapatan)}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {data.terkonfirmasi.length === 0 ? (
            <Notice>Belum ada transaksi lunas di periode ini, jadi totalnya Rp0. Coba pilih periode lain.</Notice>
          ) : jenis === "penjualan" ? (
            <section>
              <h2 className="h-section">Penjualan terkonfirmasi</h2>
              <div className="table-wrap mt-3 bg-white">
                <table className="table tabel-hp">
                  <thead><tr><th>Pesanan / pelanggan</th><th>Tanggal bayar</th><th className="text-right">Produk</th><th className="text-right">Biaya pengantaran</th><th className="text-right">Total dibayar</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.terkonfirmasi.map((r) => (
                      <tr key={r.id_pesanan}>
                        <td className="penuh"><Link href={`/admin/pesanan/${r.id_pesanan}`} className="font-semibold hover:underline">{r.kode_pesanan}</Link> / {r.nama}</td>
                        <td className="penuh">{formatTanggal(r.tanggal_bayar)}</td>
                        <td data-label="Produk" className="text-right">{formatRupiah(r.total_harga - r.biaya_pengiriman)}</td>
                        <td data-label="Biaya antar" className="ujung text-right">{formatRupiah(r.biaya_pengiriman)}</td>
                        <td data-label="Dibayar" className="text-right">{formatRupiah(r.total_harga)}</td>
                        <td className="ujung"><Badge status={r.status_pesanan}>{LABEL_STATUS_PESANAN[r.status_pesanan]}</Badge></td>
                      </tr>
                    ))}
                    <tr className="font-bold">
                      <td>TOTAL</td>
                      <td className="ujung">{data.ringkasan.jumlahPesanan} dibayar</td>
                      <td data-label="Produk" className="text-right">{formatRupiah(data.ringkasan.penjualanProduk)}</td>
                      <td data-label="Biaya antar" className="ujung text-right">{formatRupiah(data.ringkasan.totalOngkir)}</td>
                      <td data-label="Dibayar" className="text-right">{formatRupiah(data.ringkasan.totalDibayar)}</td>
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
                <table className="table tabel-hp">
                  <thead><tr><th>Pesanan</th><th>Jenis / alamat</th><th className="text-right">Biaya</th><th>Tanggal kirim / ambil</th><th>No. resi</th><th>Status</th></tr></thead>
                  <tbody>
                    {data.terkonfirmasi.map((r) => (
                      <tr key={r.id_pesanan}>
                        <td className="font-semibold">{r.kode_pesanan}</td>
                        <td className="penuh">{LABEL_PENGIRIMAN[r.metode_pengiriman]}{r.layanan_pengiriman ? ` (${r.layanan_pengiriman})` : ""}<br /><span className="text-xs text-stone-500">{r.alamat_pengiriman ?? "Di lokasi perusahaan"}</span></td>
                        <td data-label="Biaya antar" className="penuh text-right">{formatRupiah(r.biaya_pengiriman)}</td>
                        <td className="penuh">{r.metode_pengiriman === "pengantaran" ? (r.tanggal_kirim ? `Kirim ${formatTanggal(r.tanggal_kirim)}` : "Belum dikirim") : r.tanggal_diambil ? `Diambil ${formatTanggal(r.tanggal_diambil)}` : "Belum diambil"}</td>
                        <td data-label="No. resi">{r.no_resi ?? "-"}</td>
                        <td className="ujung">{LABEL_STATUS_PENGIRIMAN[r.status_pengiriman]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {data.belumBayar.length > 0 && (
            <section className="card-pad bg-stone-50">
              <h2 className="text-sm font-semibold text-stone-700">Di luar penjualan terkonfirmasi (belum dibayar)</h2>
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
