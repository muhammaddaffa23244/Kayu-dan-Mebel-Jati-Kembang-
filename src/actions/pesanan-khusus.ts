"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, requireStaff } from "@/lib/auth";
import { catatPercobaan, ipPengunjung, sudahMelewatiBatas } from "@/lib/batas-percobaan";
import { execute, isDuplicateError, transaction } from "@/lib/db";
import { formatRupiah } from "@/lib/format";
import { type FormState, int, isEmail, isPhone, str } from "@/lib/form";
import { gagalPanel, kirimNotif, selesaiPanel } from "@/lib/notif-server";
import {
  bolehAkses,
  buatKodePK,
  buatTokenPK,
  getPesananKhusus,
  getPesananKhususById,
  normalHp,
  tautanStatusPK,
} from "@/lib/pesanan-khusus";
import { statusToko } from "@/lib/toko";

/*
 * [TAMBAHAN] Server action pesanan khusus (job order).
 * Pelanggan: kirim kebutuhan, kirim pesan, setujui/tolak penawaran, lacak dengan kode + nomor HP.
 * Admin/Superadmin: balas, kirim penawaran harga, tandai selesai / buka kembali.
 */

const MAKS_PESAN = 2000;

// ---------------------------------------------------------------------------
// Pelanggan
// ---------------------------------------------------------------------------

/** Formulir "Tanyakan produk / pesanan khusus" (Wireframe P12). Setelah terkirim pelanggan dibawa ke halaman statusnya. */
export async function kirimPertanyaan(_prev: FormState, fd: FormData): Promise<FormState> {
  const nama = str(fd, "nama");
  const email = str(fd, "email");
  const hp = str(fd, "no_hp");
  const kebutuhan = str(fd, "kebutuhan");
  const detail = str(fd, "detail");
  if (!nama || !hp || !kebutuhan || !detail) {
    const field = !nama ? "nama" : !hp ? "no_hp" : !kebutuhan ? "kebutuhan" : "detail";
    return { error: "Nama, nomor HP, produk/kebutuhan, dan detail wajib diisi.", field, judul: "Pertanyaan belum lengkap" };
  }
  if (email && !isEmail(email)) return { error: "Format email tidak valid (contoh: nama@email.com).", field: "email" };
  if (!isPhone(hp)) return { error: "Nomor HP tidak valid. Contoh: 081234567890.", field: "no_hp" };

  // Anti-spam: paling banyak 5 pesanan khusus per alamat IP dalam 1 jam.
  const kunciKirim = `kirim-pk:${await ipPengunjung()}`;
  if (await sudahMelewatiBatas(kunciKirim, 5, 60)) {
    return { error: "Anda sudah mengirim beberapa pesanan khusus dalam satu jam terakhir. Coba lagi nanti, atau hubungi kami lewat WhatsApp.", judul: "Terlalu sering mengirim", nada: "peringatan" };
  }

  const user = await getSession("user");
  const token = buatTokenPK();
  let kode = "";
  for (let coba = 0; coba < 5 && !kode; coba++) {
    const calon = buatKodePK();
    try {
      await execute(
        `INSERT INTO pertanyaan (kode, token, id_user, nama, email, no_hp, kebutuhan, detail, status, sudah_ditanggapi)
         VALUES (?,?,?,?,?,?,?,?, 'baru', 0)`,
        [calon, token, user?.id ?? null, nama.slice(0, 100), email || null, hp, kebutuhan.slice(0, 150), detail.slice(0, MAKS_PESAN)],
      );
      kode = calon;
    } catch (e) {
      if (!isDuplicateError(e)) throw e;
    }
  }
  if (!kode) return { error: "Pesanan khusus belum terkirim. Coba kirim sekali lagi.", nada: "bahaya" };
  await catatPercobaan(kunciKirim);

  revalidatePath("/admin", "layout");
  await kirimNotif({
    nada: "sukses",
    judul: `Pesanan khusus ${kode} terkirim`,
    pesan: user
      ? "Balasan admin akan muncul di halaman ini dan di menu Pesanan khusus saya."
      : "Simpan tautan halaman ini. Balasan admin muncul di sini, dan admin juga akan menghubungi nomor HP Anda.",
  });
  redirect(tautanStatusPK({ kode, token }, false));
}

