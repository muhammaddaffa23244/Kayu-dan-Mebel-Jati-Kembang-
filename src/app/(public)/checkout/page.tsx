import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TrackEvent } from "@/components/Analytics";
import { Breadcrumb, LangkahBelanja } from "@/components/ui/Ui";
import { requireUser } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { getIsiKeranjang, getLayananAktif, getPerusahaan } from "@/lib/data";
import { statusToko } from "@/lib/toko";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

type Props = { searchParams: Promise<{ tambah?: string }> };

export default async function CheckoutPage({ searchParams }: Props) {
  const user = await requireUser("/checkout");
  // Mode maintenance: checkout ditutup; halaman keranjang menampilkan pemberitahuannya.
  if ((await statusToko()).tutup) redirect("/keranjang");
  const items = await getIsiKeranjang(user.id);
  if (items.length === 0) redirect("/keranjang");

  // "Beli sekarang" melewati halaman produk, jadi add_to_cart dikirim di sini (format ?tambah=idProduk-jumlah).
  const { tambah } = await searchParams;
  const [idTambah, jumlahTambah] = (tambah ?? "").split("-").map(Number);
  const baruDitambah = items.find((i) => i.id_produk === idTambah);
  const qtyTambah = Number.isInteger(jumlahTambah) && jumlahTambah > 0 ? jumlahTambah : 0;

  const [layanan, perusahaan, akun] = await Promise.all([
    getLayananAktif(),
    getPerusahaan(),
    queryOne<{ nama: string; no_hp: string; alamat: string; kode_pos: string }>(
      `SELECT nama, no_hp, alamat, kode_pos FROM "user" WHERE id_user = ?`,
      [user.id],
    ),
  ]);
  // Akun dari "Masuk dengan Google" belum punya HP/alamat: lengkapi dulu sebelum checkout.
  if (!akun?.no_hp || !akun.alamat || !akun.kode_pos) redirect("/akun?lengkapi=1&next=/checkout");
  const subtotal = items.reduce((s, i) => s + i.jumlah * i.harga, 0);

  return (
    <div className="container-page py-8">
      {baruDitambah && qtyTambah > 0 && (
        <TrackEvent
          name="add_to_cart"
          params={{
            currency: "IDR",
            value: baruDitambah.harga * qtyTambah,
            items: [{ item_id: String(baruDitambah.id_produk), item_name: baruDitambah.nama_produk, price: baruDitambah.harga, quantity: qtyTambah }],
          }}
        />
      )}
      <TrackEvent
        name="begin_checkout"
        params={{
          currency: "IDR",
          value: subtotal,
          items: items.map((i) => ({ item_id: String(i.id_produk), item_name: i.nama_produk, price: i.harga, quantity: i.jumlah })),
        }}
      />
      <Breadcrumb items={[{ label: "Beranda", href: "/" }, { label: "Keranjang", href: "/keranjang" }, { label: "Checkout" }]} />
      <h1 className="h-page">Checkout</h1>
      <LangkahBelanja aktif={2} />
      <div className="mt-6">
        <CheckoutForm
          items={items.map((i) => ({ nama: i.nama_produk, jumlah: i.jumlah, harga: i.harga }))}
          subtotal={subtotal}
          layanan={layanan.map(({ id_layanan, nama_layanan, biaya, estimasi }) => ({ id_layanan, nama_layanan, biaya, estimasi }))}
          alamatTersimpan={akun!}
          alamatPerusahaan={perusahaan?.alamat ?? ""}
        />
      </div>
    </div>
  );
}
