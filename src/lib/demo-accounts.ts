/**
 * Akun demo yang ditampilkan di halaman login supaya pengunjung portofolio bisa
 * langsung mencoba tanpa mencari kredensial.
 *
 * Password-nya sengaja publik dan ikut ter-bundle di browser. Nilainya harus sama
 * dengan CUSTOMER_PASSWORD / MERCHANT_PASSWORD / ADMIN_PASSWORD di backend
 * (akun seed FinLedger Engine). Timpa lewat NEXT_PUBLIC_DEMO_*_PASSWORD bila
 * password backend diganti, atau set NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS=false untuk
 * menyembunyikan seluruh bagian ini.
 */
export interface DemoAccount {
  username: string;
  password: string;
  role: "CUSTOMER" | "FRANCHISE_OWNER" | "ADMIN";
  title: string;
  description: string;
}

// process.env.NEXT_PUBLIC_* harus diakses secara literal agar Next.js bisa meng-inline-nya.
export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    username: "customer",
    password: process.env.NEXT_PUBLIC_DEMO_CUSTOMER_PASSWORD ?? "customer123",
    role: "CUSTOMER",
    title: "Customer",
    description: "Belanja, tukar poin, dan lihat jurnalnya",
  },
  {
    username: "merchant",
    password: process.env.NEXT_PUBLIC_DEMO_MERCHANT_PASSWORD ?? "merchant123",
    role: "FRANCHISE_OWNER",
    title: "Pemilik toko",
    description: "Pemilik toko waralaba yang juga bisa belanja",
  },
  {
    username: "admin",
    password: process.env.NEXT_PUBLIC_DEMO_ADMIN_PASSWORD ?? "admin123",
    role: "ADMIN",
    title: "Admin",
    description: "Lihat semua data dan jalankan uji bukti, tanpa bisa mengubah",
  },
];

export const SHOW_DEMO_ACCOUNTS =
  process.env.NEXT_PUBLIC_SHOW_DEMO_ACCOUNTS !== "false";
