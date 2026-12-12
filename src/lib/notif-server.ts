import { cookies } from "next/headers";
import { COOKIE_NOTIF, idNotif, type Notif } from "./notif";

/**
 * Menitipkan notifikasi untuk halaman berikutnya (dipanggil dari server action / route handler,
 * biasanya tepat sebelum redirect). Cookie berumur pendek dan dihapus browser setelah tampil.
 */
export async function kirimNotif(n: Omit<Notif, "id">): Promise<void> {
  (await cookies()).set(COOKIE_NOTIF, JSON.stringify({ id: idNotif(), ...n }), {
    path: "/",
    maxAge: 60,
    sameSite: "lax",
    httpOnly: false,
  });
}
