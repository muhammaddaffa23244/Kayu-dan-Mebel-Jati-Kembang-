# Website E-Commerce Perusahaan Kayu dan Mebel "Jati Kembang"

Implementasi tahap *Construction* (RAD) dari proposal tugas akhir
**"Rancang Bangun Website E-Commerce dengan Penerapan SEO untuk Meningkatkan Visibilitas"**.
Teknologi sesuai Bab II: **Next.js** (App Router, Server-Side Rendering) dan basis data **PostgreSQL** melalui
layanan **Supabase**. Website terhubung langsung ke PostgreSQL Supabase memakai driver `pg` dengan
*parameterized query* (`src/lib/db.ts`).

### Teknologi yang dipakai

| Bagian | Teknologi |
|---|---|
| Framework website | **Next.js 16** (App Router, Server-Side Rendering) di atas **React 19** |
| Bahasa pemrograman | **TypeScript** (file `.ts` / `.tsx`) |
| Tampilan | Tailwind CSS 4 |
| Basis data | PostgreSQL (Supabase), driver `pg` |
| Pembayaran | DOKU Checkout |
| Hosting | Vercel |

**Kenapa GitHub menulis "TypeScript", bukan "Next.js"?** Bagian *Languages* di GitHub hanya
menghitung **bahasa pemrograman** dari ekstensi file, bukan framework. Next.js adalah framework,
sedangkan kodenya ditulis dalam bahasa TypeScript. Jadi "TypeScript 91%" berarti website ini dibangun
dengan Next.js yang ditulis memakai TypeScript. Sisanya CSS (tampilan) dan JavaScript (skrip
pendukung di folder `scripts/` serta file konfigurasi).

---

## 1. Menjalankan

**Prasyarat:** Node.js 20.9 atau lebih baru, dan project Supabase (PostgreSQL) yang aktif.

```bash
npm install
copy .env.example .env      # lalu isi DATABASE_URL dengan connection string Supabase (lihat bagian 2)
npm run db:setup            # sekali saja: membuat tabel dan data awal di Supabase (aman diulang)
npm run dev                 # buka http://localhost:3000
```

Tidak ada server database yang perlu dinyalakan di komputer sendiri: data tersimpan di Supabase.
Tabel dapat dilihat di Supabase Dashboard → **Table Editor**. Row Level Security aktif di semua tabel
tanpa policy, sehingga tabel tidak dapat dibaca lewat API publik Supabase; hanya server website
(lewat `DATABASE_URL`) yang mengakses data.

Versi MySQL sebelumnya diarsipkan di `database/arsip-mysql/`.

Untuk uji coba dengan produk contoh dari wireframe, jalankan:

```bash
npm run db:setup -- --demo
```

Opsi ini menambahkan 6 produk contoh (bernama "… (contoh)"), 1 konten SEO, dan 1 layanan pengantaran.
Data contoh ini harus diganti dengan data asli perusahaan sebelum website dipublikasikan.

Akun awal ditampilkan di terminal setelah `db:setup`:

| Peran | Halaman login | Email bawaan |
|---|---|---|
| Superadmin (Owner) | `/staf/login` | `owner@jatikembang.local` |
| Admin (Karyawan) | `/staf/login` | `admin@jatikembang.local` |
| User (Pelanggan) | `/masuk` | mendaftar sendiri di `/daftar` |

