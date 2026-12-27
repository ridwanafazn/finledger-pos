"use client";

import { useState } from "react";
import { PasswordField } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Hint } from "@/components/ui/hint";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { toApiProblem } from "@/lib/api";
import { newIdempotencyKey } from "@/lib/idempotency";
import { createUser, ROLE_LABEL, validateUser } from "@/lib/users";
import type { UserResponse } from "@/types/api";

const EMPTY = { username: "", password: "", fullName: "", role: "CUSTOMER" };
type Errors = ReturnType<typeof validateUser> & { form?: string };

export function NewUserDialog({
  onCreated,
  onClose,
}: {
  onCreated: (user: UserResponse) => void;
  onClose: () => void;
}) {
  const [values, setValues] = useState(EMPTY);
  /** Belongs to these values, so repeating them cannot make a second account. */
  const [key, setKey] = useState(newIdempotencyKey);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const field = (name: keyof typeof EMPTY) => ({
    value: values[name],
    onChange: (event: { target: { value: string } }) => {
      setValues((current) => ({ ...current, [name]: event.target.value }));
      setKey(newIdempotencyKey());
    },
  });
  const describe = (name: "username" | "password") => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": `${name}-hint`,
  });

  function fail(next: Errors) {
    setErrors(next);
    const invalid = (["username", "password"] as const).find((n) => next[n]);
    if (invalid) document.getElementById(invalid)?.focus();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const username = values.username.trim();
    const invalid = validateUser(username, values.password);
    if (invalid.username || invalid.password) return fail(invalid);

    setBusy(true);
    setErrors({});
    try {
      onCreated(
        await createUser(
          {
            username,
            password: values.password,
            fullName: values.fullName.trim() || undefined,
            roles: [values.role],
          },
          key,
        ),
      );
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setBusy(false);
      if (status === 409 && detail?.startsWith("Username")) {
        return fail({
          username: "Username ini sudah dipakai atau sudah punya dompet.",
        });
      }
      fail({
        form:
          status >= 400 && status < 500
            ? (detail ?? title)
            : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi; akun ini tidak akan dibuat dua kali.",
      });
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => (open || busy ? undefined : onClose())}
    >
      <DialogContent>
        <form
          noValidate
          aria-busy={busy}
          className="flex min-h-0 flex-col"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <div className="grid gap-4 overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
            <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
              Tambah pengguna
            </DialogTitle>
            {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}
            <div className="grid gap-1.5">
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                required
                {...field("username")}
                {...describe("username")}
              />
              <Hint id="username-hint" error={errors.username}>
                Minimal 3 karakter, tanpa spasi. Tidak bisa diganti nanti.
              </Hint>
            </div>
            <div className="grid gap-1.5">
              <PasswordField
                autoComplete="new-password"
                {...field("password")}
                {...describe("password")}
              />
              <Hint id="password-hint" error={errors.password}>
                Minimal 8 karakter. Berikan ke pemilik akun; bisa diganti di halaman Akun.
              </Hint>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="full-name">
                Nama lengkap{" "}
                <span className="font-normal text-ink-500">(boleh kosong)</span>
              </Label>
              <Input
                id="full-name"
                autoComplete="off"
                maxLength={128}
                {...field("fullName")}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-role">Peran</Label>
              <Select
                id="new-role"
                aria-describedby="role-hint"
                {...field("role")}
              >
                {Object.entries(ROLE_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
              <Hint id="role-hint">
                {values.role === "ADMIN"
                  ? "Bisa mengembalikan uang, membayar toko, dan mengatur pengguna."
                  : "Langsung punya dompet berisi saldo dan poin demo."}
              </Hint>
            </div>
          </div>
          <div className="border-t border-border px-5 py-4 sm:px-6">
            <Button
              type="submit"
              size="lg"
              className="w-full"
              aria-busy={busy}
            >
              {busy ? "Sedang membuat akun" : "Buat akun"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
