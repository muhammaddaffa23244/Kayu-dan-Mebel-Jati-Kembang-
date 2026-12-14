import "server-only";
import { unstable_cache } from "next/cache";

/*
 * [TAMBAHAN] Cache data publik yang jarang berubah (pengaturan, perusahaan, kategori, konten SEO,
 * layanan pengantaran). Database berada di Supabase (Tokyo), jadi setiap query yang dihemat
 * mempercepat setiap klik pengunjung.
 * - Disegarkan seketika saat admin/superadmin menyimpan perubahan (updateTag di selesaiPanel & simpan perusahaan).
 * - Pengaman: paling lama 5 menit, untuk perubahan langsung di database (skrip/impor).
 * Hasil disimpan sebagai JSON, jadi hanya dipakai untuk data tanpa kolom tanggal yang ditampilkan.
 */
export const TAG_PUBLIK = "data-publik";

export function cachePublik<A extends unknown[], R>(fn: (...args: A) => Promise<R>, kunci: string) {
  return unstable_cache(fn, ["publik", kunci], { tags: [TAG_PUBLIK], revalidate: 300 });
}
