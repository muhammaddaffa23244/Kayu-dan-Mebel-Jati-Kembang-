-- =====================================================================
-- Skema basis data MySQL - Website E-Commerce Perusahaan Kayu dan Mebel
-- "Jati Kembang". Disusun berdasarkan Class Diagram (Gambar 3.13) dan
-- Kebutuhan Data (Tabel 3.6) pada proposal tugas akhir.
--
-- Tambahan di luar Class Diagram (ditandai [TAMBAHAN]) dibuat agar alur
-- pada Activity/Sequence Diagram dan Wireframe dapat berjalan. Lihat README.
-- =====================================================================

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS superadmin (
  id_superadmin INT AUTO_INCREMENT PRIMARY KEY,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password      VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS admin (
  id_admin INT AUTO_INCREMENT PRIMARY KEY,
  nama     VARCHAR(100) NOT NULL,
  email    VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `user` (
  id_user  INT AUTO_INCREMENT PRIMARY KEY,
  nama     VARCHAR(100) NOT NULL,
  email    VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  no_hp    VARCHAR(20)  NOT NULL,
  alamat   TEXT         NOT NULL,
  kode_pos VARCHAR(10)  NOT NULL,
  -- [TAMBAHAN] ID akun Google untuk "Masuk dengan Google" (NULL bila mendaftar dengan email).
  google_id VARCHAR(64) NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pengaturan_website (
  id_pengaturan    INT AUTO_INCREMENT PRIMARY KEY,
  nama_website     VARCHAR(100) NOT NULL,
  logo             VARCHAR(255) NULL,
  kontak           TEXT         NULL,
  alamat           TEXT         NOT NULL,
  informasi_footer TEXT         NOT NULL,
  -- [TAMBAHAN] rekening tujuan transfer manual (Wireframe P09)
  info_transfer_manual     TEXT         NULL,
  -- [TAMBAHAN] integrasi evaluasi SEO (Google Search Console & Analytics)
  google_site_verification VARCHAR(255) NULL,
  ga_measurement_id        VARCHAR(50)  NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS perusahaan (
  id_perusahaan   INT AUTO_INCREMENT PRIMARY KEY,
  nama_perusahaan VARCHAR(150) NOT NULL,
  profil          TEXT         NOT NULL,
  alamat          TEXT         NOT NULL,
  no_telepon      VARCHAR(30)  NULL,
  email           VARCHAR(150) NULL,
  website         VARCHAR(255) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS kategori (
  id_kategori   INT AUTO_INCREMENT PRIMARY KEY,
  nama_kategori VARCHAR(100) NOT NULL,
  slug          VARCHAR(120) NOT NULL UNIQUE, -- URL halaman kategori (SEO On-Page)
  deskripsi     TEXT         NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS produk (
  id_produk   INT AUTO_INCREMENT PRIMARY KEY,
  id_kategori INT           NOT NULL,
  nama_produk VARCHAR(150)  NOT NULL,
  slug        VARCHAR(160)  NOT NULL UNIQUE, -- URL halaman produk (SEO On-Page)
  harga       DECIMAL(12,2) NOT NULL,
  ukuran      VARCHAR(100)  NOT NULL,
  spesifikasi TEXT          NOT NULL,
  deskripsi   TEXT          NOT NULL,
  gambar      VARCHAR(255)  NULL,
  alt_gambar  VARCHAR(255)  NULL,            -- teks alternatif gambar (Wireframe A04)
  dibuat_pada DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_produk_kategori FOREIGN KEY (id_kategori) REFERENCES kategori(id_kategori)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS konten_seo (
  id_seo           INT AUTO_INCREMENT PRIMARY KEY,
  id_produk        INT          NULL UNIQUE,     -- 0..1 : konten SEO boleh tanpa produk (mis. halaman Tentang)
  keyword          VARCHAR(150) NOT NULL,
  title            VARCHAR(150) NOT NULL,
  meta_description VARCHAR(300) NOT NULL,
  heading          VARCHAR(150) NOT NULL,
  url              VARCHAR(200) NOT NULL UNIQUE,
  alt_image        VARCHAR(255) NULL,
  internal_link    VARCHAR(200) NULL,
  status           ENUM('draf','publikasi') NOT NULL DEFAULT 'draf', -- usulan UX Wireframe A10
  diperbarui_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_seo_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS keranjang (
  id_keranjang   INT AUTO_INCREMENT PRIMARY KEY,
  id_user        INT           NOT NULL UNIQUE,
  tanggal_dibuat DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_harga    DECIMAL(12,2) NOT NULL DEFAULT 0,
  CONSTRAINT fk_keranjang_user FOREIGN KEY (id_user) REFERENCES `user`(id_user) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS detail_keranjang (
  id_detail_keranjang INT AUTO_INCREMENT PRIMARY KEY,
  id_keranjang        INT           NOT NULL,
  id_produk           INT           NOT NULL,
  jumlah              INT           NOT NULL,
  subtotal            DECIMAL(12,2) NOT NULL,
  UNIQUE KEY uq_keranjang_produk (id_keranjang, id_produk),
  CONSTRAINT fk_dk_keranjang FOREIGN KEY (id_keranjang) REFERENCES keranjang(id_keranjang) ON DELETE CASCADE,
  CONSTRAINT fk_dk_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pesanan (
  id_pesanan        INT AUTO_INCREMENT PRIMARY KEY,
  kode_pesanan      VARCHAR(30)   NULL UNIQUE,
  id_user           INT           NOT NULL,
  tanggal_pesanan   DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  total_harga       DECIMAL(12,2) NOT NULL,
  metode_pengiriman ENUM('pengantaran','pickup') NOT NULL,
  status_pesanan    ENUM('menunggu_pembayaran','dibayar','disiapkan','dikirim','siap_diambil','selesai','dibatalkan')
                    NOT NULL DEFAULT 'menunggu_pembayaran',
  CONSTRAINT fk_pesanan_user FOREIGN KEY (id_user) REFERENCES `user`(id_user)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS detail_pesanan (
  id_detail_pesanan INT AUTO_INCREMENT PRIMARY KEY,
  id_pesanan        INT           NOT NULL,
  id_produk         INT           NOT NULL,
  jumlah            INT           NOT NULL,
  harga             DECIMAL(12,2) NOT NULL,
  subtotal          DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_dp_pesanan FOREIGN KEY (id_pesanan) REFERENCES pesanan(id_pesanan) ON DELETE CASCADE,
  CONSTRAINT fk_dp_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pembayaran (
  id_pembayaran     INT AUTO_INCREMENT PRIMARY KEY,
  id_pesanan        INT           NOT NULL UNIQUE,
  metode_pembayaran ENUM('qris','virtual_account','e_wallet','transfer_manual') NULL,
  jumlah_pembayaran DECIMAL(12,2) NOT NULL,
  tanggal_bayar     DATETIME      NULL,
  status_pembayaran ENUM('menunggu','menunggu_verifikasi','lunas','gagal') NOT NULL DEFAULT 'menunggu',
  referensi_trx     VARCHAR(100)  NULL,
  bukti_transfer    VARCHAR(255)  NULL, -- hanya untuk transfer manual (Wireframe P09)
  CONSTRAINT fk_pembayaran_pesanan FOREIGN KEY (id_pesanan) REFERENCES pesanan(id_pesanan) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pengiriman (
  id_pengiriman       INT AUTO_INCREMENT PRIMARY KEY,
  id_pesanan          INT           NOT NULL UNIQUE,
  jenis_pengiriman    ENUM('pengantaran','pickup') NOT NULL,
  layanan_pengiriman  VARCHAR(100)  NULL,
  nama_penerima       VARCHAR(100)  NULL,
  no_hp_penerima      VARCHAR(20)   NULL,
  alamat_pengiriman   TEXT          NULL,
  kode_pos            VARCHAR(10)   NULL,
  biaya_pengiriman    DECIMAL(12,2) NOT NULL DEFAULT 0,
  estimasi_pengiriman VARCHAR(100)  NULL,
  status_pengiriman   ENUM('menunggu','disiapkan','dikirim','diterima','siap_diambil','diambil') NOT NULL DEFAULT 'menunggu',
  no_resi             VARCHAR(100)  NULL, -- Sequence Diagram 3.17
  tanggal_kirim       DATE          NULL,
  tanggal_diambil     DATE          NULL,
  CONSTRAINT fk_pengiriman_pesanan FOREIGN KEY (id_pesanan) REFERENCES pesanan(id_pesanan) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS ulasan (
  id_ulasan      INT AUTO_INCREMENT PRIMARY KEY,
  id_pesanan     INT      NOT NULL,
  id_produk      INT      NOT NULL,
  id_user        INT      NOT NULL,
  rating         TINYINT  NOT NULL,
  komentar       TEXT     NOT NULL,
  tanggal_ulasan DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ulasan (id_pesanan, id_produk),
  CONSTRAINT fk_ulasan_pesanan FOREIGN KEY (id_pesanan) REFERENCES pesanan(id_pesanan) ON DELETE CASCADE,
  CONSTRAINT fk_ulasan_produk FOREIGN KEY (id_produk) REFERENCES produk(id_produk) ON DELETE CASCADE,
  CONSTRAINT fk_ulasan_user FOREIGN KEY (id_user) REFERENCES `user`(id_user) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- [TAMBAHAN] Layanan pengantaran yang dapat dipilih saat checkout
-- (Activity Diagram 3: "Memilih layanan pengiriman", "Menampilkan estimasi").
CREATE TABLE IF NOT EXISTS layanan_pengantaran (
  id_layanan   INT AUTO_INCREMENT PRIMARY KEY,
  nama_layanan VARCHAR(100)  NOT NULL,
  biaya        DECIMAL(12,2) NOT NULL DEFAULT 0,
  estimasi     VARCHAR(100)  NULL,
  aktif        TINYINT(1)    NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- [TAMBAHAN] Form "Tanyakan produk / pesanan khusus" (Wireframe P12, job order).
CREATE TABLE IF NOT EXISTS pertanyaan (
  id_pertanyaan INT AUTO_INCREMENT PRIMARY KEY,
  nama          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NULL,
  no_hp         VARCHAR(20)  NOT NULL,
  kebutuhan     VARCHAR(150) NOT NULL,
  detail        TEXT         NOT NULL,
  dikirim_pada  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sudah_ditanggapi TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- [TAMBAHAN] Catatan data Google Search Console sebelum/sesudah optimasi
-- (Subbab 3.8.2 & Tabel 3.9: peneliti membandingkan impressions, clicks,
-- CTR dan average position). Data diisi manual dari Search Console.
CREATE TABLE IF NOT EXISTS catatan_seo (
  id_catatan       INT AUTO_INCREMENT PRIMARY KEY,
  fase             ENUM('sebelum','sesudah') NOT NULL,
  periode_mulai    DATE          NOT NULL,
  periode_selesai  DATE          NOT NULL,
  impressions      INT           NOT NULL,
  clicks           INT           NOT NULL,
  average_position DECIMAL(6,2)  NOT NULL,
  catatan          TEXT          NULL,
  dicatat_pada     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
