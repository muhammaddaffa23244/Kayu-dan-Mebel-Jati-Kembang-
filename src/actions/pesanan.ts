"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { execute, isDuplicateError, query, queryOne, transaction } from "@/lib/db";
import { getPengaturan } from "@/lib/data";
import { type FormState, int, isEmail, isKodePos, isPhone, str } from "@/lib/form";
import { kirimNotif } from "@/lib/notif-server";
import { kodePesanan, LABEL_METODE_PEMBAYARAN, type MetodePembayaran } from "@/lib/pesanan";
import { createMidtransTransaction, getMidtransStatus, paymentMode, terapkanHasilPembayaran } from "@/lib/payment";
import { siteUrl } from "@/lib/seo";
import { isUploadedFile, saveUpload } from "@/lib/upload";

type ItemKeranjang = { id_produk: number; nama_produk: string; jumlah: number; harga: number };

// ---------------------------------------------------------------------------
// Checkout: Activity Diagram 3, Sequence Diagram 3.16, Wireframe P07 / P08
// ---------------------------------------------------------------------------
export async function buatPesanan(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/checkout");
  const metode = str(fd, "metode");
  if (metode !== "pengantaran" && metode !== "pickup") return { error: "Pilih metode penerimaan: pengantaran atau pickup." };

  const items = await query<ItemKeranjang>(
    `SELECT p.id_produk, p.nama_produk, dk.jumlah, p.harga
     FROM keranjang k JOIN detail_keranjang dk ON dk.id_keranjang = k.id_keranjang
     JOIN produk p ON p.id_produk = dk.id_produk WHERE k.id_user = ?`,
    [user.id],
  );
  if (items.length === 0) return { error: "Keranjang Anda kosong." };
  const subtotal = items.reduce((s, i) => s + i.jumlah * i.harga, 0);

  let pengiriman: {
    layanan: string | null;
    nama: string | null;
    hp: string | null;
    alamat: string | null;
    kodePos: string | null;
    biaya: number;
    estimasi: string | null;
  };

  if (metode === "pengantaran") {
    const nama = str(fd, "nama_penerima");
    const hp = str(fd, "no_hp_penerima");
    const alamat = str(fd, "alamat");
    const kodePos = str(fd, "kode_pos");
    if (fd.get("alamat_mode") === "tersimpan" && (!nama || !hp || !alamat || !kodePos)) {
      return { error: "Alamat tersimpan belum lengkap. Pilih \"Alamat baru\" atau lengkapi data di Akun saya." };
    }
    if (!nama) return { error: "Nama penerima wajib diisi.", field: "nama_penerima" };
    if (!hp) return { error: "Nomor HP penerima wajib diisi.", field: "no_hp_penerima" };
    if (!isPhone(hp)) return { error: "Nomor HP penerima tidak valid. Contoh: 081234567890.", field: "no_hp_penerima" };
    if (!alamat) return { error: "Alamat pengantaran wajib diisi.", field: "alamat" };
    if (!kodePos) return { error: "Kode pos wajib diisi.", field: "kode_pos" };
    if (!isKodePos(kodePos)) return { error: "Kode pos harus 5 digit angka.", field: "kode_pos" };
    const layanan = await queryOne<{ nama_layanan: string; biaya: number; estimasi: string | null }>(
      "SELECT nama_layanan, biaya, estimasi FROM layanan_pengantaran WHERE id_layanan = ? AND aktif = 1",
      [int(fd, "id_layanan")],
    );
    if (!layanan) return { error: "Pilih layanan pengantaran.", field: "id_layanan" };
    pengiriman = { layanan: layanan.nama_layanan, nama, hp, alamat, kodePos, biaya: layanan.biaya, estimasi: layanan.estimasi };
  } else {
    if (fd.get("setuju_pickup") !== "on") return { error: "Centang persetujuan pickup di lokasi Jati Kembang.", field: "setuju_pickup" };
    const p = await queryOne<{ no_hp: string }>(`SELECT no_hp FROM "user" WHERE id_user = ?`, [user.id]);
    pengiriman = { layanan: null, nama: user.nama, hp: p?.no_hp ?? null, alamat: null, kodePos: null, biaya: 0, estimasi: null };
  }

  const total = subtotal + pengiriman.biaya;
  const kode = await transaction(async (tx) => {
    const res = await tx.execute(
      "INSERT INTO pesanan (id_user, total_harga, metode_pengiriman, status_pesanan) VALUES (?,?,?, 'menunggu_pembayaran') RETURNING id_pesanan",
      [user.id, total, metode],
    );
    const idPesanan = res.insertId;
    const kode = kodePesanan(idPesanan);
    await tx.execute("UPDATE pesanan SET kode_pesanan = ? WHERE id_pesanan = ?", [kode, idPesanan]);
    for (const i of items) {
      await tx.execute(
        "INSERT INTO detail_pesanan (id_pesanan, id_produk, jumlah, harga, subtotal) VALUES (?,?,?,?,?)",
        [idPesanan, i.id_produk, i.jumlah, i.harga, i.jumlah * i.harga],
      );
    }
    await tx.execute(
      `INSERT INTO pengiriman (id_pesanan, jenis_pengiriman, layanan_pengiriman, nama_penerima, no_hp_penerima,
        alamat_pengiriman, kode_pos, biaya_pengiriman, estimasi_pengiriman, status_pengiriman)
       VALUES (?,?,?,?,?,?,?,?,?, 'menunggu')`,
      [idPesanan, metode, pengiriman.layanan, pengiriman.nama, pengiriman.hp, pengiriman.alamat, pengiriman.kodePos, pengiriman.biaya, pengiriman.estimasi],
    );
    await tx.execute(
      "INSERT INTO pembayaran (id_pesanan, jumlah_pembayaran, status_pembayaran) VALUES (?,?, 'menunggu')",
      [idPesanan, total],
    );
    await tx.execute(
      "DELETE FROM detail_keranjang dk USING keranjang k WHERE k.id_keranjang = dk.id_keranjang AND k.id_user = ?",
      [user.id],
    );
    await tx.execute("UPDATE keranjang SET total_harga = 0 WHERE id_user = ?", [user.id]);
    return kode;
  });

  revalidatePath("/", "layout");
  await kirimNotif({ nada: "sukses", judul: `Pesanan ${kode} berhasil dibuat`, pesan: "Pilih metode pembayaran untuk menyelesaikan pesanan Anda." });
  redirect(`/pembayaran/${kode}`);
}

