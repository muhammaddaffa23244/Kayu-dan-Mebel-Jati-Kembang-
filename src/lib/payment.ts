import "server-only";
import crypto from "node:crypto";
import { execute, queryOne } from "./db";
import type { MetodePembayaran } from "./pesanan";

/*
 * Payment gateway (Batasan Masalah no. 2, Wireframe P09).
 * Penyedia pembayaran belum ditentukan di proposal, sehingga disediakan dua mode:
 *  - "simulasi" (default): untuk uji coba/Black Box Testing tanpa transaksi nyata.
 *    Halaman pembayaran menampilkan tombol simulasi berhasil/gagal.
 *  - "midtrans": integrasi Midtrans Snap (QRIS, Virtual Account, E-Wallet) dengan
 *    notifikasi status ke /api/pembayaran/notifikasi.
 * Transfer manual ditangani terpisah: pelanggan mengunggah bukti, Admin memverifikasi.
 */

export type PaymentMode = "simulasi" | "midtrans";

export function paymentMode(): PaymentMode {
  return process.env.PAYMENT_MODE === "midtrans" && process.env.MIDTRANS_SERVER_KEY ? "midtrans" : "simulasi";
}

const isProd = () => process.env.MIDTRANS_IS_PRODUCTION === "true";
const snapUrl = () =>
  isProd() ? "https://app.midtrans.com/snap/v1/transactions" : "https://app.sandbox.midtrans.com/snap/v1/transactions";
const apiBase = () => (isProd() ? "https://api.midtrans.com/v2" : "https://api.sandbox.midtrans.com/v2");
const authHeader = () => "Basic " + Buffer.from(`${process.env.MIDTRANS_SERVER_KEY}:`).toString("base64");

const ENABLED: Record<Exclude<MetodePembayaran, "transfer_manual">, string[]> = {
  qris: ["other_qris"],
  virtual_account: ["bca_va", "bni_va", "bri_va", "permata_va", "echannel", "cimb_va", "other_va"],
  e_wallet: ["gopay", "shopeepay"],
};

export async function createMidtransTransaction(input: {
  orderId: string;
  grossAmount: number;
  metode: Exclude<MetodePembayaran, "transfer_manual">;
  items: { id: string; name: string; price: number; quantity: number }[];
  customer: { nama: string; email: string; no_hp: string };
  finishUrl: string;
}): Promise<{ redirectUrl: string } | { error: string }> {
  try {
    const res = await fetch(snapUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: authHeader() },
      body: JSON.stringify({
        transaction_details: { order_id: input.orderId, gross_amount: Math.round(input.grossAmount) },
        item_details: input.items.map((i) => ({ ...i, price: Math.round(i.price), name: i.name.slice(0, 50) })),
        customer_details: { first_name: input.customer.nama, email: input.customer.email, phone: input.customer.no_hp },
        enabled_payments: ENABLED[input.metode],
        callbacks: { finish: input.finishUrl },
      }),
      cache: "no-store",
    });
    const data = (await res.json()) as { redirect_url?: string; error_messages?: string[] };
    if (!res.ok || !data.redirect_url) {
      return { error: data.error_messages?.join(", ") || `Payment gateway menolak permintaan (${res.status}).` };
    }
    return { redirectUrl: data.redirect_url };
  } catch {
    return { error: "Tidak dapat terhubung ke payment gateway. Coba lagi." };
  }
}

export type GatewayStatus = { status: "lunas" | "gagal" | "menunggu"; grossAmount: number | null };

function mapStatus(transactionStatus?: string, fraudStatus?: string): GatewayStatus["status"] {
  if (transactionStatus === "settlement") return "lunas";
  if (transactionStatus === "capture") return fraudStatus === "accept" || !fraudStatus ? "lunas" : "menunggu";
  if (["deny", "cancel", "expire", "failure"].includes(transactionStatus ?? "")) return "gagal";
  return "menunggu";
}

export async function getMidtransStatus(orderId: string): Promise<GatewayStatus | null> {
  try {
    const res = await fetch(`${apiBase()}/${encodeURIComponent(orderId)}/status`, {
      headers: { Accept: "application/json", Authorization: authHeader() },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const d = (await res.json()) as { transaction_status?: string; fraud_status?: string; gross_amount?: string };
    return { status: mapStatus(d.transaction_status, d.fraud_status), grossAmount: d.gross_amount ? Number(d.gross_amount) : null };
  } catch {
    return null;
  }
}

/** Memverifikasi notifikasi HTTP dari Midtrans (signature_key = SHA512(order_id+status_code+gross_amount+server_key)). */
export function verifyMidtransNotification(body: Record<string, string | undefined>): GatewayStatus | null {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key || !body.order_id || !body.status_code || !body.gross_amount || !body.signature_key) return null;
  const expected = crypto
    .createHash("sha512")
    .update(body.order_id + body.status_code + body.gross_amount + key)
    .digest("hex");
  if (expected.length !== body.signature_key.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(body.signature_key))) return null;
  return { status: mapStatus(body.transaction_status, body.fraud_status), grossAmount: Number(body.gross_amount) };
}

/**
 * Menerapkan hasil pembayaran ke basis data (idempoten).
 * Lunas → pembayaran.status = lunas, pesanan.status = dibayar.
 * Gagal → pembayaran.status = gagal (pelanggan dapat memilih metode lain).
 */
export async function terapkanHasilPembayaran(
  idPesanan: number,
  hasil: "lunas" | "gagal",
  referensi?: string,
): Promise<void> {
  const row = await queryOne<{ status_pembayaran: string; status_pesanan: string }>(
    `SELECT pb.status_pembayaran, p.status_pesanan FROM pembayaran pb JOIN pesanan p ON p.id_pesanan = pb.id_pesanan
     WHERE pb.id_pesanan = ?`,
    [idPesanan],
  );
  if (!row || row.status_pembayaran === "lunas" || row.status_pesanan === "dibatalkan") return;

  if (hasil === "lunas") {
    await execute(
      `UPDATE pembayaran SET status_pembayaran = 'lunas', tanggal_bayar = NOW(),
       referensi_trx = COALESCE(?, referensi_trx) WHERE id_pesanan = ?`,
      [referensi ?? null, idPesanan],
    );
    await execute(
      "UPDATE pesanan SET status_pesanan = 'dibayar' WHERE id_pesanan = ? AND status_pesanan = 'menunggu_pembayaran'",
      [idPesanan],
    );
  } else {
    await execute("UPDATE pembayaran SET status_pembayaran = 'gagal' WHERE id_pesanan = ?", [idPesanan]);
  }
}
