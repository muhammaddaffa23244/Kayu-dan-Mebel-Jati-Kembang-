import "server-only";
import crypto from "node:crypto";
import { execute, queryOne } from "./db";
import type { MetodePembayaran } from "./pesanan";
import { siteUrl } from "./seo";

/** Nilai env DOKU tanpa spasi/baris baru di tepi (sering ikut saat menempel kunci di dashboard Vercel). */
function dokuEnv(nama: string): string {
  return (process.env[nama] ?? "").trim();
}

/*
 * Payment gateway (Batasan Masalah no. 2, Wireframe P09).
 * Mode dipilih lewat PAYMENT_MODE:
 *  - "simulasi" (default): untuk uji coba/Black Box Testing tanpa transaksi nyata.
 *    Halaman pembayaran menampilkan tombol simulasi berhasil/gagal.
 *  - "doku": DOKU Checkout (QRIS, Virtual Account, E-Wallet). Pembeli diarahkan ke
 *    halaman bayar DOKU; status lunas dikirim DOKU ke /api/pembayaran/doku.
 *  - "midtrans": Midtrans Snap, notifikasi ke /api/pembayaran/notifikasi (cadangan).
 * Transfer manual ditangani terpisah: pelanggan mengunggah bukti, Admin memverifikasi.
 */

export type PaymentMode = "simulasi" | "midtrans" | "doku";

export function paymentMode(): PaymentMode {
  // Gateway yang dipilih tetap dipakai walau kuncinya hilang: pembuatan tagihan lalu gagal dengan
  // pesan jelas. Jatuh diam-diam ke "simulasi" berbahaya karena pembeli bisa menandai lunas sendiri.
  const m = process.env.PAYMENT_MODE;
  if (m === "doku" || m === "midtrans") return m;
  return "simulasi";
}

/** Kunci payment gateway yang dipilih sudah lengkap di environment. */
export function kunciGatewayLengkap(): boolean {
  const m = paymentMode();
  if (m === "doku") return Boolean(dokuEnv("DOKU_CLIENT_ID") && dokuEnv("DOKU_SECRET_KEY"));
  if (m === "midtrans") return Boolean(process.env.MIDTRANS_SERVER_KEY);
  return true;
}

const GATEWAY_BELUM_SIAP = "Pembayaran online sedang tidak bisa dipakai. Coba beberapa menit lagi, atau hubungi kami.";

/** Lama tagihan QRIS/VA/E-Wallet boleh dibayar sejak dibuat: 1 hari. */
export const BATAS_BAYAR_MENIT = 24 * 60;

/** true bila pembayaran QRIS/VA/E-Wallet diproses payment gateway sungguhan (DOKU atau Midtrans). */
export const gatewayAktif = () => paymentMode() !== "simulasi";

/**
 * Tagihan QRIS/VA/E-Wallet yang masih bisa dibayar: sudah dibuat di payment gateway,
 * belum lunas/gagal, dan batas bayarnya belum lewat. Selama terbuka, halaman pembayaran
 * menampilkan tagihan itu (bukan pilihan metode) dan pesanan belum boleh dibatalkan.
 */
export function tagihanTerbuka(p: {
  status_pembayaran: string;
  metode_pembayaran: string | null;
  referensi_trx: string | null;
  batas_bayar?: Date | string | null;
}): boolean {
  if (!gatewayAktif() || p.status_pembayaran !== "menunggu" || !p.referensi_trx || p.metode_pembayaran === "transfer_manual") {
    return false;
  }
  const batas = batasBayar(p);
  return batas === null || batas.getTime() > Date.now();
}