async function pesananKhususPelanggan(fd: FormData) {
  const pk = await getPesananKhusus(str(fd, "kode"));
  const user = await getSession("user");
  if (!pk || !bolehAkses(pk, str(fd, "t"), user?.id)) return null;
  return pk;
}

/** Pelanggan mengirim pesan tambahan (mis. revisi ukuran, foto denah, pertanyaan harga). */
export async function kirimPesanPelanggan(_prev: FormState, fd: FormData): Promise<FormState> {
  const pk = await pesananKhususPelanggan(fd);
  if (!pk) return { error: "Pesanan khusus tidak ditemukan atau tautan tidak berlaku.", nada: "bahaya" };
  if (pk.status === "selesai") return { error: "Pesanan khusus ini sudah ditutup. Kirim pertanyaan baru bila ada kebutuhan lain." };
  const isi = str(fd, "isi");
  if (!isi) return { error: "Tulis pesannya dulu.", field: "isi" };
  await transaction(async (q) => {
    await q.execute("INSERT INTO balasan_pertanyaan (id_pertanyaan, pengirim, nama_pengirim, isi) VALUES (?, 'pelanggan', ?, ?)", [
      pk.id_pertanyaan,
      pk.nama,
      isi.slice(0, MAKS_PESAN),
    ]);
    await q.execute("UPDATE pertanyaan SET sudah_ditanggapi = 0, diperbarui_pada = now() WHERE id_pertanyaan = ?", [pk.id_pertanyaan]);
  });
  revalidatePath(`/pesanan-khusus/${pk.kode}`);
  revalidatePath("/admin", "layout");
  return { ok: "Admin akan membalas pesan Anda di halaman ini.", judul: "Pesan terkirim" };
}

/** Pelanggan menyetujui atau menolak penawaran harga dari admin. */
export async function tanggapiPenawaran(fd: FormData) {
  const pk = await pesananKhususPelanggan(fd);
  const t = str(fd, "t");
  const kembali = pk ? `/pesanan-khusus/${encodeURIComponent(pk.kode)}${t ? `?t=${encodeURIComponent(t)}` : ""}` : "/pesanan-khusus";
  if (!pk) {
    await kirimNotif({ nada: "bahaya", judul: "Pesanan khusus tidak ditemukan", pesan: "Tautan tidak berlaku." });
    redirect(kembali);
  }
  const keputusan = str(fd, "keputusan");
  if (pk.status !== "penawaran" || pk.harga_penawaran == null || (keputusan !== "setuju" && keputusan !== "tolak")) {
    await kirimNotif({ nada: "peringatan", judul: "Penawaran tidak dapat ditanggapi", pesan: "Tidak ada penawaran yang menunggu persetujuan." });
    redirect(kembali);
  }
  const setuju = keputusan === "setuju";
  // Mode maintenance: menyetujui penawaran = membeli, jadi ditunda sampai toko buka. Menolak tetap boleh.
  if (setuju) {
    const toko = await statusToko();
    if (toko.tutup) {
      await kirimNotif({ nada: "peringatan", judul: "Toko sedang tutup", pesan: `${toko.pesan} Penawaran bisa disetujui setelah toko buka kembali.` });
      redirect(kembali);
    }
  }
  const alasan = str(fd, "alasan").slice(0, 500);
  const isi = setuju
    ? `Saya menyetujui penawaran ${formatRupiah(pk.harga_penawaran)}${pk.estimasi_pengerjaan ? ` (estimasi ${pk.estimasi_pengerjaan})` : ""}.`
    : `Saya menolak penawaran ${formatRupiah(pk.harga_penawaran)}.${alasan ? ` Alasan: ${alasan}` : ""}`;
  await transaction(async (q) => {
    await q.execute("INSERT INTO balasan_pertanyaan (id_pertanyaan, pengirim, nama_pengirim, isi) VALUES (?, 'pelanggan', ?, ?)", [
      pk.id_pertanyaan,
      pk.nama,
      isi,
    ]);
    await q.execute(
      "UPDATE pertanyaan SET status = ?, sudah_ditanggapi = 0, diperbarui_pada = now() WHERE id_pertanyaan = ? AND status = 'penawaran'",
      [setuju ? "disetujui" : "ditolak", pk.id_pertanyaan],
    );
  });
  revalidatePath("/admin", "layout");
  await kirimNotif(
    setuju
      ? { nada: "sukses", judul: "Penawaran disetujui", pesan: "Admin akan menghubungi Anda untuk DP, jadwal pengerjaan, dan pengambilan/pengantaran." }
      : { nada: "peringatan", judul: "Penawaran ditolak", pesan: "Admin sudah diberi tahu. Anda tetap bisa mengirim pesan untuk menyesuaikan kebutuhan." },
  );
  redirect(kembali);
}

