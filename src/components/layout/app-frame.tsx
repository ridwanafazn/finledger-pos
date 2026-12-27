"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Coins,
  ReceiptText,
  Store,
  UserRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  WalletProvider,
  useWalletContext,
} from "@/components/providers/wallet-provider";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthGuard } from "@/hooks/use-auth-guard";
import { formatMoney, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BootScreen } from "./boot-screen";
import { BrandMark } from "./brand-mark";

const NAV = [
  { href: "/", label: "Belanja", icon: Store },
  { href: "/ledger", label: "Riwayat", icon: ReceiptText },
  { href: "/akun", label: "Akun", icon: UserRound },
];

function Balance({
  icon: Icon,
  label,
  value,
  skeleton,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
  /** Width of a typical value, so the header does not wrap while loading. */
  skeleton: string;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-xs">
        <Icon aria-hidden="true" className="size-4" />
        {label}
      </dt>
      <dd className="text-xl font-bold leading-tight tabular-nums">
        {value ?? <Skeleton className={cn("my-0.5 h-[21px]", skeleton)} />}
      </dd>
    </div>
  );
}

function Header({ pathname }: { pathname: string }) {
  const { idr, points, loading } = useWalletContext();
  const fallback = loading ? null : "Belum ada";
  // The first page has the splash; the mark only moves on later page changes.
  const [firstPath] = useState(pathname);
  const [moved, setMoved] = useState(false);
  if (!moved && pathname !== firstPath) setMoved(true);

  return (
    <header className="bg-label">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-3 sm:gap-x-10 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          aria-label="zLedger, ke halaman belanja"
          className="flex min-h-11 items-center"
        >
          <BrandMark
            key={pathname}
            logoClassName={moved ? "animate-join" : undefined}
          />
        </Link>
        <nav
          aria-label="Navigasi utama"
          className="hidden flex-1 gap-1 lg:flex"
        >
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className="flex min-h-11 items-center gap-2 rounded-md px-4 text-sm font-bold transition-colors duration-150 hover:bg-label-hover aria-[current=page]:bg-ink-900 aria-[current=page]:text-white"
            >
              <Icon aria-hidden="true" className="size-4.5" />
              {label}
            </Link>
          ))}
        </nav>
        <dl className="flex gap-5 sm:gap-7">
          <Balance
            icon={Wallet}
            label="Saldo"
            skeleton="w-24"
            value={idr ? formatMoney(idr.balance, "IDR") : fallback}
          />
          <Balance
            icon={Coins}
            label="A-Poin"
            skeleton="w-14"
            value={points ? formatNumber(points.balance) : fallback}
          />
        </dl>
      </div>
    </header>
  );
}

function WalletNotice({ pathname }: { pathname: string }) {
  const { idr, loading, error, refresh } = useWalletContext();
  if (loading || (idr && !error)) return null;
  // Without a wallet only shopping and the payment proof are affected.
  if (!error && pathname !== "/" && pathname !== "/proof") return null;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6">
      <Notice tone="danger">
        <p className="font-semibold">
          {error ? "Saldo tidak dapat dimuat" : "Akun ini belum punya dompet"}
        </p>
        <p>
          {error
            ? (error.detail ?? error.title)
            : "Anda bisa melihat produk, tetapi belum bisa membayar. Untuk belanja, daftar akun baru; dompetnya langsung dibuat."}
        </p>
        <Button
          variant="outline"
          className="mt-3"
          onClick={() => void refresh()}
        >
          Muat ulang saldo
        </Button>
      </Notice>
    </div>
  );
}

/**
 * Shared shell. Before the browser session is known the page itself is already
 * rendered, so the shelf shows up without waiting for JavaScript.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const authenticated = useAuthGuard();

  if (authenticated === false) {
    return <BootScreen />;
  }

  return (
    <WalletProvider>
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-ink-900 focus:px-4 focus:py-3 focus:font-bold focus:text-white"
      >
        Langsung ke isi halaman
      </a>
      <Header pathname={pathname} />
      <WalletNotice pathname={pathname} />
      <main id="konten" tabIndex={-1} className="outline-none">
        {children}
      </main>
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold"
              >
                <span
                  className={cn(
                    "grid h-7 w-14 place-items-center rounded-md transition-colors duration-150",
                    active && "bg-label",
                  )}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </WalletProvider>
  );
}
