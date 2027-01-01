"use server";

import { hashPassword, requireSuperadmin } from "@/lib/auth";
import { execute, isDuplicateError, queryOne } from "@/lib/db";
import { type FormState, int, isEmail, isKodePos, isPhone, str, wajib } from "@/lib/form";
import { ambilDataGoogle } from "@/lib/data-google";
import { simpanCatatanHarian } from "@/lib/catatan-harian";
import { putuskanAkunGoogle } from "@/lib/google-hubung";
import { lupakan } from "@/lib/ingatan";
import { gagalPanel, selesaiPanel } from "@/lib/notif-server";
import { deleteUpload, isUploadedFile, saveUpload } from "@/lib/upload";

/*
 * Server action Superadmin (Owner) — Tabel 3.5, Activity Diagram 7,
 * Sequence Diagram 3.20. Setiap aksi memeriksa sesi Superadmin.
 */

const selesai = selesaiPanel;
const gagal = gagalPanel;

function cekPassword(fd: FormData, wajib: boolean): string | null | { error: string; field: string } {
  const pw = str(fd, "password");
  if (!pw) return wajib ? { error: "Password wajib diisi saat menambah akun.", field: "password" } : null;
  if (pw.length < 8) return { error: "Password minimal 8 karakter.", field: "password" };
  if (pw !== str(fd, "konfirmasi")) return { error: "Konfirmasi password tidak sama dengan password.", field: "konfirmasi" };
  return pw;
}

// ---------------------------------------------------------------------------
// Data Admin / Karyawan (Wireframe S03)
// ---------------------------------------------------------------------------
export async function simpanAdmin(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const id = int(fd, "id_admin") || 0;
  const kosong = wajib(fd, { nama: "Nama", email: "Email" });
  if (kosong) return kosong;
  const email = str(fd, "email").toLowerCase();
  if (!isEmail(email)) return { error: "Format email tidak valid (contoh: nama@jatikembang.com).", field: "email" };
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
    if (isDuplicateError(err)) return { error: "Email sudah dipakai akun admin lain.", field: "email" };
    throw err;
  }
  return selesai("/superadmin/karyawan", id ? "Akun admin berhasil diubah." : "Akun admin berhasil ditambahkan.");
}

export async function hapusAdmin(fd: FormData) {
  await requireSuperadmin();
  await execute("DELETE FROM admin WHERE id_admin = ?", [int(fd, "id_admin")]);
  return selesai("/superadmin/karyawan", "Akun admin dihapus", { nada: "bahaya", ikon: "hapus", pesan: "Akun tersebut tidak dapat lagi mengakses panel admin." });
}

// ---------------------------------------------------------------------------
// Data User / Pelanggan (Wireframe S04)
// ---------------------------------------------------------------------------
export async function simpanUser(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const id = int(fd, "id_user") || 0;
  const kosong = wajib(fd, { nama: "Nama", email: "Email", no_hp: "Nomor HP", kode_pos: "Kode pos", alamat: "Alamat" });
  if (kosong) return kosong;
  const email = str(fd, "email").toLowerCase();
  if (!isEmail(email)) return { error: "Format email tidak valid (contoh: nama@gmail.com).", field: "email" };
  if (!isPhone(str(fd, "no_hp"))) return { error: "Nomor HP tidak valid (contoh: 081234567890).", field: "no_hp" };
  if (!isKodePos(str(fd, "kode_pos"))) return { error: "Kode pos harus 5 digit angka.", field: "kode_pos" };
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
    if (isDuplicateError(err)) return { error: "Email sudah dipakai pelanggan lain.", field: "email" };
    throw err;
  }
  return selesai("/superadmin/pelanggan", id ? "Data pelanggan berhasil diubah." : "Pelanggan berhasil ditambahkan.");
}

export async function hapusUser(fd: FormData) {
  await requireSuperadmin();
  const id = int(fd, "id_user");
  // Riwayat transaksi tidak dihapus (Wireframe S04: periksa keterkaitan transaksi sebelum menghapus).
  const transaksi = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM pesanan WHERE id_user = ?", [id]);
  if (transaksi && transaksi.n > 0) {
    return gagal("/superadmin/pelanggan", `Pelanggan memiliki ${transaksi.n} riwayat pesanan sehingga tidak dapat dihapus.`);
  }
  await execute(`DELETE FROM "user" WHERE id_user = ?`, [id]);
  return selesai("/superadmin/pelanggan", "Akun pelanggan dihapus", { nada: "bahaya", ikon: "hapus" });
}