Password dibuat acak, kecuali diatur lewat `SEED_*_PASSWORD` di `.env`. Untuk mengatur ulang password admin/superadmin kapan saja: isi `SEED_SUPERADMIN_EMAIL`, `SEED_SUPERADMIN_PASSWORD`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` di `.env`, lalu jalankan `npm run db:akun-staf`. Password asli hanya ada di `.env`; database menyimpan hash-nya. Password minimal 8 karakter; untuk password demo yang lebih pendek (4–7 karakter, mis. saat presentasi) jalankan `npm run db:akun-staf -- --izinkan-pendek`, dan ganti kembali sebelum website dipublikasikan.

Tautan **Login staf (admin & owner)** ada di bagian bawah (footer) setiap halaman. Di `/staf/login` pengguna memilih
peran (Admin atau Superadmin) lalu masuk; bila salah memilih peran, saklar otomatis dipindahkan ke peran yang benar.
Halaman `/masuk` khusus pelanggan dan menolak akun staf. Alamat lama `/admin/login` dan `/superadmin/login` diteruskan ke `/staf/login`.

Untuk production: jalankan `npm run build` lalu `npm start`.

## 2. Isi `.env`

| Variabel | Keterangan |
|---|---|
| `DATABASE_URL` | Connection string Supabase, menu **Connect → Session pooler**: `postgresql://postgres.<PROJECT_REF>:<PASSWORD>@aws-<n>-<region>.pooler.supabase.com:5432/postgres` |
| `SESSION_SECRET` | String acak minimal 32 karakter. Wajib di production. |
| `SITE_URL` | Domain publik, mis. `https://jatikembang.com`. Dipakai untuk canonical URL, sitemap, dan robots. |
| `PAYMENT_MODE` | `simulasi` (bawaan) atau `midtrans` |
| `MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION` | Diisi bila memakai Midtrans |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Opsional, untuk "Masuk dengan Google" (lihat 2a). Kosong berarti tombol Google disembunyikan. |

### 2b. Mengisi katalog produk asli

```bash
npm run db:katalog -- --hapus-contoh
```

Mengisi 8 kategori (Kusen, Pintu, Jendela, Kursi, Meja, Dipan, Rak, Lemari) dan 48 produk beserta fotonya dari
katalog Canva perusahaan (`database/katalog/`). Aman diulang (tidak menggandakan). Opsi `--hapus-contoh` menghapus
produk "(contoh)" yang belum pernah dipesan dan kategori contoh yang menjadi kosong. Katalog hanya memuat foto dan
harga perkiraan (+/-), sehingga nama produk dibuat "<Kategori> jati model NN" dan ukuran "sesuai pesanan";
ganti dengan nama/ukuran asli lewat panel admin.

### 2a. Mengaktifkan "Masuk dengan Google"

1. Buka https://console.cloud.google.com/, buat project, lalu buka **APIs & Services → OAuth consent screen**.
   Pilih *External*, isi nama aplikasi dan email, lalu tambahkan email Anda sebagai *Test user*.
2. Buka **Credentials → Create credentials → OAuth client ID**, pilih *Web application*.
3. Pada **Authorized redirect URIs**, isi `SITE_URL` + `/api/auth/google/callback`.
   Untuk lokal: `http://localhost:3000/api/auth/google/callback`.
