"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { int, str } from "@/lib/form";
import { kirimNotif } from "@/lib/notif-server";
import { statusToko } from "@/lib/toko";

// Activity Diagram 2 & Sequence Diagram 3.15: menambahkan produk ke keranjang,
// memperbarui jumlah dan subtotal.

const MAX_JUMLAH = 99;

async function idKeranjang(idUser: number): Promise<number> {
  await execute("INSERT INTO keranjang (id_user) VALUES (?) ON CONFLICT (id_user) DO NOTHING", [idUser]);
  const row = await queryOne<{ id_keranjang: number }>("SELECT id_keranjang FROM keranjang WHERE id_user = ?", [idUser]);
  return row!.id_keranjang;
}

/** Menyamakan subtotal dengan harga produk terkini dan memperbarui total keranjang. */
async function hitungUlang(id: number) {
  await execute(
    `UPDATE detail_keranjang dk SET subtotal = dk.jumlah * p.harga
     FROM produk p WHERE p.id_produk = dk.id_produk AND dk.id_keranjang = ?`,
    [id],
  );
  await execute(
    `UPDATE keranjang SET total_harga = (SELECT COALESCE(SUM(subtotal), 0) FROM detail_keranjang WHERE id_keranjang = ?)
     WHERE id_keranjang = ?`,
    [id, id],
  );
}

export async function tambahKeKeranjang(fd: FormData) {
  const idProduk = int(fd, "id_produk");
  const produk = await queryOne<{ slug: string; nama_produk: string }>("SELECT slug, nama_produk FROM produk WHERE id_produk = ?", [idProduk]);
  if (!produk) {
    await kirimNotif({ nada: "peringatan", judul: "Produk tidak ditemukan", pesan: "Produk ini sepertinya sudah tidak dijual. Coba pilih model lain di katalog." });
    redirect("/katalog");
  }

  // Mode maintenance: produk tetap bisa dilihat, tetapi tidak bisa dimasukkan ke keranjang.
  const toko = await statusToko();
  if (toko.tutup) {
    await kirimNotif({ nada: "peringatan", judul: "Toko sedang tutup", pesan: toko.pesan });
    redirect(`/produk/${produk.slug}`);
  }

  const user = await getSession("user");
  if (!user) {
    await kirimNotif({ nada: "peringatan", judul: "Masuk terlebih dahulu", pesan: "Masuk atau daftar akun dulu agar produk bisa disimpan di keranjang Anda." });
    redirect(`/masuk?next=${encodeURIComponent(`/produk/${produk.slug}`)}`);
  }

  let jumlah = int(fd, "jumlah");
  if (!Number.isInteger(jumlah) || jumlah < 1) jumlah = 1;
  jumlah = Math.min(jumlah, MAX_JUMLAH);

  const id = await idKeranjang(user.id);
  const sebelum = await queryOne<{ jumlah: number }>("SELECT jumlah FROM detail_keranjang WHERE id_keranjang = ? AND id_produk = ?", [id, idProduk]);
  await execute(
    `INSERT INTO detail_keranjang (id_keranjang, id_produk, jumlah, subtotal) VALUES (?, ?, ?, 0)
     ON CONFLICT (id_keranjang, id_produk)
     DO UPDATE SET jumlah = LEAST(detail_keranjang.jumlah + EXCLUDED.jumlah, ?)`,
    [id, idProduk, jumlah, MAX_JUMLAH],
  );
  await hitungUlang(id);
  revalidatePath("/", "layout");
  const total = Math.min((sebelum?.jumlah ?? 0) + jumlah, MAX_JUMLAH);
  if (sebelum && sebelum.jumlah + jumlah > MAX_JUMLAH) {
    await kirimNotif({
      nada: "peringatan",
      judul: "Batas jumlah tercapai",
      pesan: `Keranjang menampung maksimal ${MAX_JUMLAH} unit per produk. ${produk.nama_produk} kini ${total} unit.`,
      aksi: { label: "Lihat keranjang", href: "/keranjang" },
    });
  } else if (str(fd, "aksi") === "beli") {
    await kirimNotif({ nada: "sukses", judul: "Siap checkout", pesan: `${produk.nama_produk} × ${jumlah} masuk keranjang. Lengkapi data pengiriman di bawah.` });
  } else {
    await kirimNotif({
      nada: "sukses",
      judul: "Ditambahkan ke keranjang",
      pesan: `${produk.nama_produk} × ${jumlah}${sebelum ? ` (total ${total} unit)` : ""}.`,
      aksi: { label: "Lihat keranjang", href: "/keranjang" },
    });
  }
  // "Beli sekarang": produk masuk keranjang lalu langsung ke checkout.
  // `tambah` dibawa ke checkout agar event GA4 add_to_cart tetap terkirim (alur view_item → add_to_cart → begin_checkout).
  if (str(fd, "aksi") === "beli") redirect(`/checkout?tambah=${idProduk}-${jumlah}`);
  redirect(`/produk/${produk.slug}?ditambahkan=${jumlah}`);
}

