"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useIsAdmin } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

/** Page for admins. The content is not mounted, and loads nothing, for others. */
export function AdminPage({
  title,
  intro,
  className,
  children,
}: {
  title: string;
  intro: string;
  className?: string;
  children: React.ReactNode;
}) {
  const admin = useIsAdmin();
  return (
    <div
      className={cn("mx-auto px-4 pb-28 pt-6 sm:px-6 lg:pb-12", className)}
    >
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1.5 max-w-prose text-ink-700">{intro}</p>
      {admin === false ? (
        <div className="mt-6 max-w-lg rounded-md bg-surface-muted px-5 py-7">
          <p className="text-lg font-bold">Halaman ini khusus admin</p>
          <p className="mt-1">Masuk dengan akun Admin untuk membukanya.</p>
          <Button asChild className="mt-4">
            <Link href="/akun">Buka halaman akun</Link>
          </Button>
        </div>
      ) : null}
      {admin ? children : null}
    </div>
  );
}
