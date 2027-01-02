"use server";

import { revalidatePath, updateTag } from "next/cache";
import { TAG_PUBLIK } from "@/lib/cache-publik";
import { hashPassword, requireStaff, verifyPassword } from "@/lib/auth";
import { execute, isDuplicateError, isForeignKeyError, queryOne, transaction } from "@/lib/db";
import { slugify } from "@/lib/format";
import { type FormState, int, isEmail, isSlug, str, wajib } from "@/lib/form";
import { gagalPanel, selesaiPanel } from "@/lib/notif-server";
import { terapkanHasilPembayaran } from "@/lib/payment";
import { getHalamanStatis } from "@/lib/seo";
import { lengkapiDeskripsiDraf, susunDrafSeoBaru } from "@/lib/seo-draf";
import { deleteUpload, isUploadedFile, saveUpload } from "@/lib/upload";

/*
 * Server action Admin (Karyawan) — Tabel 3.4, Activity Diagram 4–6,
 * Sequence Diagram 3.17–3.19. Setiap aksi memeriksa sesi Admin/Superadmin.
 */

const selesai = selesaiPanel;
const gagal = gagalPanel;

async function slugUnik(table: "produk" | "kategori", base: string, kecualiId?: number): Promise<string> {
  const idCol = table === "produk" ? "id_produk" : "id_kategori";
  const awal = base || table;
  let slug = awal;
  for (let n = 2; ; n++) {
    const ada = await queryOne<{ id: number }>(`SELECT ${idCol} AS id FROM ${table} WHERE slug = ?`, [slug]);
    if (!ada || ada.id === kecualiId) return slug;
    slug = `${awal}-${n}`;
  }
}

// ---------------------------------------------------------------------------
// Produk (Activity Diagram 5, Wireframe A03 / A04)
// ---------------------------------------------------------------------------
export async function simpanProduk(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  const id = int(fd, "id_produk") || 0;
  const kosong = wajib(fd, {
    nama_produk: "Nama produk",
    id_kategori: "Kategori",
    harga: "Harga",
    ukuran: "Ukuran",
    spesifikasi: "Spesifikasi",
    deskripsi: "Deskripsi",
  });
  if (kosong) return kosong;

  const harga = Number(str(fd, "harga").replace(/[.\s]/g, "").replace(",", "."));
  if (!Number.isFinite(harga) || harga <= 0) return { error: "Harga harus berupa angka positif, mis. 1500000.", field: "harga" };
  if (harga > 9_999_999_999) return { error: "Harga terlalu besar.", field: "harga" };
  const idKategori = int(fd, "id_kategori");
  if (!(await queryOne("SELECT 1 FROM kategori WHERE id_kategori = ?", [idKategori]))) return { error: "Kategori tidak valid.", field: "id_kategori" };

  const nama = str(fd, "nama_produk").slice(0, 150);
  const alt = str(fd, "alt_gambar").slice(0, 255) || null;
  const lama = id ? await queryOne<{ gambar: string | null; slug: string }>("SELECT gambar, slug FROM produk WHERE id_produk = ?", [id]) : null;
  if (id && !lama) return { error: "Produk tidak ditemukan." };

  let gambar = lama?.gambar ?? null;
  const file = fd.get("gambar");
  if (isUploadedFile(file)) {
    // Image SEO: nama file deskriptif dari isian "Nama file" atau nama produk.
    const saved = await saveUpload(file, "produk", str(fd, "nama_file") || nama);
    if ("error" in saved) return { error: saved.error, field: "gambar" };
    if (lama?.gambar) await deleteUpload("produk", lama.gambar);
    gambar = saved.fileName;
  }

  const values = [idKategori, nama, harga, str(fd, "ukuran").slice(0, 100), str(fd, "spesifikasi"), str(fd, "deskripsi"), gambar, alt];
  if (id) {
    await execute(
      `UPDATE produk SET id_kategori=?, nama_produk=?, harga=?, ukuran=?, spesifikasi=?, deskripsi=?, gambar=?, alt_gambar=?
       WHERE id_produk=?`,
      [...values, id],
    );
    // Menyelaraskan alt image pada konten SEO produk (bila ada).
    if (alt) await execute("UPDATE konten_seo SET alt_image = ? WHERE id_produk = ?", [alt, id]);
    return selesai("/admin/produk", "Produk berhasil diubah", { pesan: `Perubahan "${nama}" langsung tampil di katalog.` });
  }
  const slug = await slugUnik("produk", slugify(nama));
  await execute(
    `INSERT INTO produk (id_kategori, nama_produk, harga, ukuran, spesifikasi, deskripsi, gambar, alt_gambar, slug)
     VALUES (?,?,?,?,?,?,?,?,?)`,
    [...values, slug],
  );
  return selesai("/admin/produk", "Produk berhasil ditambahkan", { pesan: `"${nama}" sudah tampil di katalog pelanggan.` });
}

