"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { execute, isDuplicateError, queryOne } from "@/lib/db";
import { PASSWORD_GOOGLE } from "@/lib/google";
import { kirimNotif } from "@/lib/notif-server";
import { type FormState, isEmail, isKodePos, isPhone, safeNext, str, wajib } from "@/lib/form";
import { deleteUpload, isUploadedFile, saveUpload } from "@/lib/upload";

// Activity Diagram 1 & Sequence Diagram 3.14: Registrasi dan Login User (Pelanggan).

export async function register(_prev: FormState, fd: FormData): Promise<FormState> {
  const kosong = wajib(fd, {
    nama: "Nama",
    email: "Email",
    no_hp: "Nomor HP",
    alamat: "Alamat",
    kode_pos: "Kode pos",
    password: "Password",
    konfirmasi: "Konfirmasi password",
  });
  if (kosong) return { ...kosong, judul: "Data pendaftaran belum lengkap" };

  const email = str(fd, "email").toLowerCase();
  const password = str(fd, "password");
  if (str(fd, "nama").length > 100) return { error: "Nama maksimal 100 karakter.", field: "nama" };
  if (!isEmail(email)) return { error: "Format email tidak valid (contoh: nama@email.com).", field: "email" };
  if (!isPhone(str(fd, "no_hp"))) return { error: "Nomor HP tidak valid. Gunakan 8–20 digit angka, contoh 081234567890.", field: "no_hp" };
  if (str(fd, "alamat").length < 10) return { error: "Alamat terlalu singkat. Tulis nama jalan, kelurahan, kecamatan, dan kota.", field: "alamat" };
  if (!isKodePos(str(fd, "kode_pos"))) return { error: "Kode pos harus 5 digit angka.", field: "kode_pos" };
  if (password.length < 8) return { error: "Password minimal 8 karakter.", field: "password" };
  if (password !== str(fd, "konfirmasi")) return { error: "Konfirmasi password tidak sama dengan password.", field: "konfirmasi" };

  try {
    await execute(`INSERT INTO "user" (nama, email, password, no_hp, alamat, kode_pos) VALUES (?,?,?,?,?,?)`, [
      str(fd, "nama"),
      email,
      await hashPassword(password),
      str(fd, "no_hp"),
      str(fd, "alamat"),
      str(fd, "kode_pos"),
    ]);
  } catch (err) {
    if (isDuplicateError(err)) return { error: "Email ini sudah terdaftar. Masuk saja dengan email tersebut, atau lewat Google.", field: "email", judul: "Email sudah dipakai" };
    throw err;
  }
  // Email baru diisikan otomatis di halaman Login (cookie singkat, bukan di URL).
  (await cookies()).set("jk_email_baru", email, { httpOnly: true, sameSite: "lax", path: "/masuk", maxAge: 600 });
  await kirimNotif({ nada: "sukses", judul: "Akun berhasil dibuat", pesan: "Akun Anda sudah jadi. Masuk dengan email dan password tadi untuk mulai belanja." });
  const next = safeNext(str(fd, "next"), "");
  redirect(`/masuk?terdaftar=1${next ? `&next=${encodeURIComponent(next)}` : ""}`);
}

/** Batas login gagal: 5 kali per peran + email dalam 15 menit, lalu dikunci sampai jendela 15 menit lewat. */
const MAKS_GAGAL = 5;
const JENDELA_MENIT = 15;
const PESAN_TERKUNCI = `Terlalu banyak percobaan masuk yang gagal. Demi keamanan akun, coba lagi dalam ${JENDELA_MENIT} menit.`;

/**
 * Cadangan di memori server bila tabel percobaan_login belum dibuat di database.
 * Tetap melindungi (per instance server), dan login tidak pernah gagal hanya karena tabel ini.
 */
const gagalMemori = new Map<string, number[]>();
const jendelaMs = JENDELA_MENIT * 60_000;

function catatanMemori(kunci: string): number[] {
  const batas = Date.now() - jendelaMs;
  const daftar = (gagalMemori.get(kunci) ?? []).filter((t) => t > batas);
  gagalMemori.set(kunci, daftar);
  return daftar;
}

