import { getStaff } from "@/lib/auth";
import { readUpload } from "@/lib/upload";

// Bukti transfer hanya dapat dibuka Admin / Superadmin.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  if (!(await getStaff())) return new Response("Tidak diizinkan", { status: 401 });
  const { file } = await ctx.params;
  const found = await readUpload("bukti", file);
  if (!found) return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(found.data), {
    headers: { "Content-Type": found.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  });
}
