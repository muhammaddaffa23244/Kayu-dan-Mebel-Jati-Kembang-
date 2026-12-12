import Link from "next/link";
import { query, queryOne } from "@/lib/db";
import { getPengaturan } from "@/lib/data";
import { formatRupiah, formatTanggal, toDateInput } from "@/lib/format";
import { getLaporan } from "@/lib/laporan";

// Wireframe S02 (Gambar 3.45) — ikhtisar bulan berjalan.
export default async function DashboardSuperadminPage() {
  const now = new Date();
  const sampai = toDateInput(now);
  const dari = sampai.slice(0, 8) + "01";
  const [laporan, akun, pengaturan, menunggu] = await Promise.all([
    getLaporan(dari, sampai),
    queryOne<{ admin: number; user: number }>(`SELECT (SELECT COUNT(*) FROM admin) AS admin, (SELECT COUNT(*) FROM "user") AS "user"`),
    getPengaturan(),
    query<{ n: number }>("SELECT COUNT(*) AS n FROM pesanan WHERE status_pesanan = 'menunggu_pembayaran'"),
  ]);
  const r = laporan.ringkasan;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h-page">Dashboard manajemen</h1>
          <p className="text-sm text-stone-500">Periode {formatTanggal(dari)} – {formatTanggal(sampai)} (bulan berjalan)</p>
        </div>
        <Link href="/superadmin/laporan" className="btn-dark">Buka laporan</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Pembayaran terkonfirmasi", formatRupiah(r.totalDibayar)],
          ["Penjualan produk", formatRupiah(r.penjualanProduk)],
          ["Biaya pengantaran", formatRupiah(r.totalOngkir)],
          ["Pesanan dibayar", String(r.jumlahPesanan)],
        ].map(([l, v]) => (
          <div key={l} className="card-pad">
            <p className="text-xs text-stone-500">{l}</p>
            <p className="mt-1 text-2xl font-bold">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="card-pad">
          <h2 className="h-section">Admin / karyawan</h2>
          <p className="mt-1 text-2xl font-bold">{akun?.admin ?? 0} akun</p>
          <p className="text-xs text-stone-500">Kelola nama, email, dan password admin.</p>
          <Link href="/superadmin/karyawan" className="btn-outline btn-sm mt-3">Kelola admin</Link>
        </div>
        <div className="card-pad">
          <h2 className="h-section">User / pelanggan</h2>
          <p className="mt-1 text-2xl font-bold">{akun?.user ?? 0} akun</p>
          <p className="text-xs text-stone-500">Kelola profil pelanggan dan atribut alamat.</p>
          <Link href="/superadmin/pelanggan" className="btn-outline btn-sm mt-3">Kelola user</Link>
        </div>
        <div className="card-pad">
          <h2 className="h-section">Pengaturan website</h2>
          <p className="mt-1 text-sm">{pengaturan.nama_website}</p>
          <p className="text-xs text-stone-500">
            Logo: {pengaturan.logo ? "ada" : "belum ada"} • GA4: {pengaturan.ga_measurement_id ? "aktif" : "belum"} • Search Console:{" "}
            {pengaturan.google_site_verification ? "terverifikasi (kode terpasang)" : "belum"}
          </p>
          <Link href="/superadmin/pengaturan" className="btn-outline btn-sm mt-3">Buka pengaturan</Link>
        </div>
      </div>

      <section>
        <h2 className="h-section">Ringkasan penerimaan pesanan (dibayar bulan ini)</h2>
        <div className="table-wrap mt-3 bg-white">
          <table className="table">
            <thead><tr><th>Jenis</th><th>Pesanan dibayar</th><th>Biaya</th></tr></thead>
            <tbody>
              <tr><td>Pengantaran</td><td>{r.pengantaran}</td><td>{formatRupiah(r.totalOngkir)}</td></tr>
              <tr><td>Pickup</td><td>{r.pickup}</td><td>{formatRupiah(0)}</td></tr>
              <tr><td>Belum dibayar (seluruh waktu)</td><td>{menunggu[0]?.n ?? 0}</td><td className="text-stone-500">Tidak masuk total terkonfirmasi</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
