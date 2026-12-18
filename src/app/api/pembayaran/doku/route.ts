import { queryOne } from "@/lib/db";
import { getDokuStatus, terapkanHasilPembayaran, verifyDokuNotification } from "@/lib/payment";

/*
 * HTTP Notification dari DOKU Checkout.
 * Alamat ini dikirim per transaksi (additional_info.override_notification_url), jadi tidak
 * perlu diisi satu per satu di dashboard DOKU: https://<domain>/api/pembayaran/doku
 * Status hanya diterapkan bila Signature valid (HMAC-SHA256 dengan Secret Key) dan
 * nominal sama dengan tagihan.
 */
export const dynamic = "force-dynamic";

type BarisPembayaran = { id_pesanan: number; jumlah_pembayaran: number };

/** Pengecekan alamat (mis. saat menyimpan Notify URL di dashboard DOKU). */
export function GET() {
  return Response.json({ ok: true, message: "endpoint notifikasi DOKU aktif" });
}

export async function POST(req: Request) {
  // Permintaan tanpa header Signature bukan notifikasi pembayaran (mis. tes alamat dari dashboard):
  // jawab aktif tanpa mengubah data apa pun.
  if (!req.headers.get("signature")) {
    return Response.json({ ok: true, message: "endpoint notifikasi DOKU aktif" });
  }
  // Body mentah dipakai apa adanya: Digest pada Signature dihitung dari byte yang dikirim DOKU.
  const raw = await req.text();
  const hasil = verifyDokuNotification(req.headers, raw);
  if (!hasil) return Response.json({ ok: false, message: "signature tidak valid" }, { status: 401 });

  let pembayaran = await queryOne<BarisPembayaran>(
    "SELECT id_pesanan, jumlah_pembayaran FROM pembayaran WHERE referensi_trx = ?",
    [hasil.invoice],
  );
  // Pembeli bisa membuat tagihan baru (mis. ganti metode) sebelum tagihan lama dibayar.
  // Nomor transaksi berbentuk <kode_pesanan>-<waktu>, jadi pembayaran lama yang berhasil
  // tetap dikenali dari kode pesanannya.
  if (!pembayaran && hasil.status === "lunas") {
    const kode = hasil.invoice.replace(/-\d+$/, "");
    pembayaran = await queryOne<BarisPembayaran>(
      `SELECT pb.id_pesanan, pb.jumlah_pembayaran FROM pembayaran pb
       JOIN pesanan p ON p.id_pesanan = pb.id_pesanan WHERE p.kode_pesanan = ?`,
      [kode],
    );
  }
  if (!pembayaran) return Response.json({ ok: true, message: "transaksi tidak dikenal" });

  if (hasil.status !== "menunggu") {
    let nominal = hasil.grossAmount;
    if (hasil.status === "lunas" && nominal === null) {
      // Notifikasi tanpa nominal: tanyakan langsung ke DOKU, jangan ditolak (DOKU akan terus mengulang).
      const cek = await getDokuStatus(hasil.invoice);
      if (!cek || cek.status !== "lunas") return Response.json({ ok: true, message: "menunggu konfirmasi status" });
      nominal = cek.grossAmount;
    }
    if (hasil.status === "lunas" && Math.round(nominal ?? 0) !== Math.round(pembayaran.jumlah_pembayaran)) {
      return Response.json({ ok: false, message: "nominal tidak sesuai" }, { status: 400 });
    }
    await terapkanHasilPembayaran(pembayaran.id_pesanan, hasil.status, hasil.invoice, nominal);
  }
  return Response.json({ ok: true });
}
