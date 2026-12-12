import { getSession } from "@/lib/auth";
import { getLaporan, periodeValid } from "@/lib/laporan";
import { LABEL_PENGIRIMAN, LABEL_STATUS_PENGIRIMAN, LABEL_STATUS_PESANAN } from "@/lib/pesanan";
import { toDateInput } from "@/lib/format";

// Unduh laporan dalam format CSV (dibuka di Excel). Hanya Superadmin.
function sel(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  // Mencegah formula injection saat dibuka di spreadsheet.
  const aman = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${aman.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  if (!(await getSession("superadmin"))) return new Response("Tidak diizinkan", { status: 401 });
  const url = new URL(req.url);
  const periode = periodeValid(url.searchParams.get("dari") ?? undefined, url.searchParams.get("sampai") ?? undefined);
  if (!periode) return new Response("Periode tidak valid", { status: 400 });
  const jenis = url.searchParams.get("jenis") === "pengiriman" ? "pengiriman" : "penjualan";
  const { terkonfirmasi, ringkasan } = await getLaporan(periode.dari, periode.sampai);

  const rows: (string | number | null)[][] =
    jenis === "penjualan"
      ? [
          ["Kode pesanan", "Pelanggan", "Tanggal bayar", "Penjualan produk", "Biaya pengantaran", "Total dibayar", "Status pesanan"],
          ...terkonfirmasi.map((r) => [
            r.kode_pesanan,
            r.nama,
            toDateInput(r.tanggal_bayar),
            r.total_harga - r.biaya_pengiriman,
            r.biaya_pengiriman,
            r.total_harga,
            LABEL_STATUS_PESANAN[r.status_pesanan],
          ]),
          ["TOTAL", "", "", ringkasan.penjualanProduk, ringkasan.totalOngkir, ringkasan.totalDibayar, ""],
        ]
      : [
          ["Kode pesanan", "Jenis", "Layanan", "Alamat", "Biaya", "Tanggal kirim", "Tanggal diambil", "No. resi", "Status"],
          ...terkonfirmasi.map((r) => [
            r.kode_pesanan,
            LABEL_PENGIRIMAN[r.metode_pengiriman],
            r.layanan_pengiriman,
            r.alamat_pengiriman,
            r.biaya_pengiriman,
            toDateInput(r.tanggal_kirim),
            toDateInput(r.tanggal_diambil),
            r.no_resi,
            LABEL_STATUS_PENGIRIMAN[r.status_pengiriman],
          ]),
        ];

  const csv = "﻿" + rows.map((r) => r.map(sel).join(";")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-${jenis}-${periode.dari}_${periode.sampai}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