export async function hapusProduk(fd: FormData) {
  await requireStaff();
  const id = int(fd, "id_produk");
  const produk = await queryOne<{ gambar: string | null }>("SELECT gambar FROM produk WHERE id_produk = ?", [id]);
  if (!produk) return gagal("/admin/produk", "Produk tidak ditemukan.");
  try {
    await execute("DELETE FROM produk WHERE id_produk = ?", [id]);
  } catch (err) {
    if (isForeignKeyError(err)) {
      return gagal("/admin/produk", "Produk sudah tercatat dalam riwayat pesanan sehingga tidak dapat dihapus. Ubah datanya bila perlu.");
    }
    throw err;
  }
  await deleteUpload("produk", produk.gambar);
  return selesai("/admin/produk", "Produk berhasil dihapus", { nada: "bahaya", ikon: "hapus", pesan: "Produk tidak lagi tampil di katalog." });
}

// ---------------------------------------------------------------------------
// Kategori (Activity Diagram 5, Wireframe A05)
// ---------------------------------------------------------------------------
export async function simpanKategori(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  const id = int(fd, "id_kategori") || 0;
  const kosong = wajib(fd, { nama_kategori: "Nama kategori", deskripsi: "Deskripsi" });
  if (kosong) return kosong;
  const nama = str(fd, "nama_kategori").slice(0, 100);
  const kembar = await queryOne("SELECT 1 FROM kategori WHERE LOWER(nama_kategori) = LOWER(?) AND id_kategori <> ?", [nama, id]);
  if (kembar) return { error: "Kategori dengan nama ini sudah ada.", field: "nama_kategori" };
  if (id) {
    await execute("UPDATE kategori SET nama_kategori = ?, deskripsi = ? WHERE id_kategori = ?", [nama, str(fd, "deskripsi"), id]);
    return selesai("/admin/kategori", "Kategori berhasil disimpan.");
  }
  const slug = await slugUnik("kategori", slugify(nama));
  await execute("INSERT INTO kategori (nama_kategori, slug, deskripsi) VALUES (?,?,?)", [nama, slug, str(fd, "deskripsi")]);
  return selesai("/admin/kategori", "Kategori berhasil disimpan.");
}

export async function hapusKategori(fd: FormData) {
  await requireStaff();
  const id = int(fd, "id_kategori");
  const kat = await queryOne<{ slug: string }>("SELECT slug FROM kategori WHERE id_kategori = ?", [id]);
  if (!kat) return gagal("/admin/kategori", "Kategori tidak ditemukan.");
  const dipakai = await queryOne<{ n: number }>("SELECT COUNT(*) AS n FROM produk WHERE id_kategori = ?", [id]);
  if (dipakai && dipakai.n > 0) {
    return gagal("/admin/kategori", `Kategori masih dipakai ${dipakai.n} produk. Pindahkan produk ke kategori lain terlebih dahulu.`);
  }
  await execute("DELETE FROM konten_seo WHERE url = ?", [`/kategori/${kat.slug}`]);
  await execute("DELETE FROM kategori WHERE id_kategori = ?", [id]);
  return selesai("/admin/kategori", "Kategori berhasil dihapus", { nada: "bahaya", ikon: "hapus" });
}

