import { readUploadPublik } from "@/lib/upload";

// Menyajikan gambar produk dan logo dari folder uploads/ (publik).
// Bukti transfer TIDAK disajikan di sini (lihat /admin/bukti/[file]).
//
// Cache:
// - browser menyimpan 1 hari (max-age);
// - CDN (Vercel) menyimpan 7 hari (s-maxage) dan boleh memakai salinan lama 1 hari sambil memperbarui,
//   jadi foto yang sama tidak dikirim ulang dari server setiap kali dibuka pengunjung atau bot;
// - ETag: browser yang sudah punya foto cukup dijawab 304 tanpa isi.
// Aman disimpan lama karena foto pengganti selalu mendapat nama file baru (lihat saveUpload).
const CACHE = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400";

export async function GET(req: Request, ctx: { params: Promise<{ folder: string; file: string }> }) {
  const { folder, file } = await ctx.params;
  if (folder !== "produk" && folder !== "logo") return new Response("Tidak ditemukan", { status: 404 });
  const found = await readUploadPublik(folder, file);
  if (!found || found.mime === "application/pdf") return new Response("Tidak ditemukan", { status: 404 });
  const headers = {
    "Cache-Control": CACHE,
    ETag: found.etag,
    "X-Content-Type-Options": "nosniff",
  };
  if (req.headers.get("if-none-match") === found.etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(found.data), { headers: { ...headers, "Content-Type": found.mime } });
}
