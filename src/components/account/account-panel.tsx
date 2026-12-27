"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfile } from "@/hooks/use-profile";
import { useUsername } from "@/hooks/use-session";
import { clearSession } from "@/lib/auth";
import { clearCart } from "@/lib/cart";

const LINKS = [
  {
    href: "/ledger",
    title: "Riwayat transaksi",
    detail: "Lihat jurnal dua sisi dari setiap transaksi",
  },
  {
    href: "/proof",
    title: "Pusat bukti",
    detail: "Uji idempotency, konkurensi, dan integritas backend",
  },
];

export function AccountPanel() {
  const router = useRouter();
  const username = useUsername();
  const { profile, loading } = useProfile();

  function handleLogout() {
    clearSession();
    clearCart();
    router.replace("/login");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-3xl font-bold tracking-tight">Akun</h1>

      <dl className="mt-5 border-t border-border">
        {[
          ["Nama", profile?.fullName || username],
          ["Email", profile?.email],
          ["Peran", profile?.roles.join(", ")],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 border-b border-border py-2.5"
          >
            <dt className="text-ink-500">{label}</dt>
            <dd className="min-w-0 break-words font-semibold">
              {loading ? <Skeleton className="h-5 w-32" /> : value || "Belum diisi"}
            </dd>
          </div>
        ))}
      </dl>

      <ul className="mt-8 border-t border-border">
        {LINKS.map((link) => (
          <li key={link.href} className="border-b border-border">
            <Link
              href={link.href}
              className="flex min-h-18 items-center justify-between gap-4 px-3 py-3 transition-colors duration-150 hover:bg-label"
            >
              <span>
                <span className="block font-bold">{link.title}</span>
                <span className="block text-sm">{link.detail}</span>
              </span>
              <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>

      <Button variant="outline" className="mt-8" onClick={handleLogout}>
        Keluar dari akun
      </Button>
    </div>
  );
}
