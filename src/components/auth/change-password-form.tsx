"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import { Notice } from "@/components/ui/notice";
import { changePassword, toApiProblem } from "@/lib/api";
import { validatePassword } from "@/lib/users";
import { PasswordField } from "./password-field";

type Errors = { current?: string; next?: string; form?: string };

export function ChangePasswordForm({
  username,
  temporaryPassword,
  submitLabel,
  onDone,
  onBusyChange,
  children,
}: {
  username: string;
  /** Already checked at sign-in, so it is not asked again. */
  temporaryPassword?: string;
  submitLabel: string;
  onDone: () => void;
  onBusyChange?: (busy: boolean) => void;
  /** Heading above the fields. */
  children: React.ReactNode;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  function fail(problem: Errors) {
    setErrors(problem);
    const id = problem.current
      ? "current-password"
      : problem.next
        ? "new-password"
        : null;
    if (id) document.getElementById(id)?.focus();
  }

  function working(value: boolean) {
    setBusy(value);
    onBusyChange?.(value);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const old = temporaryPassword ?? current;
    const invalid: Errors = {
      current: old ? undefined : "Isi password yang sekarang.",
      next:
        validatePassword(next) ??
        (next === old
          ? "Password baru harus berbeda dari yang sekarang."
          : undefined),
    };
    if (invalid.current || invalid.next) return fail(invalid);

    working(true);
    setErrors({});
    try {
      await changePassword(username, old, next);
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      working(false);
      if (status === 401 && !temporaryPassword) {
        return fail({ current: "Password yang sekarang salah." });
      }
      return fail({
        form:
          status === 401
            ? "Password sementara sudah tidak berlaku. Minta yang baru ke admin."
            : status >= 400 && status < 500
              ? (detail ?? title)
              : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi, atau masuk dengan password baru.",
      });
    }
    // Stay busy: the caller takes over from here.
    onBusyChange?.(false);
    onDone();
  }

  return (
    <form
      noValidate
      aria-busy={busy}
      className="grid gap-4"
      onSubmit={(event) => void handleSubmit(event)}
    >
      {children}
      {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}
      {/* Tells password managers which account this belongs to. */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={username}
        readOnly
        hidden
      />
      {temporaryPassword ? null : (
        <div className="grid gap-1.5">
          <PasswordField
            id="current-password"
            label="Password sekarang"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            aria-invalid={errors.current ? true : undefined}
            aria-describedby={errors.current ? "current-hint" : undefined}
          />
          {errors.current ? (
            <Hint id="current-hint" error={errors.current}>
              {null}
            </Hint>
          ) : null}
        </div>
      )}
      <div className="grid gap-1.5">
        <PasswordField
          id="new-password"
          label="Password baru"
          autoComplete="new-password"
          autoFocus={Boolean(temporaryPassword)}
          value={next}
          onChange={(event) => setNext(event.target.value)}
          aria-invalid={errors.next ? true : undefined}
          aria-describedby="new-hint"
        />
        <Hint id="new-hint" error={errors.next}>
          Minimal 8 karakter.
        </Hint>
      </div>
      <Button type="submit" size="lg" aria-busy={busy}>
        {busy ? "Sedang menyimpan" : submitLabel}
      </Button>
    </form>
  );
}
