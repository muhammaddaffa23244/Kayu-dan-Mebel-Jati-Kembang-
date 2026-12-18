import { queryOne } from "@/lib/db";
import { terapkanHasilPembayaran, verifyMidtransNotification } from "@/lib/payment";

/*
 * Notifikasi status transaksi dari payment gateway (Midtrans HTTP Notification).
 * URL ini didaftarkan di dashboard Midtrans: https://<domain>/api/pembayaran/notifikasi
 * Status hanya diterapkan bila signature_key valid dan nominal sesuai tagihan.
 */
export async function POST(req: Request) {
  let body: Record<string, string | undefined>;
  try {
    body = (await req.json()) as Record<string, string | undefined>;
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }

  const hasil = verifyMidtransNotification(body);
  if (!hasil) return Response.json({ ok: false, message: "signature tidak valid" }, { status: 401 });

  const pembayaran = await queryOne<{ id_pesanan: number; jumlah_pembayaran: number }>(
    "SELECT id_pesanan, jumlah_pembayaran FROM pembayaran WHERE referensi_trx = ?",
    [body.order_id ?? ""],
  );
  if (!pembayaran) return Response.json({ ok: true, message: "transaksi tidak dikenal" });

  if (hasil.status !== "menunggu") {
    if (hasil.status === "lunas" && Math.round(hasil.grossAmount ?? 0) !== Math.round(pembayaran.jumlah_pembayaran)) {
      return Response.json({ ok: false, message: "nominal tidak sesuai" }, { status: 400 });
    }
    await terapkanHasilPembayaran(pembayaran.id_pesanan, hasil.status, body.order_id, hasil.grossAmount);
  }
  return Response.json({ ok: true });
}
