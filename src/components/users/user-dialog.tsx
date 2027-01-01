"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { useUsername } from "@/hooks/use-session";
import { toApiProblem } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import {
  fetchUser,
  placeNames,
  resetPassword,
  roleNames,
  rolesOf,
  setUserEnabled,
  updateRoles,
  validateRoles,
} from "@/lib/users";
import type { UserResponse, UserRolesRequest } from "@/types/api";
import { RoleFields } from "./role-fields";
import { TemporaryPassword } from "./temporary-password";

type Action = "disable" | "reset";

const ACTIONS = {
  disable: {
    question: (name: string) =>
      `Nonaktifkan ${name}? Akun ini langsung keluar dari semua perangkat dan tidak bisa masuk. Saldo dan riwayatnya tetap ada.`,
    confirm: "Ya, nonaktifkan",
    busy: "Menonaktifkan",
  },
  reset: {
    question: (name: string) =>
      `Reset password ${name}? Password lamanya tidak berlaku lagi dan akun ini langsung keluar dari semua perangkat.`,
    confirm: "Ya, reset",
    busy: "Membuat password",
  },
};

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
  const [asking, setAsking] = useState<Action | null>(null);
  /** The roles being edited, or null when they are only shown. */
  const [roles, setRoles] = useState<UserRolesRequest | null>(null);
  const [roleError, setRoleError] = useState<string>();
  const [temporary, setTemporary] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (temporary) document.getElementById("temporary-heading")?.focus();
  }, [temporary]);

  function ask(action: Action) {
    setError(null);
    setAsking(action);
  }

  async function handleReset() {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      setTemporary(await resetPassword(user.id));
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setError(
        status >= 400 && status < 500
          ? `Password tidak berubah. ${detail ?? title}`
          : "Belum ada jawaban dari backend, jadi password lama mungkin sudah tidak berlaku. Reset sekali lagi untuk mendapat password sementara.",
      );
    } finally {
      setAsking(null);
      setBusy(false);
    }
  }

  async function handleRoles() {
    if (busy || !roles) return;
    const invalid = validateRoles(roles);
    setRoleError(invalid);
    if (invalid) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await updateRoles(user.id, roles));
      setRoles(null);
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setError(
        status >= 400 && status < 500
          ? `Peran tidak berubah. ${detail ?? title}`
          : "Belum ada jawaban dari backend. Simpan sekali lagi; hasilnya akan sama.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleStatus(enabled: boolean) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      onChange(await setUserEnabled(user.id, enabled));
      setAsking(null);
      setTemporary(null);
    } catch (caught) {
      const problem = toApiProblem(caught);
      // The answer may be lost while the work is done: ask what really happened.
      const current = await fetchUser(user.id).catch(() => null);
      if (current) onChange(current);
      if (current?.enabled === enabled) setAsking(null);
      else setError(`Status tidak berubah. ${problem.detail ?? problem.title}`);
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
              ...(placeNames(user) ? [["Lokasi", placeNames(user)]] : []),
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
              Ini akun Anda sendiri, jadi tidak bisa dinonaktifkan dan perannya
              tidak bisa diubah. Password
              diganti lewat halaman Akun.
            </p>
          ) : null}
          {roles ? (
            <div className="mt-5">
              <RoleFields
                value={roles}
                error={roleError}
                onChange={(next) => {
                  setRoles(next);
                  setRoleError(undefined);
                }}
              />
            </div>
          ) : null}
          {error ? (
            <Notice tone="danger" className="mt-4">
              {error}
            </Notice>
          ) : null}
          {temporary ? (
            <TemporaryPassword
              key={temporary}
              username={user.username}
              password={temporary}
            />
          ) : null}
        </div>

        {self ? null : (
          <div className="border-t border-border px-5 py-4 sm:px-6">
            {roles ? (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  key="cancel-roles"
                  variant="outline"
                  size="lg"
                  disabled={busy}
                  onClick={() => {
                    setRoles(null);
                    setRoleError(undefined);
                    setError(null);
                  }}
                >
                  Batal
                </Button>
                <Button
                  key="save-roles"
                  size="lg"
                  aria-busy={busy}
                  onClick={() => void handleRoles()}
                >
                  {busy ? "Menyimpan" : "Simpan peran"}
                </Button>
              </div>
            ) : asking && user.enabled ? (
              <>
                <p id="confirm" className="mb-3 font-semibold">
                  {ACTIONS[asking].question(user.username)}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    key="back"
                    autoFocus
                    variant="outline"
                    size="lg"
                    aria-describedby="confirm"
                    disabled={busy}
                    onClick={() => setAsking(null)}
                  >
                    Kembali
                  </Button>
                  <Button
                    key="confirm"
                    size="lg"
                    aria-describedby="confirm"
                    aria-busy={busy}
                    onClick={() =>
                      void (asking === "reset"
                        ? handleReset()
                        : handleStatus(false))
                    }
                  >
                    {ACTIONS[asking][busy ? "busy" : "confirm"]}
                  </Button>
                </div>
              </>
            ) : user.enabled ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  key="roles"
                  variant="outline"
                  size="lg"
                  className="sm:col-span-2"
                  onClick={() => {
                    setError(null);
                    setTemporary(null);
                    setRoles(rolesOf(user));
                  }}
                >
                  Ubah peran
                </Button>
                <Button
                  key="reset"
                  variant="outline"
                  size="lg"
                  onClick={() => ask("reset")}
                >
                  Reset password
                </Button>
                <Button
                  key="disable"
                  variant="outline"
                  size="lg"
                  onClick={() => ask("disable")}
                >
                  Nonaktifkan akun
                </Button>
              </div>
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
