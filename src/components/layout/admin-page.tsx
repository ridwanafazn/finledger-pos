"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useHasRole } from "@/hooks/use-session";
import { cn } from "@/lib/utils";

/**
 * Page for admins, or for the given staff roles as well. The content is not
 * mounted, and loads nothing, for others.
 */
export function AdminPage({
  title,
  intro,
  className,
  roles = [],
  children,
}: {
  title: string;
  intro: string;
  className?: string;
  roles?: string[];
  children: React.ReactNode;
}) {
  const allowed = useHasRole("ADMIN", ...roles);
  return (
    <div
      className={cn("mx-auto px-4 pb-28 pt-6 sm:px-6 lg:pb-12", className)}
    >
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1.5 max-w-prose text-ink-700">{intro}</p>
      {allowed === false ? (
        <div className="mt-6 max-w-lg rounded-md bg-surface-muted px-5 py-7">
          <p className="text-lg font-bold">{roles.length
              ? "Akun Anda tidak punya akses ke halaman ini"
              : "Halaman ini khusus admin"}</p>
          <p className="mt-1">{roles.length
              ? "Minta admin menambahkan peran yang sesuai."
              : "Masuk dengan akun Admin untuk membukanya."}</p>
          <Button asChild className="mt-4">
            <Link href="/akun">Buka halaman akun</Link>
          </Button>
        </div>
      ) : null}
      {allowed ? children : null}
    </div>
  );
}