// ---------------------------------------------------------------------------
// Pembayaran: Wireframe P09, Sequence Diagram 3.16 (alt berhasil / gagal)
// ---------------------------------------------------------------------------
type PesananMilik = {
  id_pesanan: number;
  kode_pesanan: string;
  status_pesanan: string;
  total_harga: number;
  status_pembayaran: string;
  metode_pembayaran: MetodePembayaran | null;
  referensi_trx: string | null;
  jumlah_pembayaran: number;
};

async function pesananMilik(kode: string, idUser: number): Promise<PesananMilik | null> {
  return queryOne<PesananMilik>(
    `SELECT p.id_pesanan, p.kode_pesanan, p.status_pesanan, p.total_harga,
            pb.status_pembayaran, pb.metode_pembayaran, pb.referensi_trx, pb.jumlah_pembayaran
     FROM pesanan p JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan
     WHERE p.kode_pesanan = ? AND p.id_user = ?`,
    [kode, idUser],
  );
}

function dapatDibayar(p: PesananMilik): boolean {
  return p.status_pesanan === "menunggu_pembayaran" && (p.status_pembayaran === "menunggu" || p.status_pembayaran === "gagal");
}

const METODE_VALID: MetodePembayaran[] = ["qris", "virtual_account", "e_wallet", "transfer_manual"];

