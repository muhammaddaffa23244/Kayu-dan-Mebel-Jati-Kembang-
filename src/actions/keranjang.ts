"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { execute, queryOne } from "@/lib/db";
import { int, str } from "@/lib/form";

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
  const produk = await queryOne<{ slug: string }>("SELECT slug FROM produk WHERE id_produk = ?", [idProduk]);
  if (!produk) redirect("/katalog");

  const user = await getSession("user");
  if (!user) redirect(`/masuk?next=${encodeURIComponent(`/produk/${produk.slug}`)}`);

  let jumlah = int(fd, "jumlah");
  if (!Number.isInteger(jumlah) || jumlah < 1) jumlah = 1;
  jumlah = Math.min(jumlah, MAX_JUMLAH);

  const id = await idKeranjang(user.id);
  await execute(
    `INSERT INTO detail_keranjang (id_keranjang, id_produk, jumlah, subtotal) VALUES (?, ?, ?, 0)
     ON CONFLICT (id_keranjang, id_produk)
     DO UPDATE SET jumlah = LEAST(detail_keranjang.jumlah + EXCLUDED.jumlah, ?)`,
    [id, idProduk, jumlah, MAX_JUMLAH],
  );
  await hitungUlang(id);
  revalidatePath("/", "layout");
  // "Beli sekarang": produk masuk keranjang lalu langsung ke checkout.
  if (str(fd, "aksi") === "beli") redirect("/checkout");
  redirect(`/produk/${produk.slug}?ditambahkan=${jumlah}`);
}

export async function ubahJumlah(fd: FormData) {
  const user = await getSession("user");
  if (!user) redirect("/masuk?next=/keranjang");
  const idDetail = int(fd, "id_detail");
  const aksi = str(fd, "aksi");
  const id = await idKeranjang(user.id);
  const item = await queryOne<{ jumlah: number }>(
    "SELECT jumlah FROM detail_keranjang WHERE id_detail_keranjang = ? AND id_keranjang = ?",
    [idDetail, id],
  );
  if (item) {
    // Batas jumlah minimum 1 (Wireframe P06); untuk mengeluarkan item gunakan "Hapus produk".
    const baru = aksi === "tambah" ? Math.min(item.jumlah + 1, MAX_JUMLAH) : Math.max(item.jumlah - 1, 1);
    await execute("UPDATE detail_keranjang SET jumlah = ? WHERE id_detail_keranjang = ?", [baru, idDetail]);
    await hitungUlang(id);
  }
  revalidatePath("/", "layout");
  redirect("/keranjang");
}

export async function hapusItem(fd: FormData) {
  const user = await getSession("user");
  if (!user) redirect("/masuk?next=/keranjang");
  const id = await idKeranjang(user.id);
  await execute("DELETE FROM detail_keranjang WHERE id_detail_keranjang = ? AND id_keranjang = ?", [
    int(fd, "id_detail"),
    id,
  ]);
  await hitungUlang(id);
  revalidatePath("/", "layout");
  redirect("/keranjang");
}
