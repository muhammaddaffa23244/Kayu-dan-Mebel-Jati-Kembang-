"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { hashPassword, requireSuperadmin, verifyPassword } from "@/lib/auth";
import { execute, isDuplicateError, queryOne } from "@/lib/db";
import { type FormState, int, isEmail, isKodePos, isPhone, missing, str } from "@/lib/form";
import { deleteUpload, isUploadedFile, saveUpload } from "@/lib/upload";

/*
 * Server action Superadmin (Owner) — Tabel 3.5, Activity Diagram 7,
 * Sequence Diagram 3.20. Setiap aksi memeriksa sesi Superadmin.
 */

function selesai(path: string, pesan: string): never {
  revalidatePath("/", "layout");
  redirect(`${path}${path.includes("?") ? "&" : "?"}pesan=${encodeURIComponent(pesan)}`);
}

function gagal(path: string, galat: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}galat=${encodeURIComponent(galat)}`);
}

function cekPassword(fd: FormData, wajib: boolean): string | null | { error: string } {
  const pw = str(fd, "password");
  if (!pw) return wajib ? { error: "Password wajib diisi saat menambah akun." } : null;
  if (pw.length < 8) return { error: "Password minimal 8 karakter." };
  if (pw !== str(fd, "konfirmasi")) return { error: "Konfirmasi password tidak sama." };
  return pw;
}

// ---------------------------------------------------------------------------
// Data Admin / Karyawan (Wireframe S03)
// ---------------------------------------------------------------------------
export async function simpanAdmin(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const id = int(fd, "id_admin") || 0;
  const kosong = missing(fd, { nama: "Nama", email: "Email" });
  if (kosong) return { error: `${kosong} wajib diisi.` };
  const email = str(fd, "email").toLowerCase();
  if (!isEmail(email)) return { error: "Format email tidak valid." };
  const pw = cekPassword(fd, !id);
  if (pw && typeof pw === "object") return pw;
  try {
    if (id) {
      await execute("UPDATE admin SET nama = ?, email = ? WHERE id_admin = ?", [str(fd, "nama"), email, id]);
      if (pw) await execute("UPDATE admin SET password = ? WHERE id_admin = ?", [await hashPassword(pw), id]);
    } else {
      await execute("INSERT INTO admin (nama, email, password) VALUES (?,?,?)", [str(fd, "nama"), email, await hashPassword(pw as string)]);
    }
  } catch (err) {
    if (isDuplicateError(err)) return { error: "Email sudah dipakai akun admin lain." };
    throw err;
  }
  selesai("/superadmin/karyawan", id ? "Akun admin berhasil diubah." : "Akun admin berhasil ditambahkan.");
}

export async function hapusAdmin(fd: FormData) {
  await requireSuperadmin();
  await execute("DELETE FROM admin WHERE id_admin = ?", [int(fd, "id_admin")]);
  selesai("/superadmin/karyawan", "Akun admin dihapus dan tidak dapat lagi mengakses area admin.");
}

// ---------------------------------------------------------------------------
// Data User / Pelanggan (Wireframe S04)
// ---------------------------------------------------------------------------
export async function simpanUser(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const id = int(fd, "id_user") || 0;
  const kosong = missing(fd, { nama: "Nama", email: "Email", no_hp: "Nomor HP", alamat: "Alamat", kode_pos: "Kode pos" });
  if (kosong) return { error: `${kosong} wajib diisi.` };
  const email = str(fd, "email").toLowerCase();
  if (!isEmail(email)) return { error: "Format email tidak valid." };
  if (!isPhone(str(fd, "no_hp"))) return { error: "Nomor HP tidak valid." };
  if (!isKodePos(str(fd, "kode_pos"))) return { error: "Kode pos harus 5 digit angka." };
  const pw = cekPassword(fd, !id);
  if (pw && typeof pw === "object") return pw;
  const values = [str(fd, "nama"), email, str(fd, "no_hp"), str(fd, "alamat"), str(fd, "kode_pos")];
  try {
    if (id) {
      await execute(`UPDATE "user" SET nama=?, email=?, no_hp=?, alamat=?, kode_pos=? WHERE id_user=?`, [...values, id]);
      if (pw) await execute(`UPDATE "user" SET password = ? WHERE id_user = ?`, [await hashPassword(pw), id]);
    } else {
      await execute(`INSERT INTO "user" (nama, email, no_hp, alamat, kode_pos, password) VALUES (?,?,?,?,?,?)`, [
        ...values,
        await hashPassword(pw as string),
      ]);
    }
  } catch (err) {
    if (isDuplicateError(err)) return { error: "Email sudah dipakai pelanggan lain." };
    throw err;
  }
  selesai("/superadmin/pelanggan", id ? "Data pelanggan berhasil diubah." : "Pelanggan berhasil ditambahkan.");
}

export async function hapusUser(fd: FormData) {
  await requireSuperadmin();
  const id = int(fd, "id_user");
  // Riwayat transaksi tidak dihapus (Wireframe S04: periksa keterkaitan transaksi sebelum menghapus).
  const transaksi = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM pesanan WHERE id_user = ?", [id]);
  if (transaksi && transaksi.n > 0) {
    gagal("/superadmin/pelanggan", `Pelanggan memiliki ${transaksi.n} riwayat pesanan sehingga tidak dapat dihapus.`);
  }
  await execute(`DELETE FROM "user" WHERE id_user = ?`, [id]);
  selesai("/superadmin/pelanggan", "Akun pelanggan dihapus.");
}

// ---------------------------------------------------------------------------
// Pengaturan website (Wireframe S05)
// ---------------------------------------------------------------------------
export async function simpanPengaturan(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const kosong = missing(fd, { nama_website: "Nama website", alamat: "Alamat", informasi_footer: "Informasi footer" });
  if (kosong) return { error: `${kosong} wajib diisi.` };
  const ga = str(fd, "ga_measurement_id");
  if (ga && !/^G-[A-Z0-9]{4,20}$/.test(ga)) return { error: "Measurement ID Google Analytics 4 berformat G-XXXXXXX." };
  const gsc = str(fd, "google_site_verification").replace(/^.*content="([^"]+)".*$/, "$1");
  if (gsc && !/^[A-Za-z0-9_-]{10,100}$/.test(gsc)) return { error: "Kode verifikasi Search Console tidak valid (isi nilai content dari tag meta)." };

  const lama = await queryOne<{ id_pengaturan: number; logo: string | null }>(
    "SELECT id_pengaturan, logo FROM pengaturan_website ORDER BY id_pengaturan LIMIT 1",
  );
  let logo = lama?.logo ?? null;
  const file = fd.get("logo");
  if (isUploadedFile(file)) {
    const saved = await saveUpload(file, "logo", `logo-${str(fd, "nama_website")}`);
    if ("error" in saved) return { error: saved.error };
    if (lama?.logo) await deleteUpload("logo", lama.logo);
    logo = saved.fileName;
  }
  if (fd.get("hapus_logo") === "on" && lama?.logo) {
    await deleteUpload("logo", lama.logo);
    logo = null;
  }

  const values = [
    str(fd, "nama_website").slice(0, 100),
    logo,
    str(fd, "kontak") || null,
    str(fd, "alamat"),
    str(fd, "informasi_footer"),
    str(fd, "info_transfer_manual") || null,
    gsc || null,
    ga || null,
  ];
  if (lama) {
    await execute(
      `UPDATE pengaturan_website SET nama_website=?, logo=?, kontak=?, alamat=?, informasi_footer=?, info_transfer_manual=?,
       google_site_verification=?, ga_measurement_id=? WHERE id_pengaturan=?`,
      [...values, lama.id_pengaturan],
    );
  } else {
    await execute(
      `INSERT INTO pengaturan_website (nama_website, logo, kontak, alamat, informasi_footer, info_transfer_manual,
       google_site_verification, ga_measurement_id) VALUES (?,?,?,?,?,?,?,?)`,
      values,
    );
  }
  revalidatePath("/", "layout");
  return { ok: "Pengaturan website berhasil disimpan." };
}

export async function simpanLayanan(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const id = int(fd, "id_layanan") || 0;
  const nama = str(fd, "nama_layanan");
  const biaya = Number(str(fd, "biaya").replace(/[.\s]/g, ""));
  if (!nama) return { error: "Nama layanan wajib diisi." };
  if (!Number.isFinite(biaya) || biaya < 0) return { error: "Biaya harus angka 0 atau lebih." };
  const values = [nama.slice(0, 100), biaya, str(fd, "estimasi").slice(0, 100) || null, fd.get("aktif") === "on" ? 1 : 0];
  if (id) await execute("UPDATE layanan_pengantaran SET nama_layanan=?, biaya=?, estimasi=?, aktif=? WHERE id_layanan=?", [...values, id]);
  else await execute("INSERT INTO layanan_pengantaran (nama_layanan, biaya, estimasi, aktif) VALUES (?,?,?,?)", values);
  selesai("/superadmin/pengaturan", "Layanan pengantaran disimpan.");
}

export async function hapusLayanan(fd: FormData) {
  await requireSuperadmin();
  await execute("DELETE FROM layanan_pengantaran WHERE id_layanan = ?", [int(fd, "id_layanan")]);
  selesai("/superadmin/pengaturan", "Layanan pengantaran dihapus.");
}

export async function ubahPasswordSaya(_prev: FormState, fd: FormData): Promise<FormState> {
  const owner = await requireSuperadmin();
  const akun = await queryOne<{ password: string }>("SELECT password FROM superadmin WHERE id_superadmin = ?", [owner.id]);
  if (!akun || !(await verifyPassword(str(fd, "password_lama"), akun.password))) return { error: "Password lama salah." };
  const pw = cekPassword(fd, true);
  if (typeof pw === "object" && pw) return pw;
  await execute("UPDATE superadmin SET password = ? WHERE id_superadmin = ?", [await hashPassword(pw as string), owner.id]);
  return { ok: "Password berhasil diganti." };
}

// ---------------------------------------------------------------------------
// Monitoring & evaluasi SEO — catatan data Google Search Console (Subbab 3.8.2)
// ---------------------------------------------------------------------------
export async function simpanCatatanSeo(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const fase = str(fd, "fase");
  const mulai = str(fd, "periode_mulai");
  const akhir = str(fd, "periode_selesai");
  const impressions = int(fd, "impressions");
  const clicks = int(fd, "clicks");
  const posisi = Number(str(fd, "average_position").replace(",", "."));
  if (fase !== "sebelum" && fase !== "sesudah") return { error: "Pilih fase: sebelum atau sesudah optimasi." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(mulai) || !/^\d{4}-\d{2}-\d{2}$/.test(akhir) || mulai > akhir) {
    return { error: "Periode tidak valid (tanggal awal tidak boleh melebihi tanggal akhir)." };
  }
  if (!(impressions >= 0) || !(clicks >= 0)) return { error: "Impressions dan clicks harus angka 0 atau lebih." };
  if (clicks > impressions) return { error: "Clicks tidak boleh melebihi impressions." };
  if (!Number.isFinite(posisi) || posisi < 0) return { error: "Average position harus angka (mis. 3,3)." };
  await execute(
    "INSERT INTO catatan_seo (fase, periode_mulai, periode_selesai, impressions, clicks, average_position, catatan) VALUES (?,?,?,?,?,?,?)",
    [fase, mulai, akhir, impressions, clicks, posisi, str(fd, "catatan") || null],
  );
  selesai("/superadmin/monitoring-seo", "Data Search Console dicatat.");
}

export async function hapusCatatanSeo(fd: FormData) {
  await requireSuperadmin();
  await execute("DELETE FROM catatan_seo WHERE id_catatan = ?", [int(fd, "id_catatan")]);
  selesai("/superadmin/monitoring-seo", "Catatan dihapus.");
}
