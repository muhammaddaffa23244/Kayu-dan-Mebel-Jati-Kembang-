import { getStaff } from "@/lib/auth";
import { bacaCatatanHarian } from "@/lib/catatan-harian";
import { responsCsvCatatanHarian } from "@/lib/catatan-harian-csv";

// [TAMBAHAN] Unduh catatan harian Google (CSV) dari panel Admin (juga bisa dibuka Superadmin).
export async function GET() {
  if (!(await getStaff())) return new Response("Tidak diizinkan", { status: 401 });
  const { baris } = await bacaCatatanHarian();
  return responsCsvCatatanHarian(baris);
}
