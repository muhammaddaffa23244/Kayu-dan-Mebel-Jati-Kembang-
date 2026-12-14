import Link from "next/link";
import { Badge, EmptyState } from "@/components/ui/Ui";
import { query } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PESANAN,
  type MetodePengiriman,
  type StatusPembayaran,
  type StatusPesanan,
} from "@/lib/pesanan";

type Props = {
  searchParams: Promise<{ q?: string; status?: string; bayar?: string; terima?: string; dari?: string; sampai?: string }>;
};

const tanggalValid = (v?: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "");

// Wireframe A06 (Gambar 3.39)
export default async function DaftarPesananAdminPage({ searchParams }: Props) {
  const sp = await searchParams;
  const where: string[] = [];
  const params: string[] = [];
  if (sp.q?.trim()) {
    where.push("(p.kode_pesanan ILIKE ? OR u.nama ILIKE ? OR u.email ILIKE ?)");
    params.push(`%${sp.q.trim()}%`, `%${sp.q.trim()}%`, `%${sp.q.trim()}%`);
  }
  if (sp.status === "diproses") where.push("p.status_pesanan IN ('dibayar','disiapkan')");
  else if (sp.status && sp.status in LABEL_STATUS_PESANAN) {
    where.push("p.status_pesanan = ?");
    params.push(sp.status);
  }
  if (sp.bayar && sp.bayar in LABEL_STATUS_PEMBAYARAN) {
    where.push("pb.status_pembayaran = ?");
    params.push(sp.bayar);
  }
  if (sp.terima === "pengantaran" || sp.terima === "pickup") {
    where.push("p.metode_pengiriman = ?");
    params.push(sp.terima);
  }
  const dari = tanggalValid(sp.dari);
  const sampai = tanggalValid(sp.sampai);
  if (dari) {
    where.push("p.tanggal_pesanan::date >= ?");
    params.push(dari);
  }
  if (sampai) {
    where.push("p.tanggal_pesanan::date <= ?");
    params.push(sampai);
  }

  const pesanan = await query<{
    id_pesanan: number;
    kode_pesanan: string;
    tanggal_pesanan: Date;
    nama: string;
    metode_pengiriman: MetodePengiriman;
    total_harga: number;
    status_pesanan: StatusPesanan;
    status_pembayaran: StatusPembayaran;
  }>(
    `SELECT p.id_pesanan, p.kode_pesanan, p.tanggal_pesanan, u.nama, p.metode_pengiriman, p.total_harga, p.status_pesanan, pb.status_pembayaran
     FROM pesanan p JOIN "user" u ON u.id_user = p.id_user JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY p.id_pesanan DESC LIMIT 200`,
    params,
  );

  return (
    <div>
      <h1 className="h-page">Daftar pesanan</h1>

      <form method="get" className="card-pad mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="q" className="label">Cari ID / pelanggan</label>
          <input id="q" name="q" defaultValue={sp.q} placeholder="JK-… / nama / email" className="input" />
        </div>
        <div>
          <label htmlFor="status" className="label">Status pesanan</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">Semua</option>
            <option value="diproses">Dibayar / disiapkan</option>
            {Object.entries(LABEL_STATUS_PESANAN).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="bayar" className="label">Status pembayaran</label>
          <select id="bayar" name="bayar" defaultValue={sp.bayar ?? ""} className="input">
            <option value="">Semua</option>
            {Object.entries(LABEL_STATUS_PEMBAYARAN).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="terima" className="label">Penerimaan</label>
          <select id="terima" name="terima" defaultValue={sp.terima ?? ""} className="input">
            <option value="">Pengantaran / pickup</option>
            <option value="pengantaran">Pengantaran</option>
            <option value="pickup">Pickup</option>
          </select>
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-dark w-full">Terapkan</button>
        </div>
        <div>
          <label htmlFor="dari" className="label">Periode awal</label>
          <input id="dari" name="dari" type="date" defaultValue={dari} className="input" />
        </div>
        <div>
          <label htmlFor="sampai" className="label">Periode akhir</label>
          <input id="sampai" name="sampai" type="date" defaultValue={sampai} className="input" />
        </div>
        <div className="flex items-end">
          <Link href="/admin/pesanan" className="btn-outline">Reset</Link>
        </div>
      </form>

      <p className="mt-4 text-sm text-stone-500">{pesanan.length} pesanan ditampilkan</p>
      {pesanan.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="Tidak ada pesanan sesuai filter" icon="cari">
            <Link href="/admin/pesanan" className="link">Tampilkan semua pesanan</Link>
          </EmptyState>
        </div>
      ) : (
        <div className="table-wrap mt-3 bg-white">
          <table className="table">
            <thead><tr><th>ID pesanan</th><th>Tanggal</th><th>Pelanggan</th><th>Penerimaan</th><th>Total</th><th>Pembayaran</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {pesanan.map((p) => (
                <tr key={p.id_pesanan}>
                  <td className="font-medium">{p.kode_pesanan}</td>
                  <td>{formatTanggal(p.tanggal_pesanan)}</td>
                  <td>{p.nama}</td>
                  <td>{LABEL_PENGIRIMAN[p.metode_pengiriman]}</td>
                  <td>{formatRupiah(p.total_harga)}</td>
                  <td><Badge status={p.status_pembayaran}>{LABEL_STATUS_PEMBAYARAN[p.status_pembayaran]}</Badge></td>
                  <td><Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge></td>
                  <td><Link href={`/admin/pesanan/${p.id_pesanan}`} className="link">Detail</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint mt-3">
        Status pembayaran terpisah dari status pemenuhan. Pesanan belum dibayar tidak dapat diproses; transfer manual diproses setelah bukti diverifikasi.
      </p>
    </div>
  );
}
