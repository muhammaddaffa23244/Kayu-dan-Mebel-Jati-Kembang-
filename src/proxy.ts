import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESI, STAF_SEGARKAN_DETIK, bacaToken, opsiCookie, segarkanToken } from "@/lib/sesi-token";

/*
 * Sesi staf (Admin & Superadmin) yang bergeser: setiap kali staf membuka atau memakai panel,
 * waktu aktivitas terakhir di token diperbarui sehingga batas 2 jam tidak aktif dihitung ulang.
 * Token yang sudah tidak berlaku langsung dihapus dari browser. Pemeriksaan izin tetap dilakukan
 * di setiap halaman & server action (lib/auth.ts); proxy ini hanya memperpanjang dan membersihkan.
 */
export function proxy(request: NextRequest) {
  const tindakan: { nama: string; nilai: string; opsi: ReturnType<typeof opsiCookie> & { maxAge?: number; expires?: Date } }[] = [];
  // Pengecekan sesi otomatis dan prefetch browser bukan aktivitas staf, jadi tidak memperpanjang sesi.
  // (Prefetch tautan Next.js sudah dikecualikan lewat matcher di bawah, karena headernya tidak terbaca di sini.)
  const bukanAktivitas =
    request.headers.has("x-cek-sesi") ||
    (request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "").includes("prefetch");
  const now = Date.now();

  for (const role of ["admin", "superadmin"] as const) {
    const nama = COOKIE_SESI[role];
    if (!request.cookies.has(nama)) continue;
    const isi = bacaToken(request.cookies.get(nama)?.value, role, now);
    if (!isi) {
      // Expires eksplisit: saat halaman mengalihkan ke login, Next.js menyalin cookie ini lagi
      // dan Max-Age=0 saja ikut hilang, sehingga cookie kosong bisa tertinggal.
      tindakan.push({ nama, nilai: "", opsi: { ...opsiCookie(role), maxAge: 0, expires: new Date(0) } });
    } else if (!bukanAktivitas && now - (isi.seen ?? 0) >= STAF_SEGARKAN_DETIK * 1000) {
      tindakan.push({ nama, nilai: segarkanToken(isi, now), opsi: opsiCookie(role) });
    }
  }

  // Tanda untuk halaman (lib/auth.ts) bahwa sesi staf baru saja berakhir, agar login menampilkan alasannya.
  // Header kiriman browser dengan nama sama selalu dibuang lebih dulu.
  const headers = new Headers(request.headers);
  headers.delete("x-sesi-staf-berakhir");
  if (tindakan.some((t) => t.nilai === "")) headers.set("x-sesi-staf-berakhir", "1");
  const res = NextResponse.next({ request: { headers } });
  for (const t of tindakan) res.cookies.set(t.nama, t.nilai, t.opsi);
  return res;
}

// Prefetch tautan Next.js tidak melewati proxy (bukan aktivitas staf).
export const config = {
  matcher: [
    {
      source: "/admin/:path*",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    {
      source: "/superadmin/:path*",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
    {
      source: "/staf/:path*",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