4. Salin Client ID dan Client secret ke `.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), lalu jalankan ulang `npm run dev`.

Pelanggan yang masuk dengan Google untuk pertama kali dibuatkan akun tanpa nomor HP dan alamat. Mereka diminta
melengkapinya di **Akun saya** sebelum checkout. Bila email Google sama dengan akun yang sudah terdaftar,
akun tersebut ditautkan. Pelanggan Google dapat membuat password di **Akun saya** agar juga bisa masuk dengan email.

## 3. Pemetaan ke dokumen proposal

### Aktor & hak akses (Tabel 2.1, 3.3–3.5, Use Case Gambar 3.2–3.5)

| Aktor | Fitur |
|---|---|
| **User** | Registrasi/login, katalog, kategori, pencarian, detail produk, keranjang, checkout pengantaran/pickup, pembayaran, invoice, status pesanan, ulasan |
| **Admin** | Dashboard, CRUD produk & kategori, kelola pesanan & pengiriman/pickup, verifikasi transfer manual, informasi perusahaan, konten SEO |
| **Superadmin** | CRUD admin & user, pengaturan website, laporan penjualan & pengiriman (CSV/PDF), monitoring SEO, serta akses ke seluruh menu operasional Admin (Gambar 3.5) |

### Halaman ↔ wireframe

| Wireframe | Rute |
|---|---|
| P01 Beranda (Gbr 3.24) | `/` |
| P12 Profil perusahaan (Gbr 3.25) | `/tentang-kontak` |
| P02 Katalog & pencarian (Gbr 3.26) | `/katalog`, `/kategori/[slug]` |
| P03 Produk (Gbr 3.27) | `/produk/[slug]` |
| P04/P05 Registrasi & Login (Gbr 3.22–3.23) | `/daftar`, `/masuk` |
| P06 Keranjang (Gbr 3.28) | `/keranjang` |
| P07/P08 Checkout (Gbr 3.29–3.30) | `/checkout` |
| P09 Pembayaran (Gbr 3.31) | `/pembayaran/[kode]` |
| P10 Invoice (Gbr 3.32) | `/invoice/[kode]` |
| P11 Ulasan & status (Gbr 3.33) | `/pesanan-saya` |
| [TAMBAHAN] Akun saya | `/akun` |
| A01–A10 (Gbr 3.34–3.43) | `/admin/...` |
| S01–S06 (Gbr 3.44–3.49) | `/superadmin/...` |

### Activity Diagram 1–7

Alur validasi pada diagram ("data tidak valid → kembali ke form", "apakah pembayaran berhasil?", "metode pengantaran / pickup", konfirmasi hapus) diterapkan di server action `src/actions/*.ts`.
Urutan status pesanan:

- **Pengantaran:** Menunggu bayar → Dibayar → Disiapkan → Dikirim → Diterima (Selesai)
- **Pickup:** Menunggu bayar → Dibayar → Disiapkan → Siap diambil → Diambil (Selesai)

### SEO On-Page (Subbab 2.6, 3.5.3, Gambar 2.1)

| Elemen | Penerapan |
|---|---|
| Page title & meta description | Dari tabel `konten_seo` (status Publikasi); bila belum ada, dibentuk dari data produk/kategori |
| Keyword | Meta keywords + panduan isi konten |
| Heading | Satu H1 per halaman; H2/H3 untuk bagian halaman |
| URL | `/produk/<slug>`, `/kategori/<slug>`; slug dapat diubah lewat editor SEO |
| Konten | Deskripsi dan spesifikasi produk dikelola Admin |
| Image SEO | Nama file deskriptif, atribut alt, width/height, `loading="lazy"` |
| Internal link | Breadcrumb, produk terkait, tautan kategori, dan tautan "Lihat juga" dari konten SEO |
| Robots & sitemap | `/robots.txt` dan `/sitemap.xml` dinamis dari database |
| Canonical & Open Graph | Di setiap halaman publik |

### Evaluasi (Subbab 3.8)

- **Black Box Testing (Tabel 3.8):** seluruh skenario telah diuji end-to-end (62 pemeriksaan lolos, ditambah 20 pemeriksaan alur login peran & alur pelanggan, dan 28 pemeriksaan fitur pelanggan: saran cari, filter harga, Beli sekarang, login Google, tampilan HP).
- **Google Search Console:** isi kode verifikasi di Superadmin → Pengaturan website, lalu kirim `SITE_URL/sitemap.xml`.
- **Google Analytics 4:** isi Measurement ID di pengaturan yang sama. Event yang dikirim: `add_to_cart`, `begin_checkout`, `purchase`.
- **Superadmin → Monitoring SEO:** tempat mencatat angka impressions, clicks, dan average position dari Search Console untuk periode sebelum dan sesudah optimasi. CTR dihitung otomatis. Website tidak membuat angka sendiri; angka disalin dari Search Console.

## 4. Tambahan di luar Class Diagram

Semua tambahan ditandai `[TAMBAHAN]` di `database/schema.sql`. Perlu dicantumkan di Bab IV atau dimasukkan ke Class Diagram bila dosen meminta.

| Tambahan | Alasan |
|---|---|
| `kategori.slug`, `produk.slug`, `produk.alt_gambar` | URL dan alt image (SEO On-Page, Wireframe A04/A10) |
| `konten_seo.status` (draf/publikasi) | Usulan UX pada Wireframe A10 |
| `pembayaran.bukti_transfer` | Transfer manual (Wireframe P09/A07) |
| `pengiriman.no_resi`, `tanggal_kirim`, `tanggal_diambil`, data penerima | Sequence Diagram 3.17, Wireframe A07 |
| Tabel `layanan_pengantaran` | "Memilih layanan pengiriman / menampilkan estimasi" (Activity Diagram 3). Tarif tidak ada di proposal, jadi diisi Superadmin. |
| Tabel `pertanyaan` | Form "Tanyakan pesanan khusus / job order" (Wireframe P12) |
| Tabel `catatan_seo` | Pencatatan data Search Console sebelum/sesudah (Subbab 3.8.2) |
| `user.google_id` dan rute `/api/auth/google` | "Masuk dengan Google" untuk pelanggan (tidak ada di proposal; atas permintaan pengembangan) |
| Halaman `/ulasan` | Kumpulan ulasan & rating pelanggan dari tabel `ulasan` (menu navbar: Beranda · Produk · Ulasan · Tentang kami) |
| Rute `/api/produk/saran` | Saran produk saat mengetik di kotak cari (pengembangan fitur pencarian Wireframe P02) |
| Tombol "Beli sekarang" | Menambah ke keranjang lalu langsung ke checkout (alur Activity Diagram 2–3 tetap sama) |
| Halaman `/akun` (ubah data diri & password pelanggan) | Data diri dipakai sebagai "alamat tersimpan" di checkout (Wireframe P07); tanpa halaman ini alamat tidak bisa diperbarui |
| `pengaturan_website.info_transfer_manual`, `google_site_verification`, `ga_measurement_id` | Rekening transfer manual dan integrasi GSC/GA4 |

## 5. Hal yang sengaja tidak diisi (menunggu data asli)

- Logo perusahaan: `public/brand/logo-terang.png` (putih, untuk navbar & footer berlatar cokelat), `public/brand/logo-gelap.png` (untuk latar terang, mis. invoice) dan ikon tab `src/app/icon.png`. Bila Superadmin mengunggah logo di Pengaturan website, navbar memakai logo unggahan tersebut.
- Palet warna "Jati klasik" (cokelat jati, aksen emas madu, latar krem) diatur di `src/app/globals.css` (`--color-kayu-*`, `--color-madu-*`).
- Nomor telepon, email, website, logo, foto produk, dan jam operasional perusahaan. Proposal mencatat semuanya "belum diberikan", jadi website menampilkannya kosong atau dengan keterangan "belum tersedia", bukan diisi karangan.
- Harga dan ukuran produk asli. Angka di data `--demo` berasal dari wireframe yang berlabel "contoh".
- Penyedia payment gateway dan rekening tujuan. Proposal menyebut "belum ditentukan". Mode bawaan `simulasi` ditandai jelas di halaman pembayaran dan hanya untuk pengujian. Untuk transaksi nyata, isi kunci Midtrans dan daftarkan URL notifikasi `https://<domain>/api/pembayaran/notifikasi` di dashboard Midtrans.
- Ulasan dan rating hanya berasal dari pelanggan yang pesanannya sudah selesai. Tidak ada rating bawaan.

## 6. Struktur folder

```
database/schema.sql        Skema PostgreSQL (Supabase)
database/arsip-mysql/      Skema & skrip MySQL versi sebelumnya (arsip)
scripts/db-setup.mjs       Pembuat tabel & data awal
scripts/pg-koneksi.mjs     Koneksi PostgreSQL untuk skrip CLI
src/app/(public)/          Halaman pelanggan
src/app/admin/             Panel Admin (Karyawan)
src/app/superadmin/        Panel Superadmin (Owner)
src/actions/               Server action (logika proses / validasi)
src/lib/                   Koneksi DB, autentikasi, SEO, payment, format
uploads/                   File unggahan (dibuat otomatis, tidak di-commit)
```
