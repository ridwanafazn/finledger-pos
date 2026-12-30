"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  KeyRound,
  LogOut,
  ReceiptText,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { useProfile } from "@/hooks/use-profile";
import { useCanShop, useIsAdmin, useIsReadOnly, useRoles, useUsername } from "@/hooks/use-session";
import { endSession } from "@/lib/api";
import { clearCart } from "@/lib/cart";
import { GROUPS, STAFF_PAGES } from "@/lib/navigation";
import { placeNames, roleNames } from "@/lib/users";
import { PasswordDialog } from "./password-dialog";

const LINKS = [
  {
    href: "/ledger",
    icon: ReceiptText,
    title: "Riwayat transaksi",
    detail: "Lihat jurnal dua sisi dari setiap transaksi",
  },
  {
    href: "/proof",
    icon: ShieldCheck,
    title: "Pusat bukti",
    detail: "Uji idempotency, konkurensi, dan integritas backend",
  },
];

export function AccountPanel() {
  const router = useRouter();
  const username = useUsername();
  const readOnly = useIsReadOnly();
  const { profile, loading } = useProfile();
  const [changing, setChanging] = useState(false);
  const [changed, setChanged] = useState(false);
  const canShop = useCanShop();
  const admin = useIsAdmin();
  const roles = useRoles();
  const pages = STAFF_PAGES.filter(
    (page) => admin || page.roles.some((role) => roles.includes(role)),
  );
  const groups = [
    { name: null, links: canShop ? LINKS : [] },
    ...GROUPS.map((name) => ({
      name,
      links: pages.filter((page) => page.group === name),
    })),
  ].filter(({ links }) => links.length);

  function handleLogout() {
    endSession();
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
          ["Peran", profile && roleNames(profile.roles)],
          ...(profile && placeNames(profile)
            ? [["Lokasi", placeNames(profile)]]
            : []),
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-13 flex-wrap items-center justify-between gap-x-4 border-b border-border py-2.5"
          >
            <dt className="text-ink-500">{label}</dt>
            <dd className="min-w-0 break-words font-semibold">
              {loading ? (
                <Skeleton className="h-5 w-32" />
              ) : (
                value || "Belum diisi"
              )}
            </dd>
          </div>
        ))}
      </dl>

      {groups.map(({ name, links }) => (
        <section key={name} aria-labelledby={name ? `group-${name}` : undefined} className="mt-8">
          {name ? (
            <h2 id={`group-${name}`} className="mb-2 text-xl font-bold">
              {name}
            </h2>
          ) : null}
          <ul className="border-t border-border">
            {links.map((link) => (
              <li key={link.href} className="border-b border-border">
                <Link
                  href={link.href}
                  className="flex min-h-18 items-center justify-between gap-4 px-3 py-3 transition-colors duration-150 hover:bg-label"
                >
                  <link.icon aria-hidden="true" className="size-6 shrink-0" />
                  <span className="flex-1">
                    <span className="block font-bold">{link.title}</span>
                    <span className="block text-sm">{link.detail}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {changed ? (
        <Notice tone="ok" className="mt-8">
          Password sudah diganti. Perangkat lain harus masuk lagi.
        </Notice>
      ) : null}
      <div className="mt-8 flex flex-wrap gap-2">
        {readOnly ? null : (
          <Button
            variant="outline"
            onClick={() => {
              setChanged(false);
              setChanging(true);
            }}
          >
            <KeyRound aria-hidden="true" className="size-4.5" />
            Ganti password
          </Button>
        )}
        <Button variant="outline" onClick={handleLogout}>
          <LogOut aria-hidden="true" className="size-4.5" />
          Keluar dari akun
        </Button>
      </div>
      {changing && username ? (
        <PasswordDialog
          username={username}
          onClose={() => setChanging(false)}
          onDone={() => {
            setChanging(false);
            setChanged(true);
          }}
        />
      ) : null}
    </div>
  );
}
