import { getSession } from "@/lib/auth";
import { query } from "@/lib/db";

/*
 * Cadangan data dari panel Superadmin (Sequence Diagram Gambar 3.20: "SuperAdmin dapat meminta
 * pencadangan (backup) data"). Hasilnya satu file JSON berisi isi setiap tabel. Isi file unggahan
 * (gambar, bukti transfer) tidak ikut agar file tetap kecil; yang dicatat hanya daftar namanya.
 * Cadangan lengkap beserta gambar tetap dibuat lewat `npm run db:cadangan` di laptop.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await getSession("superadmin"))) return new Response("Tidak diizinkan", { status: 401 });

  const tabel = await query<{ nama: string }>(
    "SELECT table_name AS nama FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name",
  );

  const isi: Record<string, unknown[]> = {};
  const jumlah: Record<string, number> = {};
  for (const { nama } of tabel) {
    // Nama tabel berasal dari information_schema, bukan dari input pengguna.
    const aman = nama.replace(/"/g, '""');
    const baris =
      nama === "berkas"
        ? await query<Record<string, unknown>>(`SELECT folder, nama, mime, length(data) AS ukuran_byte, dibuat FROM "${aman}" ORDER BY folder, nama`)
        : await query<Record<string, unknown>>(`SELECT * FROM "${aman}"`);
    isi[nama] = baris;
    jumlah[nama] = baris.length;
  }

  const waktu = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).replace(" ", "_").replace(/:/g, "-").slice(0, 16);
  const berkas = JSON.stringify({ dibuat: `${waktu} WIB`, jumlah_baris: jumlah, tabel: isi }, null, 2);
  return new Response(berkas, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="cadangan-jati-kembang-${waktu}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
