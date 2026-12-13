import { getSession, getStaff } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { readUpload } from "@/lib/upload";

// [TAMBAHAN] Foto profil unggahan pelanggan. Bukan file publik: hanya pemilik foto dan staf yang dapat membukanya.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const [user, staf] = await Promise.all([getSession("user"), getStaff()]);
  let boleh = Boolean(staf);
  if (!boleh && user) {
    const milik = await queryOne<{ foto: string | null }>(`SELECT foto FROM "user" WHERE id_user = ?`, [user.id]);
    boleh = milik?.foto === file;
  }
  if (!boleh) return new Response("Tidak ditemukan", { status: 404 });
  const found = await readUpload("avatar", file);
  if (!found || found.mime === "application/pdf") return new Response("Tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(found.data), {
    headers: {
      "Content-Type": found.mime,
      // Nama file berubah setiap unggahan baru, jadi aman disimpan lama di browser pemiliknya saja.
      "Cache-Control": "private, max-age=604800, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