async function jumlahGagal(kunci: string): Promise<number> {
  try {
    const r = await queryOne<{ n: number }>(
      `SELECT COUNT(*) AS n FROM percobaan_login WHERE kunci = ? AND waktu > now() - interval '${JENDELA_MENIT} minutes'`,
      [kunci],
    );
    return Number(r?.n ?? 0);
  } catch {
    return catatanMemori(kunci).length;
  }
}

async function catatGagal(kunci: string) {
  try {
    await execute(`INSERT INTO percobaan_login (kunci) VALUES (?)`, [kunci]);
    // Bersihkan catatan lama agar tabel tetap kecil.
    await execute(`DELETE FROM percobaan_login WHERE waktu < now() - interval '1 day'`);
  } catch {
    catatanMemori(kunci).push(Date.now());
    if (gagalMemori.size > 5000) gagalMemori.clear();
  }
}

async function hapusGagal(kunci: string) {
  gagalMemori.delete(kunci);
  try {
    await execute(`DELETE FROM percobaan_login WHERE kunci = ?`, [kunci]);
  } catch {
    // tabel belum ada: cukup catatan memori yang dihapus
  }
}

async function loginAs(
  role: "user" | "admin" | "superadmin",
  fd: FormData,
): Promise<{ ok: true; nama: string } | { error: string; field?: string; terkunci?: boolean }> {
  const email = str(fd, "email").toLowerCase().slice(0, 150);
  const password = str(fd, "password");
  if (!email) return { error: "Email wajib diisi.", field: "email" };
  if (!password) return { error: "Password wajib diisi.", field: "password" };
  const kunci = `${role}:${email}`;
  if ((await jumlahGagal(kunci)) >= MAKS_GAGAL) return { error: PESAN_TERKUNCI, field: "password", terkunci: true };
  const table = role === "user" ? `"user"` : role;
  const idCol = role === "user" ? "id_user" : role === "admin" ? "id_admin" : "id_superadmin";
  const akun = await queryOne<{ id: number; password: string; nama: string }>(
    `SELECT ${idCol} AS id, password, nama FROM ${table} WHERE email = ?`,
    [email],
  );
  // Pesan sama untuk email tidak terdaftar maupun password salah (tidak mengungkap keberadaan akun).
  if (role === "user" && akun?.password.startsWith(PASSWORD_GOOGLE)) {
    return { error: "Akun ini dibuat dengan Google dan belum memiliki password. Gunakan tombol \"Masuk dengan Google\" di atas." };
  }
  if (!akun || !(await verifyPassword(password, akun.password))) {
    await catatGagal(kunci);
    return { error: role === "user" ? "Email atau password salah. Periksa kembali data Anda." : "Email atau password salah / akses tidak sesuai peran.", field: "password" };
  }
  await hapusGagal(kunci);
  await createSession(role, akun.id);
  return { ok: true, nama: akun.nama };
}

export async function login(_prev: FormState, fd: FormData): Promise<FormState> {
  // Halaman ini khusus aktor User (pelanggan). Admin dan Superadmin memakai Login staf (/staf/login).
  const res = await loginAs("user", fd);
  if ("error" in res) return { error: res.error, field: res.field, judul: res.terkunci ? "Akun dikunci sementara" : "Gagal masuk" };
  (await cookies()).delete({ name: "jk_email_baru", path: "/masuk" });
  await kirimNotif({ nada: "sukses", judul: "Berhasil masuk", pesan: `Selamat datang kembali, ${res.nama.split(" ")[0]}.` });
  redirect(safeNext(str(fd, "next"), "/"));
}

/**
 * Login staf: satu halaman untuk aktor Admin (karyawan) dan Superadmin (owner).
 * Pengguna memilih perannya lebih dulu; akun hanya dicocokkan dengan tabel peran tersebut.
 * Bila email & password ternyata milik peran lain, pengguna diberi tahu agar memilih peran yang benar.
 */
