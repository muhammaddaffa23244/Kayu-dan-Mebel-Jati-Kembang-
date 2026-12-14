import { getStaff } from "@/lib/auth";

/*
 * Status sesi staf untuk pengingat di panel (components/layout/PengingatSesi.tsx).
 * Dipanggil dengan header x-cek-sesi agar pengecekan otomatis tidak memperpanjang sesi;
 * tombol "Tetap masuk" memanggilnya tanpa header itu sehingga proxy memperpanjang sesi.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const staff = await getStaff();
  return Response.json({ aktif: Boolean(staff) }, { headers: { "Cache-Control": "no-store" } });
}
