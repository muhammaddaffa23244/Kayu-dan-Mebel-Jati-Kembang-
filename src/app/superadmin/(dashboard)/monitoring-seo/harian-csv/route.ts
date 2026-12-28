import { getSession } from "@/lib/auth";
import { bacaCatatanHarian } from "@/lib/catatan-harian";

// [TAMBAHAN] Unduh catatan harian Google (CSV, dibuka di Excel) untuk lampiran pengujian SEO. Hanya Superadmin.
function sel(v: string | number | null | undefined): string {
  const s = v === null || v === undefined ? "" : String(v);
  const aman = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${aman.replace(/"/g, '""')}"`;
}

// Excel berbahasa Indonesia (pemisah ";") membaca desimal dengan koma.
const koma = (n: number) => (Math.round(n * 100) / 100).toString().replace(".", ",");

export async function GET() {
  if (!(await getSession("superadmin"))) return new Response("Tidak diizinkan", { status: 401 });
  const { baris } = await bacaCatatanHarian();
  const rows: (string | number)[][] = [
    ["Tanggal", "Fase", "Klik", "Tayangan", "CTR (%)", "Posisi rata-rata", "Pengguna", "Sesi", "Sesi dari pencarian Google",
      "Halaman dilihat", "Lama kunjungan rata-rata (detik)", "Sesi aktif", "Rasio sesi aktif (%)", "Produk dilihat", "Masuk keranjang", "Mulai checkout", "Pembelian", "Status data"],
    ...baris.map((b) => [
      b.tanggal,
      b.fase === "sebelum" ? "Sebelum SEO" : "Sesudah SEO",
      b.klik,
      b.tayangan,
      koma(b.tayangan > 0 ? (b.klik / b.tayangan) * 100 : 0),
      b.tayangan > 0 ? koma(b.posisi) : "",
      b.pengguna,
      b.sesi,
      b.sesiOrganik,
      b.event.page_view,
      b.sesi > 0 ? Math.round(b.durasi / b.sesi) : 0,
      b.sesiAktif,
      koma(b.sesi > 0 ? (b.sesiAktif / b.sesi) * 100 : 0),
      b.event.view_item,
      b.event.add_to_cart,
      b.event.begin_checkout,
      b.event.purchase,
      b.final ? "Final" : "Sementara",
    ]),
  ];
  const isi = "\uFEFF" + rows.map((r) => r.map(sel).join(";")).join("\r\n");
  return new Response(isi, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="catatan-harian-google-seo.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