export async function loginStaf(_prev: FormState, fd: FormData): Promise<FormState> {
  const peran = str(fd, "peran");
  if (peran !== "admin" && peran !== "superadmin") return { error: "Pilih dulu peran Anda: Admin atau Superadmin.", field: "peran" };
  if (!str(fd, "email")) return { error: "Email wajib diisi.", field: "email" };
  if (!str(fd, "password")) return { error: "Password wajib diisi.", field: "password" };

  const lain = peran === "admin" ? "superadmin" : "admin";
  const hasil = await loginAs(peran, fd);
  if (!("error" in hasil)) {
    await destroySession(lain); // satu peran staf aktif dalam satu browser
    await kirimNotif({
      nada: "sukses",
      judul: "Berhasil masuk",
      pesan: `Selamat bekerja, ${hasil.nama.split(" ")[0]}. Anda masuk sebagai ${peran === "superadmin" ? "Superadmin" : "Admin"}.`,
    });
    redirect(peran === "superadmin" ? "/superadmin" : "/admin");
  }
  if (hasil.terkunci) return { error: hasil.error, field: "password" };
  // Email & password benar tetapi untuk peran lain: jangan masuk, arahkan untuk memilih peran yang benar.
  const akunLain = await queryOne<{ password: string }>(`SELECT password FROM ${lain} WHERE email = ?`, [str(fd, "email").toLowerCase()]);
  if (akunLain && (await verifyPassword(str(fd, "password"), akunLain.password))) {
    return {
      error: lain === "superadmin"
        ? "Akun ini terdaftar sebagai Superadmin (owner). Peran sudah dialihkan ke Superadmin, tekan Masuk sekali lagi."
        : "Akun ini terdaftar sebagai Admin (karyawan). Peran sudah dialihkan ke Admin, tekan Masuk sekali lagi.",
      field: "peran",
    };
  }
  return {
    error: peran === "superadmin"
      ? "Email atau password salah. Periksa huruf besar/kecil, lalu coba lagi."
      : "Email atau password salah. Periksa huruf besar/kecil, lalu coba lagi. Lupa password? Minta owner mengaturnya ulang.",
    field: "password",
  };
}

export async function logout() {
  await destroySession("user");
  await kirimNotif({ nada: "sukses", judul: "Anda sudah keluar", pesan: "Terima kasih sudah mampir ke Jati Kembang." });
  redirect("/");
}

export async function logoutAdmin() {
  await destroySession("admin");
  await kirimNotif({ nada: "sukses", judul: "Anda sudah keluar dari panel admin", pesan: "Sesi di perangkat ini sudah ditutup." });
  redirect("/staf/login?peran=admin&keluar=1");
}

export async function logoutSuperadmin() {
  await destroySession("superadmin");
  await kirimNotif({ nada: "sukses", judul: "Anda sudah keluar dari panel superadmin", pesan: "Sesi di perangkat ini sudah ditutup." });
  redirect("/staf/login?peran=superadmin&keluar=1");
}

// [TAMBAHAN] Halaman "Akun saya": pelanggan memperbarui data diri yang dipakai
// sebagai "alamat tersimpan" saat checkout (atribut class User).
export async function simpanProfil(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/akun");
  const kosong = wajib(fd, { nama: "Nama", no_hp: "Nomor HP", alamat: "Alamat", kode_pos: "Kode pos" });
  if (kosong) return { ...kosong, judul: "Data diri belum lengkap" };
  if (!isPhone(str(fd, "no_hp"))) return { error: "Nomor HP tidak valid. Gunakan 8–20 digit angka, contoh 081234567890.", field: "no_hp" };
  if (str(fd, "alamat").length < 10) return { error: "Alamat terlalu singkat. Tulis nama jalan, kelurahan, kecamatan, dan kota.", field: "alamat" };
  if (!isKodePos(str(fd, "kode_pos"))) return { error: "Kode pos harus 5 digit angka.", field: "kode_pos" };
  await execute(`UPDATE "user" SET nama = ?, no_hp = ?, alamat = ?, kode_pos = ? WHERE id_user = ?`, [
    str(fd, "nama"),
    str(fd, "no_hp"),
    str(fd, "alamat"),
    str(fd, "kode_pos"),
    user.id,
  ]);
  revalidatePath("/", "layout");
  // Dari "lengkapi data diri" (mis. setelah daftar dengan Google): kembali ke halaman tujuan.
  const next = safeNext(str(fd, "next"), "");
  if (next) {
    await kirimNotif({ nada: "sukses", judul: "Data diri tersimpan", pesan: "Data Anda sudah lengkap, silakan lanjut belanja." });
    redirect(next);
  }
  return { ok: "Nama, nomor HP, dan alamat Anda sudah diperbarui.", judul: "Data diri tersimpan" };
}