/** Pelanggan tamu yang kehilangan tautan: cari dengan kode + nomor HP yang dipakai saat mengirim. */
export async function lacakPesananKhusus(_prev: FormState, fd: FormData): Promise<FormState> {
  const kode = str(fd, "kode").toUpperCase();
  const hp = str(fd, "no_hp");
  if (!kode) return { error: "Isi kode pesanan khusus (contoh: PK-7F3K9Q).", field: "kode" };
  if (!hp) return { error: "Isi nomor HP yang dipakai saat mengirim.", field: "no_hp" };
  // Cegah tebak-tebakan kode + nomor HP: 8 kali salah per alamat IP, lalu tunggu 15 menit.
  const kunciLacak = `lacak-pk:${await ipPengunjung()}`;
  if (await sudahMelewatiBatas(kunciLacak, 8, 15)) {
    return { error: "Terlalu banyak percobaan yang tidak cocok. Coba lagi dalam 15 menit.", judul: "Coba lagi nanti", nada: "peringatan" };
  }
  const pk = await getPesananKhusus(kode);
  if (!pk || normalHp(pk.no_hp) !== normalHp(hp)) {
    await catatPercobaan(kunciLacak);
    return { error: "Kode atau nomor HP tidak cocok. Periksa kembali kode pada pesan dari kami.", judul: "Tidak ditemukan" };
  }
  redirect(tautanStatusPK(pk, false));
}

// ---------------------------------------------------------------------------
// Admin / Superadmin
// ---------------------------------------------------------------------------

function angkaRupiah(v: string): number {
  const bersih = v.replace(/[^\d]/g, "");
  return bersih ? Number(bersih) : NaN;
}

/** Admin membalas pelanggan, opsional sekaligus mengirim penawaran harga & estimasi pengerjaan. */
export async function balasPesananKhusus(_prev: FormState, fd: FormData): Promise<FormState> {
  const staff = await requireStaff();
  const pk = await getPesananKhususById(int(fd, "id_pertanyaan"));
  if (!pk) return { error: "Pesanan khusus tidak ditemukan.", nada: "bahaya" };
  const detailPath = `/admin/pertanyaan/${pk.id_pertanyaan}`;
  if (pk.status === "selesai") return { error: "Pesanan khusus sudah ditandai selesai. Buka kembali bila ingin membalas." };

  const isi = str(fd, "isi");
  const hargaTeks = str(fd, "harga");
  const estimasi = str(fd, "estimasi").slice(0, 100);
  const adaPenawaran = hargaTeks !== "";
  const harga = adaPenawaran ? angkaRupiah(hargaTeks) : null;
  if (adaPenawaran && (!Number.isFinite(harga) || harga! <= 0 || harga! > 9_999_999_999)) {
    return { error: "Harga penawaran harus berupa angka rupiah lebih dari 0 (contoh: 2500000).", field: "harga" };
  }
  if (adaPenawaran && !estimasi) return { error: "Isi estimasi pengerjaan untuk penawaran (contoh: 14 hari kerja).", field: "estimasi" };
  if (!isi && !adaPenawaran) return { error: "Tulis balasan untuk pelanggan.", field: "isi" };

  const teks = [
    isi,
    adaPenawaran ? `Penawaran harga ${formatRupiah(harga!)}, estimasi pengerjaan ${estimasi}.` : "",
  ].filter(Boolean).join("\n\n");
  const statusBaru = adaPenawaran ? "penawaran" : pk.status === "baru" || pk.status === "ditolak" ? "dibalas" : pk.status;

  await transaction(async (q) => {
    await q.execute("INSERT INTO balasan_pertanyaan (id_pertanyaan, pengirim, nama_pengirim, isi) VALUES (?, 'admin', ?, ?)", [
      pk.id_pertanyaan,
      staff.nama.slice(0, 100),
      teks.slice(0, MAKS_PESAN + 200),
    ]);
    await q.execute(
      `UPDATE pertanyaan SET status = ?, sudah_ditanggapi = 1, belum_dibaca_pelanggan = 1, diperbarui_pada = now(),
         harga_penawaran = COALESCE(?, harga_penawaran), estimasi_pengerjaan = COALESCE(?, estimasi_pengerjaan)
       WHERE id_pertanyaan = ?`,
      [statusBaru, harga, adaPenawaran ? estimasi : null, pk.id_pertanyaan],
    );
  });
  revalidatePath(`/pesanan-khusus/${pk.kode}`);
  return selesaiPanel(detailPath, adaPenawaran ? "Penawaran terkirim" : "Balasan terkirim", {
    pesan: "Pelanggan melihatnya di halaman status pesanan khusus. Kirim juga kabar lewat WhatsApp agar segera dibaca.",
  });
}

