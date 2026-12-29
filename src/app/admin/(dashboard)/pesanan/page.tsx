import Link from "next/link";
import { PilihTanggal } from "@/components/ui/PilihTanggal";
import { Badge, EmptyState } from "@/components/ui/Ui";
import { query, queryOne } from "@/lib/db";
import { formatRupiah, formatTanggal } from "@/lib/format";
import {
  LABEL_PENGIRIMAN,
  LABEL_STATUS_PEMBAYARAN,
  LABEL_STATUS_PESANAN,
  type MetodePengiriman,
  type StatusPembayaran,
  type StatusPesanan,
} from "@/lib/pesanan";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Daftar pesanan" };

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

  // Jumlah per status untuk tombol filter cepat (satu kueri ringan).
  const jumlah = await queryOne<Record<string, number>>(`SELECT
      COUNT(*) AS semua,
      COUNT(*) FILTER (WHERE pb.status_pembayaran = 'menunggu_verifikasi') AS verifikasi,
      COUNT(*) FILTER (WHERE p.status_pesanan IN ('dibayar','disiapkan')) AS diproses,
      COUNT(*) FILTER (WHERE p.status_pesanan = 'siap_diambil') AS siap_diambil,
      COUNT(*) FILTER (WHERE p.status_pesanan = 'dikirim') AS dikirim,
      COUNT(*) FILTER (WHERE p.status_pesanan = 'menunggu_pembayaran') AS menunggu_pembayaran,
      COUNT(*) FILTER (WHERE p.status_pesanan = 'selesai') AS selesai,
      COUNT(*) FILTER (WHERE p.status_pesanan = 'dibatalkan') AS dibatalkan
    FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan`);
  const hanyaFilterCepat = !sp.q?.trim() && !sp.terima && !dari && !sampai;
  const cepat: { label: string; href: string; n: number; aktif: boolean; status: string }[] = [
    { label: "Semua", href: "/admin/pesanan", n: Number(jumlah?.semua ?? 0), aktif: hanyaFilterCepat && !sp.status && !sp.bayar, status: "" },
    { label: "Perlu verifikasi", href: "/admin/pesanan?bayar=menunggu_verifikasi", n: Number(jumlah?.verifikasi ?? 0), aktif: hanyaFilterCepat && sp.bayar === "menunggu_verifikasi" && !sp.status, status: "menunggu_verifikasi" },
    { label: "Dibayar / disiapkan", href: "/admin/pesanan?status=diproses", n: Number(jumlah?.diproses ?? 0), aktif: hanyaFilterCepat && sp.status === "diproses" && !sp.bayar, status: "dibayar" },
    { label: "Siap diambil", href: "/admin/pesanan?status=siap_diambil", n: Number(jumlah?.siap_diambil ?? 0), aktif: hanyaFilterCepat && sp.status === "siap_diambil" && !sp.bayar, status: "siap_diambil" },
    { label: "Dikirim", href: "/admin/pesanan?status=dikirim", n: Number(jumlah?.dikirim ?? 0), aktif: hanyaFilterCepat && sp.status === "dikirim" && !sp.bayar, status: "dikirim" },
    { label: "Menunggu pembayaran", href: "/admin/pesanan?status=menunggu_pembayaran", n: Number(jumlah?.menunggu_pembayaran ?? 0), aktif: hanyaFilterCepat && sp.status === "menunggu_pembayaran" && !sp.bayar, status: "menunggu_pembayaran" },
    { label: "Selesai", href: "/admin/pesanan?status=selesai", n: Number(jumlah?.selesai ?? 0), aktif: hanyaFilterCepat && sp.status === "selesai" && !sp.bayar, status: "selesai" },
    { label: "Dibatalkan", href: "/admin/pesanan?status=dibatalkan", n: Number(jumlah?.dibatalkan ?? 0), aktif: hanyaFilterCepat && sp.status === "dibatalkan" && !sp.bayar, status: "dibatalkan" },
  ];

  return (
    <div>
      <h1 className="h-page">Daftar pesanan</h1>

      <nav aria-label="Filter cepat status pesanan" className="baris-tab -mx-1 mt-4 flex gap-2 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:gap-1.5 sm:overflow-visible">
        {cepat.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            aria-current={c.aktif ? "page" : undefined}
            className={`chip shrink-0 gap-2 px-3 py-1.5 text-sm ${c.aktif ? "chip-aktif" : ""} ${c.n === 0 && !c.aktif ? "opacity-60" : ""}`}
          >
            {c.label}
            <span className={`min-w-6 rounded-full px-1.5 text-center text-xs font-bold tabular-nums ${c.aktif ? "bg-white/20 text-white" : "bg-kayu-100 text-kayu-800"}`}>{c.n}</span>
          </Link>
        ))}
      </nav>

      <form method="get" className="card-pad mt-4 grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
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
            <option value="">Semua</option>
            <option value="pengantaran">Pengantaran</option>
            <option value="pickup">Pickup</option>
          </select>
        </div>
        <div>
          <label htmlFor="dari" className="label">Periode awal</label>
          <PilihTanggal id="dari" name="dari" defaultValue={dari} />
        </div>
        <div>
          <label htmlFor="sampai" className="label">Periode akhir</label>
          <PilihTanggal id="sampai" name="sampai" defaultValue={sampai} />
        </div>
        {/* Tombol mengisi kolom terakhir baris kedua, jadi kedua baris sama penuh. */}
        <div className="flex items-end gap-2">
          <Link href="/admin/pesanan" className="btn-outline flex-1">Reset</Link>
          <button type="submit" className="btn-dark flex-[1.6]">Terapkan</button>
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
          <table className="table tabel-hp">
            <thead><tr><th className="2xl:whitespace-nowrap">ID pesanan</th><th>Tanggal</th><th>Pelanggan</th><th>Penerimaan</th><th className="text-right">Total</th><th>Pembayaran</th><th>Status</th><th className="text-right">Aksi</th></tr></thead>
            <tbody>
              {pesanan.map((p) => (
                <tr key={p.id_pesanan}>
                  <td className="font-semibold"><Link href={`/admin/pesanan/${p.id_pesanan}`} className="text-kayu-950 hover:text-madu-600">{p.kode_pesanan}</Link></td>
                  <td className="ujung 2xl:whitespace-nowrap">{formatTanggal(p.tanggal_pesanan)}</td>
                  <td>{p.nama}</td>
                  <td className="ujung">{LABEL_PENGIRIMAN[p.metode_pengiriman]}</td>
                  <td data-label="Total" className="penuh text-right tabular-nums">{formatRupiah(p.total_harga)}</td>
                  <td data-label="Pembayaran" className="penuh"><Badge status={p.status_pembayaran}>{LABEL_STATUS_PEMBAYARAN[p.status_pembayaran]}</Badge></td>
                  <td data-label="Status"><Badge status={p.status_pesanan}>{LABEL_STATUS_PESANAN[p.status_pesanan]}</Badge></td>
                  <td className="ujung text-right"><Link href={`/admin/pesanan/${p.id_pesanan}`} className="btn-outline btn-sm">Detail</Link></td>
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
