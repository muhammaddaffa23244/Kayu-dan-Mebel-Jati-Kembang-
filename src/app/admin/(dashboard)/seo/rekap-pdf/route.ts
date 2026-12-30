import { getStaff } from "@/lib/auth";
import { pdfRekapTanggal } from "@/lib/rekap-harian";

// [TAMBAHAN] Unduh PDF rekap satu hari (?tanggal=YYYY-MM-DD) dari Lihat per hari di panel Admin (juga bisa dibuka Superadmin).
export async function GET(request: Request) {
  if (!(await getStaff())) return new Response("Tidak diizinkan", { status: 401 });
  const tanggal = new URL(request.url).searchParams.get("tanggal") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return new Response("Tanggal tidak valid", { status: 400 });
  const { nama, pdf } = await pdfRekapTanggal(tanggal);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nama}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