/** Tandai selesai (menutup percakapan) atau buka kembali. */
export async function ubahStatusPesananKhusus(fd: FormData) {
  const staff = await requireStaff();
  const pk = await getPesananKhususById(int(fd, "id_pertanyaan"));
  if (!pk) return gagalPanel("/admin/pertanyaan", "Pesanan khusus tidak ditemukan.");
  const detailPath = `/admin/pertanyaan/${pk.id_pertanyaan}`;
  const aksi = str(fd, "aksi");
  if (aksi === "selesai") {
    if (pk.status === "selesai") return gagalPanel(detailPath, "Pesanan khusus sudah berstatus selesai.");
    await transaction(async (q) => {
      await q.execute("INSERT INTO balasan_pertanyaan (id_pertanyaan, pengirim, nama_pengirim, isi) VALUES (?, 'admin', ?, ?)", [
        pk.id_pertanyaan,
        staff.nama.slice(0, 100),
        "Pesanan khusus ini ditandai selesai. Terima kasih telah menghubungi Jati Kembang.",
      ]);
      await q.execute(
        "UPDATE pertanyaan SET status = 'selesai', sudah_ditanggapi = 1, belum_dibaca_pelanggan = 1, diperbarui_pada = now() WHERE id_pertanyaan = ?",
        [pk.id_pertanyaan],
      );
    });
    revalidatePath(`/pesanan-khusus/${pk.kode}`);
    return selesaiPanel(detailPath, "Pesanan khusus ditandai selesai");
  }
  if (aksi === "buka") {
    if (pk.status !== "selesai") return gagalPanel(detailPath, "Hanya pesanan khusus yang sudah selesai yang dapat dibuka kembali.");
    const status = pk.harga_penawaran != null ? "penawaran" : "dibalas";
    await execute("UPDATE pertanyaan SET status = ?, diperbarui_pada = now() WHERE id_pertanyaan = ?", [status, pk.id_pertanyaan]);
    revalidatePath(`/pesanan-khusus/${pk.kode}`);
    return selesaiPanel(detailPath, "Pesanan khusus dibuka kembali");
  }
  return gagalPanel(detailPath, "Aksi tidak dikenal.");
}

/** Sudah ditindaklanjuti di luar website (mis. lewat telepon/WhatsApp) tanpa membalas di sini. */
export async function tandaiDitindaklanjuti(fd: FormData) {
  await requireStaff();
  const pk = await getPesananKhususById(int(fd, "id_pertanyaan"));
  if (!pk) return gagalPanel("/admin/pertanyaan", "Pesanan khusus tidak ditemukan.");
  const ke = pk.sudah_ditanggapi ? 0 : 1;
  await execute("UPDATE pertanyaan SET sudah_ditanggapi = ? WHERE id_pertanyaan = ?", [ke, pk.id_pertanyaan]);
  return selesaiPanel(`/admin/pertanyaan/${pk.id_pertanyaan}`, ke ? "Ditandai sudah ditindaklanjuti" : "Ditandai perlu ditanggapi");
}