/** Batas bayar tersimpan; untuk tagihan lama (sebelum kolom ada) dihitung dari waktu di nomor transaksinya + 60 menit. */
export function batasBayar(p: { referensi_trx: string | null; batas_bayar?: Date | string | null }): Date | null {
  if (p.batas_bayar) return new Date(p.batas_bayar);
  const ts = p.referensi_trx?.match(/-(\d{13})$/)?.[1];
  return ts ? new Date(Number(ts) + 60 * 60_000) : null;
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

export type InputTransaksi = {
  orderId: string;
  grossAmount: number;
  metode: Exclude<MetodePembayaran, "transfer_manual">;
  items: { id: string; name: string; price: number; quantity: number }[];
  customer: { nama: string; email: string; no_hp: string };
  finishUrl: string;
};
type HasilTransaksi = { redirectUrl: string } | { error: string };

/** Membuat transaksi di payment gateway yang aktif dan mengembalikan alamat halaman bayarnya. */
export function createGatewayTransaction(input: InputTransaksi): Promise<HasilTransaksi> {
  return paymentMode() === "doku" ? createDokuPayment(input) : createMidtransTransaction(input);
}

/** Menanyakan status transaksi ke payment gateway yang aktif. */
export function getGatewayStatus(orderId: string): Promise<GatewayStatus | null> {
  return paymentMode() === "doku" ? getDokuStatus(orderId) : getMidtransStatus(orderId);
}

export async function createMidtransTransaction(input: InputTransaksi): Promise<HasilTransaksi> {
  if (!process.env.MIDTRANS_SERVER_KEY) return { error: GATEWAY_BELUM_SIAP };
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
        expiry: { unit: "minute", duration: BATAS_BAYAR_MENIT },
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
  if (!process.env.MIDTRANS_SERVER_KEY) return null;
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

// ---------------------------------------------------------------------------
// DOKU Checkout (non-SNAP). Dokumentasi: developers.doku.com/accept-payments/doku-checkout
// Setiap permintaan ditandatangani HMAC-SHA256 dengan Secret Key:
//   Client-Id, Request-Id, Request-Timestamp, Request-Target, Digest (SHA-256 body, khusus POST)
// ---------------------------------------------------------------------------
export const DOKU_NOTIFIKASI_PATH = "/api/pembayaran/doku";

const dokuBase = () => (dokuEnv("DOKU_IS_PRODUCTION").toLowerCase() === "true" ? "https://api.doku.com" : "https://api-sandbox.doku.com");

const METODE_DOKU: Record<Exclude<MetodePembayaran, "transfer_manual">, string[]> = {
  qris: ["QRIS"],
  virtual_account: [
    "VIRTUAL_ACCOUNT_BCA",
    "VIRTUAL_ACCOUNT_BANK_MANDIRI",
    "VIRTUAL_ACCOUNT_BRI",
    "VIRTUAL_ACCOUNT_BNI",
    "VIRTUAL_ACCOUNT_BANK_PERMATA",
    "VIRTUAL_ACCOUNT_BANK_CIMB",
    "VIRTUAL_ACCOUNT_DOKU",
  ],
  e_wallet: ["EMONEY_SHOPEE_PAY", "EMONEY_OVO", "EMONEY_DANA", "EMONEY_LINKAJA", "EMONEY_DOKU"],
};

/** Format waktu yang diminta DOKU: ISO 8601 UTC tanpa milidetik, mis. 2026-12-17T08:45:42Z. */
const waktuDoku = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

export function tandaTanganDoku(p: { clientId: string; requestId: string; timestamp: string; target: string; body?: string }): string {
  let komponen = `Client-Id:${p.clientId}\nRequest-Id:${p.requestId}\nRequest-Timestamp:${p.timestamp}\nRequest-Target:${p.target}`;
  if (p.body !== undefined) komponen += `\nDigest:${crypto.createHash("sha256").update(p.body, "utf8").digest("base64")}`;
  return "HMACSHA256=" + crypto.createHmac("sha256", dokuEnv("DOKU_SECRET_KEY") ?? "").update(komponen).digest("base64");
}

function headerDoku(target: string, body?: string): Record<string, string> {
  const clientId = dokuEnv("DOKU_CLIENT_ID") ?? "";
  const requestId = crypto.randomUUID();
  const timestamp = waktuDoku();
  return {
    "Client-Id": clientId,
    "Request-Id": requestId,
    "Request-Timestamp": timestamp,
    Signature: tandaTanganDoku({ clientId, requestId, timestamp, target, body }),
  };
}

/** Nomor HP ke format DOKU: 62xxxxxxxxxx (tanpa +, maks. 16 digit). */
function hpDoku(noHp: string): string | undefined {
  let d = (noHp || "").replace(/\D/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  return d.length >= 8 ? d.slice(0, 16) : undefined;
}

function statusDoku(status?: string): GatewayStatus["status"] {
  if (status === "SUCCESS") return "lunas";
  // FAILED/TIMEOUT belum final (pembeli masih bisa mencoba lagi di halaman DOKU); EXPIRED final.
  if (status === "EXPIRED") return "gagal";
  return "menunggu";
}

export async function createDokuPayment(input: InputTransaksi): Promise<HasilTransaksi> {
  if (!dokuEnv("DOKU_CLIENT_ID") || !dokuEnv("DOKU_SECRET_KEY")) return { error: GATEWAY_BELUM_SIAP };
  const amount = Math.round(input.grossAmount);
  const lineItems = input.items.map((i) => ({
    id: i.id.slice(0, 50),
    name: i.name.slice(0, 255),
    quantity: i.quantity,
    price: Math.round(i.price),
  }));
  const totalItem = lineItems.reduce((n, i) => n + i.price * i.quantity, 0);
  const situs = siteUrl();
  const body = JSON.stringify({
    order: {
      amount,
      invoice_number: input.orderId,
      currency: "IDR",
      auto_redirect: true,
      callback_url: input.finishUrl,
      callback_url_result: input.finishUrl,
      // DOKU mensyaratkan jumlah harga x kuantitas sama dengan order.amount.
      ...(totalItem === amount ? { line_items: lineItems } : {}),
    },
    payment: { payment_due_date: BATAS_BAYAR_MENIT, payment_method_types: METODE_DOKU[input.metode] },
    customer: {
      name: input.customer.nama.slice(0, 255),
      email: input.customer.email.slice(0, 128),
      ...(hpDoku(input.customer.no_hp) ? { phone: hpDoku(input.customer.no_hp) } : {}),
    },
    // Alamat notifikasi dikirim per transaksi, jadi tidak perlu diatur per metode di dashboard DOKU.
    ...(situs.startsWith("https://") ? { additional_info: { override_notification_url: situs + DOKU_NOTIFIKASI_PATH } } : {}),
  });
  try {
    const res = await fetch(dokuBase() + "/checkout/v1/payment", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headerDoku("/checkout/v1/payment", body) },
      body,
      cache: "no-store",
    });
    const data = (await res.json().catch(() => null)) as {
      response?: { payment?: { url?: string } };
      message?: string[];
      error_messages?: string[];
      error?: { message?: string };
    } | null;
    const url = data?.response?.payment?.url;
    if (!res.ok || !url) {
      const pesan = [...(data?.message ?? []), ...(data?.error_messages ?? [])].join(", ") || data?.error?.message || "";
      if (/CHANNEL IS INACTIVE/i.test(pesan)) {
        return { error: "Metode pembayaran ini sedang tidak tersedia. Pilih metode lain, ya." };
      }
      return { error: pesan ? `Payment gateway menolak permintaan: ${pesan}` : `Payment gateway menolak permintaan (${res.status}).` };
    }
    return { redirectUrl: url };
  } catch {
    return { error: "Tidak dapat terhubung ke payment gateway. Coba lagi." };
  }
}

export async function getDokuStatus(invoice: string): Promise<GatewayStatus | null> {
  if (!dokuEnv("DOKU_CLIENT_ID") || !dokuEnv("DOKU_SECRET_KEY")) return null;
  const target = `/orders/v1/status/${encodeURIComponent(invoice)}`;
  try {
    const res = await fetch(dokuBase() + target, { headers: headerDoku(target), cache: "no-store" });
    if (!res.ok) return null;
    const d = (await res.json()) as { order?: { amount?: number | string }; transaction?: { status?: string } };
    return {
      status: statusDoku(d.transaction?.status),
      grossAmount: d.order?.amount !== undefined ? Number(d.order.amount) : null,
    };
  } catch {
    return null;
  }
}

/**
 * Memverifikasi HTTP Notification DOKU. Signature dihitung ulang dari header DOKU,
 * path URL notifikasi, dan Digest body mentah; harus sama persis dengan header Signature.
 */
export function verifyDokuNotification(
  headers: Headers,
  rawBody: string,
): (GatewayStatus & { invoice: string }) | null {
  const clientId = headers.get("client-id");
  const requestId = headers.get("request-id");
  const timestamp = headers.get("request-timestamp");
  const signature = headers.get("signature");
  if (!dokuEnv("DOKU_SECRET_KEY") || !clientId || !requestId || !timestamp || !signature) return null;
  if (clientId !== dokuEnv("DOKU_CLIENT_ID")) return null;
  const expected = tandaTanganDoku({ clientId, requestId, timestamp, target: DOKU_NOTIFIKASI_PATH, body: rawBody });
  if (expected.length !== signature.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null;
  let body: { order?: { invoice_number?: string; amount?: number | string }; transaction?: { status?: string } };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return null;
  }
  if (!body.order?.invoice_number) return null;
  return {
    invoice: body.order.invoice_number,
    status: statusDoku(body.transaction?.status),
    grossAmount: body.order.amount !== undefined ? Number(body.order.amount) : null,
  };
}

/**
 * Menerapkan hasil pembayaran ke basis data (idempoten, aman untuk notifikasi yang datang bersamaan).
 * Lunas → pembayaran.status = lunas, pesanan.status = dibayar. Status lunas tidak pernah ditimpa.
 * Gagal → pembayaran.status = gagal (pelanggan dapat memilih metode lain), hanya untuk tagihan yang
 * sedang berlaku dan belum lunas.
 * Uang yang masuk tetapi tidak dapat dipakai (pesanan sudah lunas lewat tagihan lain, atau pesanan
 * sudah dibatalkan) dicatat di pembayaran_bermasalah agar Admin dapat mengembalikan dananya.
 */
export async function terapkanHasilPembayaran(
  idPesanan: number,
  hasil: "lunas" | "gagal",
  referensi?: string,
  jumlah?: number | null,
): Promise<void> {
  const row = await queryOne<{
    status_pembayaran: string;
    status_pesanan: string;
    referensi_trx: string | null;
    jumlah_pembayaran: number;
  }>(
    `SELECT pb.status_pembayaran, p.status_pesanan, pb.referensi_trx, pb.jumlah_pembayaran
     FROM pembayaran pb JOIN pesanan p ON p.id_pesanan = pb.id_pesanan WHERE pb.id_pesanan = ?`,
    [idPesanan],
  );
  if (!row) return;
  const ref = referensi ?? row.referensi_trx;
  const nominal = jumlah ?? row.jumlah_pembayaran;

  if (hasil === "gagal") {
    if (row.status_pesanan === "dibatalkan") return;
    // Tagihan lama yang kedaluwarsa tidak boleh menggagalkan tagihan baru yang masih berlaku.
    await execute(
      `UPDATE pembayaran SET status_pembayaran = 'gagal'
       WHERE id_pesanan = ? AND status_pembayaran <> 'lunas'${referensi ? " AND referensi_trx = ?" : ""}`,
      referensi ? [idPesanan, referensi] : [idPesanan],
    );
    return;
  }

  if (row.status_pesanan === "dibatalkan") {
    await catatPembayaranBermasalah(idPesanan, ref, nominal, "pesanan_dibatalkan");
    return;
  }
  const res = await execute(
    `UPDATE pembayaran SET status_pembayaran = 'lunas', tanggal_bayar = NOW(),
     referensi_trx = COALESCE(?, referensi_trx) WHERE id_pesanan = ? AND status_pembayaran <> 'lunas'`,
    [referensi ?? null, idPesanan],
  );
  if (res.affectedRows === 0) {
    // Sudah lunas. Notifikasi ulang untuk tagihan yang sama diabaikan; tagihan lain berarti dibayar dua kali.
    const kini = await queryOne<{ referensi_trx: string | null }>("SELECT referensi_trx FROM pembayaran WHERE id_pesanan = ?", [
      idPesanan,
    ]);
    if (ref && kini?.referensi_trx && ref !== kini.referensi_trx) {
      await catatPembayaranBermasalah(idPesanan, ref, nominal, "ganda");
    }
    return;
  }
  await execute(
    "UPDATE pesanan SET status_pesanan = 'dibayar' WHERE id_pesanan = ? AND status_pesanan = 'menunggu_pembayaran'",
    [idPesanan],
  );
}

async function catatPembayaranBermasalah(
  idPesanan: number,
  referensi: string | null,
  jumlah: number,
  alasan: "ganda" | "pesanan_dibatalkan",
): Promise<void> {
  if (!referensi) return;
  await execute(
    `INSERT INTO pembayaran_bermasalah (id_pesanan, referensi_trx, jumlah, alasan) VALUES (?, ?, ?, ?)
     ON CONFLICT (referensi_trx) DO NOTHING`,
    [idPesanan, referensi, Math.round(jumlah), alasan],
  );
}
