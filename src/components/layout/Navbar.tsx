import Image from "next/image";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/Icon";
import { getSession, getStaff } from "@/lib/auth";
import { getFotoUser, getJumlahKeranjang, getKategoriDenganJumlah, getPengaturan, getPesananPerluTindakan } from "@/lib/data";
import { getJumlahBalasanBaru } from "@/lib/pesanan-khusus";
import { fotoProfil } from "@/lib/profil";
import { Disclosure } from "./Disclosure";
import { NavMenu, NavMenuHp } from "./NavMenu";
import { SearchForm } from "./SearchForm";

const tombolIkon = "flex h-10 w-10 items-center justify-center rounded-full text-kayu-100 transition duration-300 hover:bg-white/10 hover:text-white active:scale-95";

export default async function Navbar() {
  const [pengaturan, user, staff, kategoriPenuh] = await Promise.all([
    getPengaturan(),
    getSession("user"),
    getStaff(),
    getKategoriDenganJumlah(),
  ]);
  const [jumlah, tindakan, fotoUser, balasanBaru] = user
    ? await Promise.all([getJumlahKeranjang(user.id), getPesananPerluTindakan(user.id), getFotoUser(user.id), getJumlahBalasanBaru(user.id)])
    : [0, { bayar: 0, konfirmasi: 0, ulasan: 0, total: 0 }, null, 0];
  const totalPerhatian = tindakan.total + balasanBaru;
  const foto = fotoProfil(fotoUser).src;
  const rincianTindakan = [
    tindakan.bayar && { teks: `${tindakan.bayar} menunggu pembayaran`, href: "/pesanan-saya?filter=menunggu" },
    tindakan.konfirmasi && { teks: `${tindakan.konfirmasi} perlu konfirmasi diterima`, href: "/pesanan-saya?filter=diproses" },
    tindakan.ulasan && { teks: `${tindakan.ulasan} belum diulas`, href: "/pesanan-saya?filter=selesai" },
  ].filter((x): x is { teks: string; href: string } => Boolean(x));
  const namaDepan = user?.nama.split(" ")[0];
  const kategori = kategoriPenuh.map(({ nama_kategori, slug, jumlah }) => ({ nama_kategori, slug, jumlah }));

  return (
    <header className="no-print nav-gulir sticky top-0 z-40 border-b border-white/[0.06] bg-kayu-950/92 text-kayu-50 shadow-[0_10px_30px_-14px_rgb(0_0_0/0.55)] md:bg-kayu-950/85 md:backdrop-blur-lg">
      {/* Garis madu tipis yang memanjang mengikuti posisi gulir halaman */}
      <div aria-hidden className="progres-gulir pointer-events-none absolute inset-x-0 -bottom-px h-[2px] bg-gradient-to-r from-madu-300 via-madu-500 to-madu-300" />
      <div className="container-page flex h-16 items-center gap-1.5 sm:gap-2 lg:gap-6">
        {/* Hamburger (HP & tablet) */}
        <Disclosure
          label="Buka menu"
          className="lg:hidden"
          summaryClassName={tombolIkon}
          summary={<Icon name="menu" className="h-6 w-6" />}
        >
          <NavMenuHp kategori={kategori} masuk={!!user} />
        </Disclosure>

        <Link href="/" className="group flex min-w-0 shrink items-center gap-2" aria-label={`${pengaturan.nama_website} — beranda`}>
          {pengaturan.logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- logo dari folder unggahan
            <img
              src={`/gambar/logo/${encodeURIComponent(pengaturan.logo)}`}
              alt=""
              width={36}
              height={36}
              className="h-9 w-9 shrink-0 rounded-lg bg-white object-contain"
            />
          ) : (
            <Image src="/brand/logo-terang.png" alt="" width={36} height={36} priority className="h-9 w-9 shrink-0 transition duration-500 ease-lentur group-hover:-rotate-12 group-hover:scale-110" />
          )}
          <span className="min-w-0 truncate font-display text-base font-semibold min-[360px]:text-lg transition-colors group-hover:text-madu-300 sm:text-xl">{pengaturan.nama_website}</span>
        </Link>

        <NavMenu kategori={kategori} />

        <div className="ml-auto flex shrink-0 items-center gap-0 sm:gap-1">
          {/* Cari: kolom di layar lebar, ikon di layar kecil */}
          <div className="hidden w-64 xl:block">
            <SearchForm ringkas />
          </div>
          <Disclosure
            label="Cari produk"
            className="xl:hidden"
            fokusInput
            summaryClassName={tombolIkon}
            summary={<Icon name="cari" className="h-5 w-5" />}
          >
            <div className="fixed inset-x-0 top-16 z-50 border-b border-kayu-100 bg-white p-3 shadow-serat-lg">
              <div className="container-page">
                <SearchForm id="cari-hp" />
              </div>
            </div>
          </Disclosure>

          {staff && (
            <Link
              href={staff.role === "superadmin" ? "/superadmin" : "/admin"}
              className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-madu-300 hover:bg-white/10 xl:block"
            >
              Panel {staff.role === "superadmin" ? "owner" : "admin"}
            </Link>
          )}

          {user ? (
            <Disclosure
              label={totalPerhatian ? `Menu akun, ${totalPerhatian} perlu perhatian` : "Menu akun"}
              summaryClassName="flex h-10 items-center gap-2 rounded-full px-1.5 text-sm transition hover:bg-white/10 md:pr-3"
              summary={
                <>
                  <span aria-hidden className="relative flex h-8 w-8 rounded-full ring-2 ring-white/15">
                    <Avatar nama={user.nama} src={foto} className="h-8 w-8 text-xs" />
                    {totalPerhatian > 0 && (
                      <span data-perlu-tindakan={totalPerhatian} className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-madu-500 px-1 text-[10px] font-bold text-kayu-950 ring-2 ring-kayu-950">
                        {totalPerhatian}
                      </span>
                    )}
                  </span>
                  <span className="hidden max-w-28 truncate md:inline">Hai, {namaDepan}</span>
                </>
              }
            >
              <div className="panel-melayang absolute right-0 top-12 z-50 w-64 p-2 text-sm">
                <div className="flex items-center gap-3 border-b border-kayu-100 px-3 pb-2.5 pt-1">
                  <Avatar nama={user.nama} src={foto} className="h-10 w-10 text-sm" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{user.nama}</p>
                    <p className="truncate text-xs text-stone-500">{user.email}</p>
                  </div>
                </div>
                <Link href="/akun" className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 transition hover:translate-x-0.5 hover:bg-kayu-50"><Icon name="user" className="h-4 w-4" /> Akun saya</Link>
                <Link href="/pesanan-saya" className="flex items-center gap-2 rounded-xl px-3 py-2.5 transition hover:translate-x-0.5 hover:bg-kayu-50">
                  <Icon name="paket" className="h-4 w-4" /> Pesanan saya
                  {tindakan.total > 0 && <span className="ml-auto rounded-full bg-madu-100 px-2 text-xs font-bold text-madu-800">{tindakan.total}</span>}
                </Link>
                {rincianTindakan.length > 0 && (
                  <ul className="mx-3 mb-1 space-y-0.5 border-l-2 border-madu-300 pl-3 text-xs">
                    {rincianTindakan.map((r) => (
                      <li key={r.href}><Link href={r.href} className="block py-0.5 text-stone-600 hover:text-kayu-900">{r.teks}</Link></li>
                    ))}
                  </ul>
                )}
                <Link href="/pesanan-khusus" className="flex items-center gap-2 rounded-xl px-3 py-2.5 transition hover:translate-x-0.5 hover:bg-kayu-50">
                  <Icon name="penggaris" className="h-4 w-4" /> Pesanan khusus saya
                  {balasanBaru > 0 && (
                    <span data-balasan-baru={balasanBaru} className="ml-auto rounded-full bg-red-600 px-2 text-xs font-bold text-white">{balasanBaru}</span>
                  )}
                </Link>
                <form action={logout}>
                  <button type="submit" className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-red-700 transition hover:translate-x-0.5 hover:bg-red-50">
                    <Icon name="keluar" className="h-4 w-4" /> Keluar
                  </button>
                </form>
              </div>
            </Disclosure>
          ) : (
            <>
              <Link href="/masuk" className="hidden rounded-full px-3.5 py-2 text-sm font-medium text-kayu-100 transition hover:bg-white/10 hover:text-white sm:block">
                Masuk
              </Link>
              <Link href="/daftar" className="btn-accent btn-sm hidden sm:inline-flex">Daftar</Link>
              <Link href="/masuk" aria-label="Masuk" className={`${tombolIkon} sm:hidden`}><Icon name="user" className="h-5 w-5" /></Link>
            </>
          )}

          <Link href="/keranjang" aria-label={`Keranjang, ${jumlah} barang`} className={`${tombolIkon} group/keranjang relative sm:ml-1`}>
            <Icon name="keranjang" className="h-6 w-6 transition duration-300 ease-lentur group-hover/keranjang:-rotate-6 group-hover/keranjang:scale-110" />
            <span
              data-jumlah-keranjang={jumlah}
              className={`absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[11px] font-bold ${jumlah > 0 ? "bg-madu-500 text-kayu-950" : "bg-kayu-700 text-kayu-100"}`}
            >
              {jumlah}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