// ---------------------------------------------------------------------------
// Pesanan & pengiriman (Activity Diagram 4, Sequence Diagram 3.17, Wireframe A06 / A07)
// ---------------------------------------------------------------------------
export async function verifikasiPembayaran(fd: FormData) {
  await requireStaff();
  const id = int(fd, "id_pesanan");
  const back = `/admin/pesanan/${id}`;
  const p = await queryOne<{ kode_pesanan: string; metode_pembayaran: string; status_pembayaran: string }>(
    `SELECT p.kode_pesanan, pb.metode_pembayaran, pb.status_pembayaran FROM pesanan p
     JOIN pembayaran pb ON pb.id_pesanan = p.id_pesanan WHERE p.id_pesanan = ?`,
    [id],
  );
  if (!p || p.metode_pembayaran !== "transfer_manual" || p.status_pembayaran !== "menunggu_verifikasi") {
    return gagal(back, "Pembayaran ini tidak sedang menunggu verifikasi transfer manual.");
  }
  if (str(fd, "keputusan") === "terima") {
    await terapkanHasilPembayaran(id, "lunas", `TRF-${p.kode_pesanan}`);
    return selesai(back, "Pembayaran diverifikasi: lunas", { pesan: "Pelanggan kini melihat status Lunas dan dapat membuka invoice. Lanjutkan dengan menyiapkan pesanan." });
  }
  await terapkanHasilPembayaran(id, "gagal");
  return selesai(back, "Bukti transfer ditolak", { nada: "bahaya", ikon: "batal", pesan: "Pelanggan melihat pembayaran gagal dan diminta mengulang pembayaran." });
}

/** Admin menandai uang yang masuk dua kali / setelah pesanan dibatalkan sudah dikembalikan ke pelanggan. */
export async function tandaiDanaDikembalikan(fd: FormData) {
  await requireStaff();
  const id = int(fd, "id");
  const idPesanan = int(fd, "id_pesanan");
  const back = `/admin/pesanan/${idPesanan}`;
  const res = await execute(
    "UPDATE pembayaran_bermasalah SET ditangani_pada = NOW() WHERE id = ? AND id_pesanan = ? AND ditangani_pada IS NULL",
    [id, idPesanan],
  );
  if (res.affectedRows !== 1) return gagal(back, "Catatan ini sudah ditandai selesai sebelumnya.");
  return selesai(back, "Pengembalian dana ditandai selesai", { pesan: "Pelanggan melihat bahwa dananya sudah dikembalikan." });
}

export async function ubahStatusPesanan(fd: FormData) {
  await requireStaff();
  const id = int(fd, "id_pesanan");
  const aksi = str(fd, "aksi");
  const back = `/admin/pesanan/${id}`;
  const p = await queryOne<{ status_pesanan: string; metode_pengiriman: string }>(
    "SELECT status_pesanan, metode_pengiriman FROM pesanan WHERE id_pesanan = ?",
    [id],
  );
  if (!p) return gagal("/admin/pesanan", "Pesanan tidak ditemukan.");

  const antar = p.metode_pengiriman === "pengantaran";
  const ubah = async (pesanan: string, pengiriman: string, extra = "", params: (string | null)[] = []) => {
    await transaction(async (tx) => {
      await tx.execute("UPDATE pesanan SET status_pesanan = ? WHERE id_pesanan = ?", [pesanan, id]);
      await tx.execute(`UPDATE pengiriman SET status_pengiriman = ?${extra} WHERE id_pesanan = ?`, [pengiriman, ...params, id]);
    });
  };

  switch (aksi) {
    case "siapkan":
      if (p.status_pesanan !== "dibayar") return gagal(back, "Pesanan hanya dapat disiapkan setelah pembayaran terkonfirmasi.");
      await ubah("disiapkan", "disiapkan");
      return selesai(back, "Status pesanan: disiapkan", { pesan: "Pelanggan melihat pesanannya sedang disiapkan." });
    case "kirim": {
      if (!antar || p.status_pesanan !== "disiapkan") return gagal(back, "Pesanan pengantaran harus berstatus disiapkan.");
      const tgl = str(fd, "tanggal_kirim");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return gagal(back, "Tanggal kirim wajib diisi.");
      await ubah("dikirim", "dikirim", ", tanggal_kirim = ?, no_resi = ?", [tgl, str(fd, "no_resi").slice(0, 100) || null]);
      return selesai(back, "Status pesanan: dikirim", { pesan: "Pelanggan melihat tanggal kirim dan no. resi, lalu dapat mengonfirmasi saat barang diterima." });
    }
    case "diterima":
      if (!antar || p.status_pesanan !== "dikirim") return gagal(back, "Pesanan harus berstatus dikirim.");
      await ubah("selesai", "diterima");
      return selesai(back, "Pesanan selesai", { pesan: "Ditandai diterima. Pelanggan kini dapat memberi ulasan." });
    case "siap_diambil":
      if (antar || p.status_pesanan !== "disiapkan") return gagal(back, "Pesanan pickup harus berstatus disiapkan.");
      await ubah("siap_diambil", "siap_diambil");
      return selesai(back, "Status pesanan: siap diambil", { pesan: "Pelanggan melihat pesanan siap diambil beserta alamat pengambilan." });
    case "diambil": {
      if (antar || p.status_pesanan !== "siap_diambil") return gagal(back, "Pesanan harus berstatus siap diambil.");
      const tgl = str(fd, "tanggal_diambil");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl)) return gagal(back, "Tanggal pengambilan wajib diisi.");
      await ubah("selesai", "diambil", ", tanggal_diambil = ?", [tgl]);
      return selesai(back, "Barang telah diambil", { pesan: "Pesanan selesai. Pelanggan kini dapat memberi ulasan." });
    }
    case "batalkan":
      if (p.status_pesanan !== "menunggu_pembayaran") {
        return gagal(back, "Hanya pesanan yang belum dibayar yang dapat dibatalkan.");
      }
      await execute("UPDATE pesanan SET status_pesanan = 'dibatalkan' WHERE id_pesanan = ?", [id]);
      return selesai(back, "Pesanan dibatalkan", { nada: "bahaya", ikon: "batal", pesan: "Pelanggan melihat pesanan ini berstatus Dibatalkan." });
    default:
      return gagal(back, "Aksi tidak dikenal.");
  }
}