export async function pilihMetodePembayaran(_prev: FormState, fd: FormData): Promise<FormState> {
  const kode = str(fd, "kode");
  const user = await requireUser(`/pembayaran/${kode}`);
  const metode = str(fd, "metode") as MetodePembayaran;
  if (!METODE_VALID.includes(metode)) return { error: "Pilih salah satu metode pembayaran." };

  const p = await pesananMilik(kode, user.id);
  if (!p) return { error: "Pesanan tidak ditemukan." };
  if (!dapatDibayar(p)) return { error: "Pesanan ini tidak sedang menunggu pembayaran." };

  if (metode === "transfer_manual") {
    const pengaturan = await getPengaturan();
    if (!pengaturan.info_transfer_manual) return { error: "Transfer manual belum tersedia." };
    await execute(
      "UPDATE pembayaran SET metode_pembayaran = 'transfer_manual', status_pembayaran = 'menunggu', bukti_transfer = NULL, referensi_trx = NULL WHERE id_pesanan = ?",
      [p.id_pesanan],
    );
    await kirimNotif({ nada: "sukses", judul: "Transfer manual dipilih", pesan: "Transfer sesuai total tagihan, lalu unggah foto bukti transfer di halaman ini." });
    redirect(`/pembayaran/${kode}`);
  }

  if (paymentMode() === "simulasi") {
    await execute(
      "UPDATE pembayaran SET metode_pembayaran = ?, status_pembayaran = 'menunggu', bukti_transfer = NULL, referensi_trx = NULL WHERE id_pesanan = ?",
      [metode, p.id_pesanan],
    );
    await kirimNotif({ nada: "sukses", judul: `${LABEL_METODE_PEMBAYARAN[metode]} dipilih`, pesan: "Selesaikan pembayaran untuk melanjutkan pesanan." });
    redirect(`/pembayaran/${kode}?simulasi=1`);
  }

  // Midtrans Snap: order_id dibuat unik per percobaan agar dapat membayar ulang setelah gagal.
  const orderId = `${kode}-${Date.now()}`;
  const akun = await queryOne<{ nama: string; email: string; no_hp: string }>(
    `SELECT nama, email, no_hp FROM "user" WHERE id_user = ?`,
    [user.id],
  );
  const items = await query<{ id_produk: number; nama_produk: string; jumlah: number; harga: number }>(
    `SELECT dp.id_produk, pr.nama_produk, dp.jumlah, dp.harga FROM detail_pesanan dp
     JOIN produk pr ON pr.id_produk = dp.id_produk WHERE dp.id_pesanan = ?`,
    [p.id_pesanan],
  );
  const ongkir = await queryOne<{ biaya_pengiriman: number }>("SELECT biaya_pengiriman FROM pengiriman WHERE id_pesanan = ?", [
    p.id_pesanan,
  ]);
  const itemDetails = items.map((i) => ({ id: String(i.id_produk), name: i.nama_produk, price: i.harga, quantity: i.jumlah }));
  if (ongkir && ongkir.biaya_pengiriman > 0) {
    itemDetails.push({ id: "ONGKIR", name: "Biaya pengantaran", price: ongkir.biaya_pengiriman, quantity: 1 });
  }
  const hasil = await createMidtransTransaction({
    orderId,
    grossAmount: p.jumlah_pembayaran,
    metode,
    items: itemDetails,
    customer: akun!,
    finishUrl: `${siteUrl()}/pembayaran/${kode}`,
  });
  if ("error" in hasil) return { error: hasil.error, judul: "Pembayaran belum dapat dibuat", nada: "bahaya" };
  await execute(
    "UPDATE pembayaran SET metode_pembayaran = ?, status_pembayaran = 'menunggu', bukti_transfer = NULL, referensi_trx = ? WHERE id_pesanan = ?",
    [metode, orderId, p.id_pesanan],
  );
  redirect(hasil.redirectUrl);
}

