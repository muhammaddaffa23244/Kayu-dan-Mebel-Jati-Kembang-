import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { TAG_PUBLIK } from "./cache-publik";
import { queryOne, transaction } from "./db";
import { PENELITIAN } from "./google-inti";
import { lengkapiDeskripsiDraf } from "./seo-draf";

/*
 * [TAMBAHAN] Publikasi konten SEO otomatis pada hari pertama periode sesudah (14 Januari 2027).
 * Dijalankan jadwal "catat-google" yang berjalan setiap jam, jadi publikasi terjadi pada jalan pertama
 * setelah 00.00 WIB tanpa menunggu siapa pun. Hanya sekali: bila sudah ada konten berstatus publikasi
 * (mis. admin menekan "Publikasikan semua draf" lebih dulu), tidak melakukan apa-apa.
 * Perubahannya sama persis dengan tombol "Publikasikan semua draf" di Admin > Konten SEO.
 */

export type HasilTerbit = { terbit: number; pesan: string } | null;

export async function terbitkanSeoTerjadwal(hariIni: string): Promise<HasilTerbit> {
  if (hariIni !== PENELITIAN.sesudah.dari) return null;
  const hitung = await queryOne<{ draf: string; publik: string }>(
    "SELECT COUNT(*) FILTER (WHERE status = 'draf') AS draf, COUNT(*) FILTER (WHERE status = 'publikasi') AS publik FROM konten_seo",
  );
  if (!hitung || Number(hitung.publik) > 0 || Number(hitung.draf) === 0) return null;

  // Draf yang belum punya deskripsi dilengkapi dulu, supaya deskripsi produk dan kategori ikut terbit.
  await lengkapiDeskripsiDraf();

  const n = await transaction(async (tx) => {
    await tx.execute(
      `UPDATE produk p SET alt_gambar = s.alt_image FROM konten_seo s
       WHERE s.id_produk = p.id_produk AND s.status = 'draf' AND s.alt_image IS NOT NULL`,
    );
    return (await tx.execute("UPDATE konten_seo SET status = 'publikasi', diperbarui_pada = NOW() WHERE status = 'draf'")).affectedRows;
  });
  revalidateTag(TAG_PUBLIK, { expire: 0 });
  revalidatePath("/", "layout");

  const jam = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", hour: "2-digit", minute: "2-digit" }).format(new Date()).replace(":", ".");
  return { terbit: n, pesan: `Website mempublikasikan ${n} konten SEO pada 14 Januari 2027 pukul ${jam} WIB.` };
}
