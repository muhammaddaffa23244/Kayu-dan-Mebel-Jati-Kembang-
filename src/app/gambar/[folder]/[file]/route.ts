import { readUpload } from "@/lib/upload";

// Menyajikan gambar produk dan logo dari folder uploads/ (publik).
// Bukti transfer TIDAK disajikan di sini (lihat /admin/bukti/[file]).
export async function GET(_req: Request, ctx: { params: Promise<{ folder: string; file: string }> }) {
  const { folder, file } = await ctx.params;
  if (folder !== "produk" && folder !== "logo") return new Response("Tidak ditemukan", { status: 404 });
  const found = await readUpload(folder, file);
  if (!found || found.mime === "application/pdf") return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(found.data), {
    headers: {
      "Content-Type": found.mime,
      "Cache-Control": "public, max-age=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