// ---------------------------------------------------------------------------
// Pengaturan website (Wireframe S05)
// ---------------------------------------------------------------------------
export async function simpanPengaturan(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const kosong = wajib(fd, { nama_website: "Nama website", alamat: "Alamat", informasi_footer: "Informasi footer" });
  if (kosong) return kosong;
  const ga = str(fd, "ga_measurement_id").toUpperCase();
  if (ga && !/^G-[A-Z0-9]{4,20}$/.test(ga)) return { error: "Measurement ID Google Analytics 4 berformat G-XXXXXXX.", field: "ga_measurement_id" };
  const gsc = str(fd, "google_site_verification").replace(/^.*content="([^"]+)".*$/, "$1");
  if (gsc && !/^[A-Za-z0-9_-]{10,100}$/.test(gsc)) {
    return { error: "Kode verifikasi Search Console tidak valid (isi nilai content dari tag meta).", field: "google_site_verification" };
  }

  const maintenance = fd.get("maintenance_aktif") === "on";

  const lama = await queryOne<{ id_pengaturan: number; logo: string | null }>(
    "SELECT id_pengaturan, logo FROM pengaturan_website ORDER BY id_pengaturan LIMIT 1",
  );
  let logo = lama?.logo ?? null;
  const file = fd.get("logo");
  if (isUploadedFile(file)) {
    const saved = await saveUpload(file, "logo", `logo-${str(fd, "nama_website")}`);
    if ("error" in saved) return { error: saved.error, field: "logo" };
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
    maintenance ? 1 : 0,
    str(fd, "maintenance_pesan").slice(0, 300) || null,
  ];
  if (lama) {
    await execute(
      `UPDATE pengaturan_website SET nama_website=?, logo=?, kontak=?, alamat=?, informasi_footer=?, info_transfer_manual=?,
       google_site_verification=?, ga_measurement_id=?, maintenance_aktif=?, maintenance_pesan=? WHERE id_pengaturan=?`,
      [...values, lama.id_pengaturan],
    );
  } else {
    await execute(
      `INSERT INTO pengaturan_website (nama_website, logo, kontak, alamat, informasi_footer, info_transfer_manual,
       google_site_verification, ga_measurement_id, maintenance_aktif, maintenance_pesan) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      values,
    );
  }
  return selesai("/superadmin/pengaturan", "Pengaturan website disimpan", {
    pesan: maintenance
      ? "Mode maintenance aktif: pengunjung tetap bisa melihat produk, tetapi tidak bisa membeli."
      : "Perubahan langsung tampil di header, footer, dan halaman pelanggan.",
    nada: maintenance ? "peringatan" : undefined,
  });
}

/**
 * [TAMBAHAN] Tombol cepat "Tutup toko / Buka toko" di Dashboard Superadmin.
 * Hanya mengubah saklar maintenance; pesan untuk pengunjung tetap diatur di halaman Pengaturan.
 */
export async function aturMaintenance(fd: FormData) {
  await requireSuperadmin();
  const tutup = str(fd, "aksi") === "tutup";
  const kembali = str(fd, "kembali").startsWith("/superadmin") ? str(fd, "kembali") : "/superadmin";
  const baris = await queryOne<{ id_pengaturan: number }>("SELECT id_pengaturan FROM pengaturan_website ORDER BY id_pengaturan LIMIT 1");
  if (!baris) return gagal(kembali, "Simpan halaman Pengaturan website sekali dulu, baru mode maintenance bisa diatur.");
  await execute("UPDATE pengaturan_website SET maintenance_aktif = ? WHERE id_pengaturan = ?", [tutup ? 1 : 0, baris.id_pengaturan]);
  return selesai(kembali, tutup ? "Toko ditutup sementara" : "Toko dibuka kembali", {
    pesan: tutup
      ? "Website tetap bisa dibuka semua orang, tetapi belanja, checkout, dan pembayaran dinonaktifkan."
      : "Pelanggan sudah bisa belanja dan membayar lagi.",
    nada: tutup ? "peringatan" : undefined,
  });
}

export async function simpanLayanan(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireSuperadmin();
  const id = int(fd, "id_layanan") || 0;
  const nama = str(fd, "nama_layanan");
  const biaya = Number(str(fd, "biaya").replace(/[.\s]/g, ""));
  if (!nama) return { error: "Nama layanan wajib diisi.", field: "nama_layanan" };
  if (!str(fd, "biaya") || !Number.isFinite(biaya) || biaya < 0) return { error: "Biaya harus angka 0 atau lebih, tanpa titik (mis. 150000).", field: "biaya" };
  const values = [nama.slice(0, 100), biaya, str(fd, "estimasi").slice(0, 100) || null, fd.get("aktif") === "on" ? 1 : 0];
  if (id) await execute("UPDATE layanan_pengantaran SET nama_layanan=?, biaya=?, estimasi=?, aktif=? WHERE id_layanan=?", [...values, id]);
  else await execute("INSERT INTO layanan_pengantaran (nama_layanan, biaya, estimasi, aktif) VALUES (?,?,?,?)", values);
  return selesai("/superadmin/pengaturan", id ? "Layanan pengantaran diubah" : "Layanan pengantaran ditambahkan", {
    pesan: fd.get("aktif") === "on" ? "Layanan ini muncul sebagai pilihan saat pelanggan checkout." : "Layanan nonaktif, tidak tampil saat checkout.",
  });
}

export async function hapusLayanan(fd: FormData) {
  await requireSuperadmin();
  await execute("DELETE FROM layanan_pengantaran WHERE id_layanan = ?", [int(fd, "id_layanan")]);
  return selesai("/superadmin/pengaturan", "Layanan pengantaran dihapus", { nada: "bahaya", ikon: "hapus" });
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
  if (fase !== "sebelum" && fase !== "sesudah") return { error: "Pilih fase: sebelum atau sesudah optimasi.", field: "fase" };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(mulai) || !/^\d{4}-\d{2}-\d{2}$/.test(akhir) || mulai > akhir) {
    return { error: "Periode tidak valid (tanggal awal tidak boleh melebihi tanggal akhir).", field: "periode_selesai" };
  }
  if (!(impressions >= 0) || !(clicks >= 0)) return { error: "Impressions dan clicks harus angka 0 atau lebih.", field: "impressions" };
  if (clicks > impressions) return { error: "Clicks tidak boleh melebihi impressions.", field: "clicks" };
  if (!Number.isFinite(posisi) || posisi < 0) return { error: "Average position harus angka (mis. 3,3).", field: "average_position" };
  await execute(
    "INSERT INTO catatan_seo (fase, periode_mulai, periode_selesai, impressions, clicks, average_position, catatan) VALUES (?,?,?,?,?,?,?)",
    [fase, mulai, akhir, impressions, clicks, posisi, str(fd, "catatan") || null],
  );
  return selesai("/superadmin/monitoring-seo", "Data Search Console dicatat.");
}

/** [TAMBAHAN] Memutus akun Google yang dipakai membaca Search Console & Analytics (izinnya juga dicabut di Google). */
export async function putuskanGoogle() {
  await requireSuperadmin();
  await putuskanAkunGoogle();
  lupakan();
  return selesai("/superadmin/monitoring-seo", "Akun Google diputuskan", { nada: "bahaya", pesan: "Panel berhenti membaca data Google sampai akun dihubungkan lagi." });
}

/** [TAMBAHAN] Mengambil ulang catatan harian Google sekarang juga (selain jadwal otomatis setiap jam). */
export async function ambilCatatanHarianSekarang() {
  await requireSuperadmin();
  const hasil = await simpanCatatanHarian();
  if (!hasil.ok) return gagal("/superadmin/monitoring-seo", hasil.pesan);
  return selesai("/superadmin/monitoring-seo", `Catatan harian diperbarui (${hasil.jumlah} hari)`);
}

/** [TAMBAHAN] Menyimpan angka asli Search Console (dari API Google) untuk periode terpilih ke catatan_seo. */
export async function simpanCatatanDariGoogle(fd: FormData) {
  await requireSuperadmin();
  const fase = str(fd, "fase");
  if (fase !== "sebelum" && fase !== "sesudah") return gagal("/superadmin/monitoring-seo", "Pilih fase: sebelum atau sesudah optimasi.");
  const data = await ambilDataGoogle(str(fd, "periode"));
  if (data.periode.belumMulai) return gagal("/superadmin/monitoring-seo", "Periode ini belum dimulai, belum ada angka untuk disimpan.");
  if (data.gsc.status !== "ok") {
    return gagal("/superadmin/monitoring-seo", data.gsc.status === "gagal" ? data.gsc.pesan : "Search Console belum terhubung.");
  }
  const g = data.gsc.data;
  const diambil = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" }).format(new Date());
  await execute(
    "INSERT INTO catatan_seo (fase, periode_mulai, periode_selesai, impressions, clicks, average_position, catatan) VALUES (?,?,?,?,?,?,?)",
    [fase, data.periode.dari, data.periode.sampai, g.tayangan, g.klik, Math.round(g.posisi * 100) / 100, `Otomatis dari Search Console, diambil ${diambil}`],
  );
  return selesai("/superadmin/monitoring-seo", "Angka Search Console disimpan ke catatan");
}

export async function hapusCatatanSeo(fd: FormData) {
  await requireSuperadmin();
  await execute("DELETE FROM catatan_seo WHERE id_catatan = ?", [int(fd, "id_catatan")]);
  return selesai("/superadmin/monitoring-seo", "Catatan dihapus", { nada: "bahaya", ikon: "hapus" });
}
