import {
  Building2,
  ClipboardCheck,
  ClipboardList,
  Cylinder,
  Handshake,
  Landmark,
  MapPin,
  Package,
  PackageCheck,
  PackageSearch,
  RefreshCw,
  ShoppingCart,
  Ticket,
  Truck,
  Undo2,
  UsersRound,
  Warehouse,
  type LucideIcon,
} from "lucide-react";

export interface StaffPage {
  href: string;
  /** Short, for the navigation bar. */
  label: string;
  title: string;
  detail: string;
  icon: LucideIcon;
  group: "Toko" | "Gudang" | "Pusat";
  /** Who may open it, next to admins. */
  roles: string[];
  /** Whose navigation bar it is in; the others find it under Akun. */
  bar: string[];
}

const STORE = "STORE_STAFF";
const DC = "DC_STAFF";
const HEAD = "PROCUREMENT";
const OWNER = "FRANCHISE_OWNER";

/** In the order of a working day: the first page of a role is where it starts. */
export const STAFF_PAGES: StaffPage[] = [
  { href: "/toko/pesanan", label: "Pesanan", title: "Pesanan toko", detail: "Siapkan dan serahkan pesanan yang sudah dibayar", icon: ClipboardList, group: "Toko", roles: [STORE], bar: [STORE] },
  { href: "/toko/penerimaan", label: "Barang datang", title: "Barang datang", detail: "Hitung isi truk dari gudang", icon: PackageCheck, group: "Toko", roles: [STORE], bar: [STORE] },
  { href: "/dc/penerimaan", label: "Terima", title: "Penerimaan barang", detail: "Terima barang supplier per batch", icon: PackageCheck, group: "Gudang", roles: [DC], bar: [DC] },
  { href: "/pusat/restock", label: "Isi ulang", title: "Isi ulang stok", detail: "Putuskan usulan dan atur batas stok", icon: RefreshCw, group: "Pusat", roles: [HEAD], bar: [HEAD] },
  { href: "/pusat/po", label: "Pembelian", title: "Pembelian", detail: "Pesanan ke supplier", icon: ShoppingCart, group: "Pusat", roles: [HEAD], bar: [HEAD] },
  { href: "/dc/pengiriman", label: "Kirim", title: "Pengiriman ke toko", detail: "Kirim barang ke toko dan lihat yang di jalan", icon: Truck, group: "Gudang", roles: [DC, HEAD], bar: [DC, HEAD] },
  { href: "/pusat/penarikan", label: "Batch", title: "Lacak dan tarik batch", detail: "Cari ke mana satu batch pergi, lalu tarik", icon: PackageSearch, group: "Pusat", roles: [HEAD], bar: [HEAD] },
  { href: "/waralaba", label: "Waralaba", title: "Waralaba", detail: "Penjualan, pencairan, dan perjanjian toko", icon: Handshake, group: "Pusat", roles: [OWNER], bar: [OWNER] },
  { href: "/toko/stok", label: "Stok", title: "Stok", detail: "Stok per lokasi, per batch, dan riwayatnya", icon: Warehouse, group: "Toko", roles: [STORE, HEAD, OWNER], bar: [STORE, OWNER] },
  { href: "/dc/stok", label: "Stok", title: "Stok gudang", detail: "Stok per barang dan per batch", icon: Warehouse, group: "Gudang", roles: [DC], bar: [DC] },
  { href: "/toko/tabung", label: "Tabung", title: "Tabung dan galon", detail: "Tukar tabung dan lacak nomor serinya", icon: Cylinder, group: "Toko", roles: [STORE, DC, HEAD], bar: [STORE] },
  { href: "/dc/opname", label: "Opname", title: "Opname gudang", detail: "Hitung stok di rak gudang", icon: ClipboardCheck, group: "Gudang", roles: [DC], bar: [DC] },
  { href: "/toko/opname", label: "Opname", title: "Opname", detail: "Hitung stok di rak dan putuskan selisihnya", icon: ClipboardCheck, group: "Toko", roles: [STORE, HEAD], bar: [] },
  { href: "/pusat/supplier", label: "Supplier", title: "Supplier", detail: "Pemasok barang untuk gudang", icon: Building2, group: "Pusat", roles: [HEAD], bar: [] },
  { href: "/pusat/produk", label: "Produk", title: "Produk", detail: "Atur harga, foto, dan paket", icon: Package, group: "Pusat", roles: [HEAD], bar: [] },
  { href: "/pusat/lokasi", label: "Lokasi", title: "Toko dan gudang", detail: "Tambah lokasi atau ubah datanya", icon: MapPin, group: "Pusat", roles: [HEAD], bar: [] },
  { href: "/pengembalian", label: "Pengembalian", title: "Pengembalian", detail: "Putuskan pengajuan pembeli, per barang", icon: Undo2, group: "Pusat", roles: [], bar: [] },
  { href: "/settlement", label: "Pencairan", title: "Pencairan ke toko", detail: "Hitung hasil penjualan toko per periode, lalu bayar", icon: Landmark, group: "Pusat", roles: [], bar: [] },
  { href: "/voucher", label: "Voucher", title: "Voucher", detail: "Buat hadiah atau potongan untuk ditukar dengan A-Poin", icon: Ticket, group: "Pusat", roles: [], bar: [] },
  { href: "/pengguna", label: "Pengguna", title: "Pengguna", detail: "Tambah akun, atur peran, atau reset password", icon: UsersRound, group: "Pusat", roles: [], bar: [] },
];

export const GROUPS = ["Toko", "Gudang", "Pusat"] as const;