// ---------------------------------------------------------------------------
// Informasi perusahaan (Wireframe A08)
// ---------------------------------------------------------------------------
export async function simpanPerusahaan(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  const kosong = wajib(fd, { nama_perusahaan: "Nama perusahaan", profil: "Profil", alamat: "Alamat" });
  if (kosong) return kosong;
  const email = str(fd, "email");
  const website = str(fd, "website");
  if (email && !isEmail(email)) return { error: "Format email tidak valid (contoh: info@jatikembang.com).", field: "email" };
  if (website && !/^https?:\/\/[^\s]+\.[^\s]+$/.test(website)) return { error: "Website harus diawali http:// atau https://.", field: "website" };
  const values = [
    str(fd, "nama_perusahaan").slice(0, 150),
    str(fd, "profil"),
    str(fd, "alamat"),
    str(fd, "no_telepon").slice(0, 30) || null,
    email || null,
    website || null,
  ];
  const ada = await queryOne<{ id_perusahaan: number }>("SELECT id_perusahaan FROM perusahaan ORDER BY id_perusahaan LIMIT 1");
  if (ada) {
    await execute(
      "UPDATE perusahaan SET nama_perusahaan=?, profil=?, alamat=?, no_telepon=?, email=?, website=? WHERE id_perusahaan=?",
      [...values, ada.id_perusahaan],
    );
  } else {
    await execute("INSERT INTO perusahaan (nama_perusahaan, profil, alamat, no_telepon, email, website) VALUES (?,?,?,?,?,?)", values);
  }
  updateTag(TAG_PUBLIK);
  revalidatePath("/", "layout");
  return { ok: "Informasi perusahaan berhasil disimpan." };
}