/** Hanya tersedia pada PAYMENT_MODE=simulasi (uji coba alur berhasil/gagal). */
export async function simulasiPembayaran(fd: FormData) {
  const kode = str(fd, "kode");
  const user = await requireUser(`/pembayaran/${kode}`);
  if (paymentMode() !== "simulasi") redirect(`/pembayaran/${kode}`);
  const p = await pesananMilik(kode, user.id);
  if (!p || !dapatDibayar(p) || !p.metode_pembayaran || p.metode_pembayaran === "transfer_manual") {
    redirect(`/pembayaran/${kode}`);
  }
  const berhasil = str(fd, "hasil") === "berhasil";
  await terapkanHasilPembayaran(p.id_pesanan, berhasil ? "lunas" : "gagal", `SIM-${kode}-${Date.now()}`);
  revalidatePath("/", "layout");
  await kirimNotif(
    berhasil
      ? { nada: "sukses", judul: "Pembayaran berhasil", pesan: `Pesanan ${kode} lunas dan segera kami siapkan.` }
      : { nada: "bahaya", judul: "Pembayaran gagal", pesan: "Dana tidak terpotong. Silakan coba lagi atau pilih metode lain." },
  );
  redirect(`/pembayaran/${kode}?${berhasil ? "berhasil=1" : "gagal=1"}`);
}

export async function unggahBuktiTransfer(_prev: FormState, fd: FormData): Promise<FormState> {
  const kode = str(fd, "kode");
  const user = await requireUser(`/pembayaran/${kode}`);
  const p = await pesananMilik(kode, user.id);
  if (!p || !dapatDibayar(p) || p.metode_pembayaran !== "transfer_manual") return { error: "Pesanan tidak dapat dikonfirmasi." };
  const file = fd.get("bukti");
  if (!isUploadedFile(file)) return { error: "Pilih foto atau file bukti transfer terlebih dahulu.", judul: "Bukti transfer belum dipilih", field: "bukti" };
  const saved = await saveUpload(file, "bukti", `bukti-${kode}-${Date.now()}`, true);
  if ("error" in saved) return { error: saved.error, judul: "Bukti transfer tidak dapat diunggah", field: "bukti" };
  await execute(
    "UPDATE pembayaran SET bukti_transfer = ?, status_pembayaran = 'menunggu_verifikasi' WHERE id_pesanan = ?",
    [saved.fileName, p.id_pesanan],
  );
  await kirimNotif({ nada: "sukses", judul: "Bukti transfer terkirim", pesan: "Admin akan memeriksa pembayaran Anda. Status pesanan diperbarui setelah diverifikasi." });
  redirect(`/pembayaran/${kode}`);
}

/** Tombol "Periksa status": menanyakan status transaksi ke Midtrans. */
export async function periksaStatusPembayaran(fd: FormData) {
  const kode = str(fd, "kode");
  const user = await requireUser(`/pembayaran/${kode}`);
  const p = await pesananMilik(kode, user.id);
  if (p && paymentMode() === "midtrans" && p.referensi_trx && p.status_pembayaran === "menunggu") {
    const st = await getMidtransStatus(p.referensi_trx);
    if (st && st.status !== "menunggu" && (st.grossAmount === null || Math.round(st.grossAmount) === Math.round(p.jumlah_pembayaran))) {
      await terapkanHasilPembayaran(p.id_pesanan, st.status === "lunas" ? "lunas" : "gagal");
      revalidatePath("/", "layout");
      await kirimNotif(
        st.status === "lunas"
          ? { nada: "sukses", judul: "Pembayaran berhasil", pesan: `Pesanan ${kode} lunas dan segera kami siapkan.` }
          : { nada: "bahaya", judul: "Pembayaran gagal", pesan: "Transaksi gagal atau kedaluwarsa. Silakan bayar ulang." },
      );
      redirect(`/pembayaran/${kode}?${st.status === "lunas" ? "berhasil=1" : "gagal=1"}`);
    }
  }
  await kirimNotif({ nada: "peringatan", judul: "Pembayaran belum diterima", pesan: "Selesaikan pembayaran terlebih dahulu, lalu periksa status kembali." });
  redirect(`/pembayaran/${kode}?diperiksa=1`);
}

