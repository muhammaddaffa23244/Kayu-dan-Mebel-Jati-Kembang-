/* Batas waktu sesi; dipisah dari sesi-token.ts agar bisa dipakai komponen klien (tanpa node:crypto). */
export const SESI_PELANGGAN_HARI = 7;
/** Admin & Superadmin keluar otomatis setelah sekian menit tanpa aktivitas. */
export const STAF_IDLE_MENIT = 120;
/** Batas mutlak sesi staf sejak login, walau terus aktif. */
export const STAF_MAKS_JAM = 12;
/** Sesi staf diperpanjang paling sering sekali per menit agar tidak setiap request mengirim cookie baru. */
export const STAF_SEGARKAN_DETIK = 60;