// ---------------------------------------------------------------------------
// Konten SEO On-Page (Activity Diagram 6, Sequence Diagram 3.19, Wireframe A09 / A10)
// ---------------------------------------------------------------------------
export async function simpanSeo(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireStaff();
  const id = int(fd, "id_seo") || 0;
  const idProduk = int(fd, "id_produk") || null;

  const kosong = wajib(fd, { keyword: "Keyword", title: "Title / title tag", meta_description: "Meta description", heading: "Heading" });
  if (kosong) return kosong;
  const status = str(fd, "status") === "publikasi" ? "publikasi" : "draf";

  let url: string;
  let slugBaru: string | null = null;
  if (idProduk) {
    const produk = await queryOne<{ slug: string }>("SELECT slug FROM produk WHERE id_produk = ?", [idProduk]);
    if (!produk) return { error: "Produk tidak ditemukan.", field: "id_produk" };
    slugBaru = str(fd, "slug").toLowerCase();
    if (!isSlug(slugBaru)) return { error: "Slug harus berupa huruf kecil, angka, dan tanda hubung (mis. gawang-pintu-jati).", field: "slug" };
    const bentrok = await queryOne<{ id_produk: number }>("SELECT id_produk FROM produk WHERE slug = ? AND id_produk <> ?", [slugBaru, idProduk]);
    if (bentrok) return { error: "Slug sudah dipakai produk lain.", field: "slug" };
    // Draf tidak boleh mengubah halaman live: URL produk baru berubah saat konten dipublikasikan.
    if (status === "draf" && slugBaru !== produk.slug) {
      return { error: "Slug baru hanya bisa disimpan dengan status Publikasi, supaya URL produk tidak berubah selama masih draf.", field: "slug" };
    }
    if (!str(fd, "alt_image")) return { error: "Alt image wajib diisi untuk halaman produk.", field: "alt_image" };
    if (fd.has("deskripsi_seo") && !str(fd, "deskripsi_seo")) return { error: "Deskripsi produk wajib diisi.", field: "deskripsi_seo" };
    url = `/produk/${slugBaru}`;
  } else {
    url = str(fd, "url_halaman");
    const halaman = await getHalamanStatis();
    if (!halaman.some((h) => h.url === url)) return { error: "Pilih produk atau halaman target.", field: "url_halaman" };
  }

  const internal = str(fd, "internal_link");
  if (internal && !/^\/[a-z0-9\-/]*$/.test(internal)) {
    return { error: "Internal link harus berupa URL internal, mis. /produk/kusen-pintu-jati (bukan URL eksternal).", field: "internal_link" };
  }
  if (internal && internal === url) return { error: "Internal link tidak boleh menaut ke halaman itu sendiri.", field: "internal_link" };

  const values = [
    idProduk,
    str(fd, "keyword").slice(0, 150),
    str(fd, "title").slice(0, 150),
    str(fd, "meta_description").slice(0, 300),
    str(fd, "heading").slice(0, 150),
    url,
    str(fd, "alt_image").slice(0, 255) || null,
    internal || null,
    // Tabel 3.9 no. 4: deskripsi produk dikelola dari dashboard SEO. Disimpan di konten_seo dan baru tampil saat publikasi.
    str(fd, "deskripsi_seo").slice(0, 5000) || null,
    status,
  ];

  try {
    await transaction(async (tx) => {
      // Slug dan alt gambar produk hanya diubah saat publikasi, supaya draf tidak mengubah halaman live.
      if (idProduk && slugBaru && status === "publikasi") {
        const lama = await tx.queryOne<{ slug: string }>("SELECT slug FROM produk WHERE id_produk = ?", [idProduk]);
        await tx.execute("UPDATE produk SET slug = ?, alt_gambar = ? WHERE id_produk = ?", [slugBaru, str(fd, "alt_image"), idProduk]);
        if (lama && lama.slug !== slugBaru) {
          // Internal link yang menunjuk URL lama ikut diperbarui.
          await tx.execute("UPDATE konten_seo SET internal_link = ? WHERE internal_link = ?", [url, `/produk/${lama.slug}`]);
        }
      }
      if (id) {
        await tx.execute(
          `UPDATE konten_seo SET id_produk=?, keyword=?, title=?, meta_description=?, heading=?, url=?, alt_image=?, internal_link=?, deskripsi=?, status=?,
             diperbarui_pada = NOW()
           WHERE id_seo=?`,
          [...values, id],
        );
      } else {
        await tx.execute(
          `INSERT INTO konten_seo (id_produk, keyword, title, meta_description, heading, url, alt_image, internal_link, deskripsi, status)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          values,
        );
      }
    });
  } catch (err) {
    if (isDuplicateError(err)) return { error: "Halaman/produk ini sudah memiliki konten SEO. Ubah konten yang sudah ada.", field: idProduk ? "id_produk" : "url_halaman" };
    throw err;
  }
  return selesai("/admin/seo", id ? "Konten SEO berhasil diubah." : "Konten SEO berhasil ditambahkan.");
}

export async function hapusSeo(fd: FormData) {
  await requireStaff();
  await execute("DELETE FROM konten_seo WHERE id_seo = ?", [int(fd, "id_seo")]);
  return selesai("/admin/seo", "Konten SEO dihapus", { nada: "bahaya", ikon: "hapus", pesan: "Halaman kembali memakai metadata bawaan." });
}

/**
 * [TAMBAHAN] Draf SEO otomatis: semua halaman yang belum punya konten SEO diberi draf sekaligus.
 * Status "draf", jadi halaman publik belum berubah sampai admin mempublikasikannya.
 */
export async function buatDrafSeoOtomatis() {
  await requireStaff();
  const draf = await susunDrafSeoBaru();
  let dibuat = 0;
  if (draf.length > 0) {
    await transaction(async (tx) => {
      for (const d of draf) {
        const r = await tx.execute(
          `INSERT INTO konten_seo (id_produk, keyword, title, meta_description, heading, url, alt_image, internal_link, deskripsi, status)
           VALUES (?,?,?,?,?,?,?,?,?, 'draf') ON CONFLICT DO NOTHING`,
          [d.id_produk, d.keyword, d.title, d.meta_description, d.heading, d.url, d.alt_image, d.internal_link, d.deskripsi],
        );
        dibuat += r.affectedRows;
      }
    });
  }
  // Draf lama yang belum punya deskripsi ikut dilengkapi.
  const dilengkapi = await lengkapiDeskripsiDraf();
  if (dibuat === 0 && dilengkapi === 0) {
    return gagal("/admin/seo", "Semua halaman sudah punya konten SEO. Tidak ada draf baru yang perlu dibuat.");
  }
  const judul = dibuat > 0 ? `${dibuat} draf SEO dibuat` : `Deskripsi ${dilengkapi} draf SEO dilengkapi`;
  return selesai("/admin/seo", judul, {
    pesan: "Halaman publik belum berubah. Periksa drafnya, lalu publikasikan saat periode optimasi dimulai.",
  });
}

/** [TAMBAHAN] Publikasikan semua konten SEO berstatus draf sekaligus (alt gambar produk ikut diperbarui, seperti simpanSeo). */
export async function publikasikanSemuaDrafSeo() {
  await requireStaff();
  await lengkapiDeskripsiDraf();
  const n = await transaction(async (tx) => {
    await tx.execute(
      `UPDATE produk p SET alt_gambar = s.alt_image FROM konten_seo s
       WHERE s.id_produk = p.id_produk AND s.status = 'draf' AND s.alt_image IS NOT NULL`,
    );
    return (await tx.execute("UPDATE konten_seo SET status = 'publikasi', diperbarui_pada = NOW() WHERE status = 'draf'")).affectedRows;
  });
  if (n === 0) return gagal("/admin/seo", "Tidak ada draf SEO yang menunggu publikasi.");
  return selesai("/admin/seo", `${n} konten SEO dipublikasikan`, {
    pesan: "Judul dan deskripsi baru sudah tampil di website. Catat tanggal hari ini sebagai awal periode sesudah optimasi.",
  });
}

// ---------------------------------------------------------------------------
// [TAMBAHAN] Akun saya: staf (admin / superadmin) mengubah nama dan password sendiri.
// Akun staf tidak bisa mendaftar sendiri, jadi ganti password tidak memerlukan email.
// ---------------------------------------------------------------------------
function tabelStaf(role: "admin" | "superadmin") {
  return role === "admin" ? { tabel: "admin", id: "id_admin" } : { tabel: "superadmin", id: "id_superadmin" };
}

export async function simpanProfilStaf(_prev: FormState, fd: FormData): Promise<FormState> {
  const staf = await requireStaff();
  const nama = str(fd, "nama");
  if (!nama) return { error: "Nama wajib diisi.", field: "nama" };
  if (nama.length > 100) return { error: "Nama maksimal 100 karakter.", field: "nama" };
  const { tabel, id } = tabelStaf(staf.role);
  await execute(`UPDATE ${tabel} SET nama = ? WHERE ${id} = ?`, [nama, staf.id]);
  revalidatePath("/admin", "layout");
  revalidatePath("/superadmin", "layout");
  return { ok: "Nama berhasil disimpan." };
}

export async function ubahPasswordStaf(_prev: FormState, fd: FormData): Promise<FormState> {
  const staf = await requireStaff();
  const { tabel, id } = tabelStaf(staf.role);
  const lama = str(fd, "password_lama");
  const baru = str(fd, "password");
  if (!lama) return { error: "Password lama wajib diisi.", field: "password_lama" };
  const akun = await queryOne<{ password: string }>(`SELECT password FROM ${tabel} WHERE ${id} = ?`, [staf.id]);
  if (!akun || !(await verifyPassword(lama, akun.password))) return { error: "Password lama salah.", field: "password_lama" };
  if (baru.length < 8) return { error: "Password baru minimal 8 karakter.", field: "password" };
  if (baru === lama) return { error: "Password baru harus berbeda dari password lama.", field: "password" };
  if (baru !== str(fd, "konfirmasi")) return { error: "Konfirmasi password tidak sama dengan password baru.", field: "konfirmasi" };
  await execute(`UPDATE ${tabel} SET password = ? WHERE ${id} = ?`, [await hashPassword(baru), staf.id]);
  return { ok: "Password berhasil diganti. Gunakan password baru saat login berikutnya." };
}