// ---------------------------------------------------------------------------
// Konfirmasi pesanan diterima oleh pelanggan (Wireframe P11: Dikirim → Diterima → Selesai).
// Admin tetap dapat menandai "diterima" dari panel admin bila pelanggan tidak mengonfirmasi.
// ---------------------------------------------------------------------------
export async function konfirmasiDiterima(fd: FormData) {
  const kode = str(fd, "kode");
  const user = await requireUser(`/pesanan-saya?kode=${encodeURIComponent(kode)}`);
  const p = await queryOne<{ id_pesanan: number; status_pesanan: string; metode_pengiriman: string }>(
    "SELECT id_pesanan, status_pesanan, metode_pengiriman FROM pesanan WHERE kode_pesanan = ? AND id_user = ?",
    [kode, user.id],
  );
  if (!p || p.metode_pengiriman !== "pengantaran" || p.status_pesanan !== "dikirim") {
    await kirimNotif({ nada: "peringatan", judul: "Belum dapat dikonfirmasi", pesan: "Konfirmasi hanya untuk pesanan pengantaran yang sedang dikirim." });
    redirect(`/pesanan-saya?kode=${encodeURIComponent(kode)}&gagal=diterima#detail`);
  }
  await transaction(async (tx) => {
    // Kondisi status diulang di WHERE agar klik ganda tidak memproses dua kali.
    const res = await tx.execute(
      "UPDATE pesanan SET status_pesanan = 'selesai' WHERE id_pesanan = ? AND status_pesanan = 'dikirim'",
      [p.id_pesanan],
    );
    if (res.affectedRows === 1) {
      await tx.execute("UPDATE pengiriman SET status_pengiriman = 'diterima' WHERE id_pesanan = ?", [p.id_pesanan]);
    }
  });
  revalidatePath("/", "layout");
  await kirimNotif({ nada: "sukses", judul: "Pesanan selesai", pesan: "Terima kasih sudah berbelanja! Bagikan ulasan Anda untuk produk yang dibeli." });
  redirect(`/pesanan-saya?kode=${encodeURIComponent(kode)}&diterima=1#ulasan`);
}

// ---------------------------------------------------------------------------
// Ulasan: hanya untuk pesanan selesai dan produk yang dibeli (Wireframe P11)
// ---------------------------------------------------------------------------
export async function kirimUlasan(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/pesanan-saya");
  const idPesanan = int(fd, "id_pesanan");
  const idProduk = int(fd, "id_produk");
  const rating = int(fd, "rating");
  const komentar = str(fd, "komentar");
  if (!(rating >= 1 && rating <= 5)) return { error: "Pilih rating bintang 1 sampai 5.", field: "rating", judul: "Rating belum dipilih" };
  if (komentar.length < 3) return { error: "Komentar wajib diisi (minimal 3 karakter).", field: "komentar", judul: "Komentar belum diisi" };

  const valid = await queryOne<{ ok: number }>(
    `SELECT 1 AS ok FROM pesanan p JOIN detail_pesanan dp ON dp.id_pesanan = p.id_pesanan
     WHERE p.id_pesanan = ? AND p.id_user = ? AND p.status_pesanan = 'selesai' AND dp.id_produk = ? LIMIT 1`,
    [idPesanan, user.id, idProduk],
  );
  if (!valid) return { error: "Ulasan hanya dapat diberikan untuk produk pada pesanan yang sudah selesai.", judul: "Ulasan tidak dapat dikirim" };
  try {
    await execute("INSERT INTO ulasan (id_pesanan, id_produk, id_user, rating, komentar) VALUES (?,?,?,?,?)", [
      idPesanan,
      idProduk,
      user.id,
      rating,
      komentar.slice(0, 1000),
    ]);
  } catch (err) {
    if (isDuplicateError(err)) return { error: "Produk ini sudah Anda ulas untuk pesanan tersebut.", judul: "Sudah diulas" };
    throw err;
  }
  revalidatePath("/", "layout");
  // Form ulasan produk ini langsung diganti tampilan "sudah diulas", jadi notifikasinya dititipkan lewat server.
  await kirimNotif({ nada: "sukses", judul: "Ulasan berhasil dikirim", pesan: "Terima kasih! Ulasan Anda membantu pembeli lain memilih produk." });
  return null;
}