/** [TAMBAHAN] Pelanggan mengganti foto profil sendiri (JPG/PNG/WEBP, maks. 2 MB). */
export async function ubahFotoProfil(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/akun");
  const file = fd.get("foto");
  if (!isUploadedFile(file)) return { error: "Pilih fotonya dulu.", field: "foto", judul: "Foto belum dipilih" };
  const simpan = await saveUpload(file, "avatar", `pelanggan-${user.id}-${Date.now().toString(36)}`);
  if ("error" in simpan) return { error: simpan.error, field: "foto", judul: "Foto tidak dapat diunggah" };
  const lama = await queryOne<{ foto: string | null }>(`SELECT foto FROM "user" WHERE id_user = ?`, [user.id]);
  await execute(`UPDATE "user" SET foto = ? WHERE id_user = ?`, [simpan.fileName, user.id]);
  await deleteUpload("avatar", lama?.foto);
  revalidatePath("/", "layout");
  return { ok: "Foto profil baru sudah tampil di akun Anda.", judul: "Foto profil diperbarui" };
}

/** [TAMBAHAN] Menghapus foto unggahan: kembali ke foto akun Google (bila ada) atau inisial nama. */
export async function hapusFotoProfil(): Promise<FormState> {
  const user = await requireUser("/akun");
  const akun = await queryOne<{ foto: string | null; foto_google: string | null }>(`SELECT foto, foto_google FROM "user" WHERE id_user = ?`, [user.id]);
  if (!akun?.foto) return { error: "Belum ada foto unggahan yang bisa dihapus." };
  await execute(`UPDATE "user" SET foto = NULL WHERE id_user = ?`, [user.id]);
  await deleteUpload("avatar", akun.foto);
  revalidatePath("/", "layout");
  return {
    ok: akun.foto_google ? "Foto profil kembali memakai foto akun Google Anda." : "Foto profil kembali ke inisial nama.",
    judul: "Foto profil dihapus",
  };
}

export async function ubahPasswordPelanggan(_prev: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/akun");
  const akun = await queryOne<{ password: string }>(`SELECT password FROM "user" WHERE id_user = ?`, [user.id]);
  if (!akun) return { error: "Akun tidak ditemukan." };
  // Akun yang dibuat lewat Google belum punya password: boleh membuat password tanpa password lama.
  const tanpaPassword = akun.password.startsWith(PASSWORD_GOOGLE);
  if (!tanpaPassword && !(await verifyPassword(str(fd, "password_lama"), akun.password))) return { error: "Password lama salah.", field: "password_lama" };
  const baru = str(fd, "password");
  if (baru.length < 8) return { error: "Password baru minimal 8 karakter.", field: "password" };
  if (baru !== str(fd, "konfirmasi")) return { error: "Konfirmasi password tidak sama dengan password baru.", field: "konfirmasi" };
  await execute(`UPDATE "user" SET password = ? WHERE id_user = ?`, [await hashPassword(baru), user.id]);
  revalidatePath("/akun");
  return {
    ok: tanpaPassword ? "Anda kini juga dapat masuk dengan email dan password." : "Gunakan password baru saat masuk berikutnya.",
    judul: tanpaPassword ? "Password berhasil dibuat" : "Password berhasil diganti",
  };
}
