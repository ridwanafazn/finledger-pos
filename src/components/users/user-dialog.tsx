"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { useUsername } from "@/hooks/use-session";
import { toApiProblem } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { fetchUser, roleNames, setUserEnabled } from "@/lib/users";
import type { UserResponse } from "@/types/api";

export function UserDialog({
  user,
  onChange,
  onClose,
}: {
  user: UserResponse;
  onChange: (user: UserResponse) => void;
  onClose: () => void;
}) {
  const self = useUsername() === user.username;
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleStatus(enabled: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await setUserEnabled(user.id, enabled));
      setAsking(false);
    } catch (caught) {
      const problem = toApiProblem(caught);
      // The answer may be lost while the work is done: ask what really happened.
      const current = await fetchUser(user.id).catch(() => null);
      if (current) onChange(current);
      if (current?.enabled === enabled) setAsking(false);
      else setError(problem.detail ?? problem.title);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => (open || busy ? undefined : onClose())}
    >
      <DialogContent>
        <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
          <DialogTitle className="break-words pr-10 text-2xl font-bold tracking-tight">
            {user.username}
          </DialogTitle>
          <dl className="mt-4 border-t border-border">
            {[
              ["Status", user.enabled ? "Aktif" : "Nonaktif"],
              ["Peran", roleNames(user.roles)],
              ["Nama", user.fullName || "Belum diisi"],
              ["Email", user.email || "Belum diisi"],
              ["Dibuat", formatDateTime(user.createdAt)],
            ].map(([label, value]) => (
              <div
                key={label}
                className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 border-b border-border py-2"
              >
                <dt className="text-ink-500">{label}</dt>
                <dd className="min-w-0 break-words font-semibold">
                  <span role={label === "Status" ? "status" : undefined}>
                    {value}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
          {self ? (
            <p className="mt-4">
              Ini akun Anda sendiri, jadi tidak bisa dinonaktifkan.
            </p>
          ) : null}
          {error ? (
            <Notice tone="danger" className="mt-4">
              Status tidak berubah. {error}
            </Notice>
          ) : null}
        </div>

        {self ? null : (
          <div className="border-t border-border px-5 py-4 sm:px-6">
            {asking && user.enabled ? (
              <>
                <p id="confirm" className="mb-3 font-semibold">
                  Nonaktifkan {user.username}? Akun ini langsung keluar dari
                  semua perangkat dan tidak bisa masuk. Saldo dan riwayatnya
                  tetap ada.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    key="back"
                    autoFocus
                    variant="outline"
                    size="lg"
                    aria-describedby="confirm"
                    disabled={busy}
                    onClick={() => setAsking(false)}
                  >
                    Kembali
                  </Button>
                  <Button
                    key="confirm"
                    size="lg"
                    aria-describedby="confirm"
                    aria-busy={busy}
                    onClick={() => void handleStatus(false)}
                  >
                    {busy ? "Menonaktifkan" : "Ya, nonaktifkan"}
                  </Button>
                </div>
              </>
            ) : user.enabled ? (
              <Button
                key="disable"
                variant="outline"
                size="lg"
                className="w-full"
                onClick={() => setAsking(true)}
              >
                Nonaktifkan akun
              </Button>
            ) : (
              <Button
                key="enable"
                size="lg"
                className="w-full"
                aria-busy={busy}
                onClick={() => void handleStatus(true)}
              >
                {busy ? "Mengaktifkan" : "Aktifkan akun"}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