export async function ubahJumlah(fd: FormData) {
  const user = await getSession("user");
  if (!user) redirect("/masuk?next=/keranjang");
  const idDetail = int(fd, "id_detail");
  const aksi = str(fd, "aksi");
  const id = await idKeranjang(user.id);
  const item = await queryOne<{ jumlah: number; nama_produk: string }>(
    `SELECT dk.jumlah, p.nama_produk FROM detail_keranjang dk JOIN produk p ON p.id_produk = dk.id_produk
     WHERE dk.id_detail_keranjang = ? AND dk.id_keranjang = ?`,
    [idDetail, id],
  );
  if (item) {
    // Batas jumlah minimum 1 (Wireframe P06); untuk mengeluarkan item gunakan "Hapus produk".
    const baru = aksi === "tambah" ? Math.min(item.jumlah + 1, MAX_JUMLAH) : Math.max(item.jumlah - 1, 1);
    await execute("UPDATE detail_keranjang SET jumlah = ? WHERE id_detail_keranjang = ?", [baru, idDetail]);
    await hitungUlang(id);
    await kirimNotif(
      baru === item.jumlah
        ? {
            nada: "peringatan",
            judul: aksi === "tambah" ? "Jumlah sudah maksimal" : "Jumlah minimal 1 unit",
            pesan: aksi === "tambah" ? `Maksimal ${MAX_JUMLAH} unit per produk.` : "Untuk mengeluarkan produk, tekan \"Hapus produk\".",
            grup: `jumlah-${idDetail}`,
          }
        : { nada: "sukses", judul: "Jumlah diperbarui", pesan: `${item.nama_produk}: ${baru} unit.`, grup: `jumlah-${idDetail}` },
    );
  }
  revalidatePath("/", "layout");
  redirect("/keranjang");
}

export async function hapusItem(fd: FormData) {
  const user = await getSession("user");
  if (!user) redirect("/masuk?next=/keranjang");
  const id = await idKeranjang(user.id);
  const item = await queryOne<{ id_produk: number; jumlah: number; nama_produk: string }>(
    `SELECT dk.id_produk, dk.jumlah, p.nama_produk FROM detail_keranjang dk JOIN produk p ON p.id_produk = dk.id_produk
     WHERE dk.id_detail_keranjang = ? AND dk.id_keranjang = ?`,
    [int(fd, "id_detail"), id],
  );
  await execute("DELETE FROM detail_keranjang WHERE id_detail_keranjang = ? AND id_keranjang = ?", [
    int(fd, "id_detail"),
    id,
  ]);
  await hitungUlang(id);
  revalidatePath("/", "layout");
  if (item) {
    await kirimNotif({
      nada: "bahaya",
      ikon: "hapus",
      judul: "Produk dihapus dari keranjang",
      pesan: `${item.nama_produk} (${item.jumlah} unit) sudah dikeluarkan.`,
      aksi: { label: "Urungkan", urungkan: { id_produk: item.id_produk, jumlah: item.jumlah } },
    });
  }
  redirect("/keranjang");
}

/** Tombol "Urungkan" pada notifikasi hapus: mengembalikan produk beserta jumlahnya ke keranjang. */
export async function kembalikanKeKeranjang(idProduk: number, jumlah: number) {
  const user = await getSession("user");
  if (!user) return;
  const produk = await queryOne<{ nama_produk: string }>("SELECT nama_produk FROM produk WHERE id_produk = ?", [idProduk]);
  if (!produk || !Number.isInteger(jumlah) || jumlah < 1) return;
  const n = Math.min(jumlah, MAX_JUMLAH);
  const id = await idKeranjang(user.id);
  await execute(
    `INSERT INTO detail_keranjang (id_keranjang, id_produk, jumlah, subtotal) VALUES (?, ?, ?, 0)
     ON CONFLICT (id_keranjang, id_produk) DO UPDATE SET jumlah = LEAST(detail_keranjang.jumlah + EXCLUDED.jumlah, ?)`,
    [id, idProduk, n, MAX_JUMLAH],
  );
  await hitungUlang(id);
  await kirimNotif({ nada: "sukses", judul: "Produk dikembalikan", pesan: `${produk.nama_produk} (${n} unit) kembali ke keranjang.` });
  revalidatePath("/", "layout");
}
