import { revalidatePath, updateTag } from "next/cache";
import { TAG_PUBLIK } from "./cache-publik";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { COOKIE_NOTIF, idNotif, type Notif } from "./notif";

/**
 * Menitipkan notifikasi untuk halaman berikutnya (dipanggil dari server action / route handler,
 * biasanya tepat sebelum redirect). Cookie berumur pendek dan dihapus browser setelah tampil.
 */
export async function kirimNotif(n: Omit<Notif, "id">): Promise<void> {
  (await cookies()).set(COOKIE_NOTIF, JSON.stringify({ id: idNotif(), ...n }), {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    httpOnly: false,
  });
}

type OpsiSelesai = { pesan?: string; nada?: Notif["nada"]; ikon?: Notif["ikon"] };

/** Panel admin/superadmin: tindakan berhasil → notifikasi (hijau, atau merah untuk hapus/batal) lalu kembali ke `path`. */
export async function selesaiPanel(path: string, judul: string, opsi: OpsiSelesai = {}): Promise<never> {
  // Perubahan dari panel (produk, kategori, SEO, pengaturan, layanan, dll.) langsung tampil di halaman publik.
  updateTag(TAG_PUBLIK);
  revalidatePath("/", "layout");
  await kirimNotif({ nada: opsi.nada ?? "sukses", judul: judul.replace(/\.$/, ""), pesan: opsi.pesan, ikon: opsi.ikon });
  redirect(path);
}

/** Panel admin/superadmin: tindakan ditolak aturan → notifikasi kuning lalu kembali ke `path`. */
export async function gagalPanel(path: string, galat: string): Promise<never> {
  await kirimNotif({ nada: "peringatan", judul: "Tindakan tidak dapat dilakukan", pesan: galat });
  redirect(path);
}
