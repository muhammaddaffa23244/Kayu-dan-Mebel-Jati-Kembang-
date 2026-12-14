import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESI, STAF_SEGARKAN_DETIK, bacaToken, opsiCookie, segarkanToken } from "@/lib/sesi-token";

/*
 * Sesi staf (Admin & Superadmin) yang bergeser: setiap kali staf membuka atau memakai panel,
 * waktu aktivitas terakhir di token diperbarui sehingga batas 2 jam tidak aktif dihitung ulang.
 * Token yang sudah tidak berlaku langsung dihapus dari browser. Pemeriksaan izin tetap dilakukan
 * di setiap halaman & server action (lib/auth.ts); proxy ini hanya memperpanjang dan membersihkan.
 */
export function proxy(request: NextRequest) {
  const res = NextResponse.next();
  // Pengecekan sesi otomatis dan prefetch browser bukan aktivitas staf, jadi tidak memperpanjang sesi.
  // (Prefetch tautan Next.js sudah dikecualikan lewat matcher di bawah, karena headernya tidak terbaca di sini.)
  const bukanAktivitas =
    request.headers.has("x-cek-sesi") ||
    (request.headers.get("sec-purpose") ?? request.headers.get("purpose") ?? "").includes("prefetch");
  const now = Date.now();

  for (const role of ["admin", "superadmin"] as const) {
    const nama = COOKIE_SESI[role];
    const nilai = request.cookies.get(nama)?.value;
    if (!nilai) continue;
    const isi = bacaToken(nilai, role, now);
    if (!isi) {
      res.cookies.set(nama, "", { ...opsiCookie(role), maxAge: 0 });
    } else if (!bukanAktivitas && now - (isi.seen ?? 0) >= STAF_SEGARKAN_DETIK * 1000) {
      res.cookies.set(nama, segarkanToken(isi, now), opsiCookie(role));
    }
  }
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