// ---------------------------------------------------------------------------
// Pertanyaan produk / pesanan khusus (job order) — Wireframe P12
// ---------------------------------------------------------------------------
export async function kirimPertanyaan(_prev: FormState, fd: FormData): Promise<FormState> {
  const nama = str(fd, "nama");
  const email = str(fd, "email");
  const hp = str(fd, "no_hp");
  const kebutuhan = str(fd, "kebutuhan");
  const detail = str(fd, "detail");
  if (!nama || !hp || !kebutuhan || !detail) {
    const field = !nama ? "nama" : !hp ? "no_hp" : !kebutuhan ? "kebutuhan" : "detail";
    return { error: "Nama, nomor HP, produk/kebutuhan, dan detail wajib diisi.", field, judul: "Pertanyaan belum lengkap" };
  }
  if (email && !isEmail(email)) return { error: "Format email tidak valid (contoh: nama@email.com).", field: "email" };
  if (!isPhone(hp)) return { error: "Nomor HP tidak valid. Contoh: 081234567890.", field: "no_hp" };
  await execute("INSERT INTO pertanyaan (nama, email, no_hp, kebutuhan, detail) VALUES (?,?,?,?,?)", [
    nama.slice(0, 100),
    email || null,
    hp,
    kebutuhan.slice(0, 150),
    detail.slice(0, 2000),
  ]);
  return { ok: "Tim Jati Kembang akan menghubungi Anda melalui nomor yang dicantumkan.", judul: "Pertanyaan terkirim" };
}

// ---------------------------------------------------------------------------
// Pelanggan membatalkan pesanan sendiri — hanya selama belum dibayar dan belum ada bukti transfer
// yang menunggu diperiksa admin (aturan sama dengan pembatalan oleh admin).
// ---------------------------------------------------------------------------
export async function batalkanPesananSaya(fd: FormData) {
  const kode = str(fd, "kode");
  const user = await requireUser(`/pesanan-saya?kode=${encodeURIComponent(kode)}`);
  const p = await pesananMilik(kode, user.id);
  const kembali = `/pesanan-saya?kode=${encodeURIComponent(kode)}#detail`;
  // Transaksi Midtrans yang masih terbuka bisa saja sedang dibayar; jangan dibatalkan dari sini.
  const midtransTerbuka = paymentMode() === "midtrans" && p?.referensi_trx && p.status_pembayaran === "menunggu";
  if (!p || !dapatDibayar(p) || midtransTerbuka) {
    await kirimNotif({
      nada: "peringatan",
      judul: "Pesanan tidak dapat dibatalkan",
      pesan: p?.status_pembayaran === "menunggu_verifikasi"
        ? "Bukti transfer sedang diperiksa admin. Hubungi kami bila ingin membatalkan."
        : "Hanya pesanan yang belum dibayar yang dapat dibatalkan.",
    });
    redirect(kembali);
  }
  const res = await execute(
    "UPDATE pesanan SET status_pesanan = 'dibatalkan' WHERE id_pesanan = ? AND status_pesanan = 'menunggu_pembayaran'",
    [p.id_pesanan],
  );
  revalidatePath("/", "layout");
  if (res.affectedRows === 1) {
    await kirimNotif({ nada: "bahaya", ikon: "batal", judul: `Pesanan ${kode} dibatalkan`, pesan: "Pesanan tidak akan diproses. Anda dapat memesan kembali kapan saja." });
  }
  redirect(kembali);
}
