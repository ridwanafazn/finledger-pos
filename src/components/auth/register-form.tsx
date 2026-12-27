"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { signIn, toApiProblem, api } from "@/lib/api";
import { hasSession } from "@/lib/auth";
import type { RegisterRequest, UserResponse } from "@/types/api";
import { PasswordField } from "./password-field";

type Field = "username" | "password";
type Errors = Partial<Record<Field | "form", string>>;

/** The same limits as RegisterRequest in the backend. */
function validate(username: string, password: string): Errors {
  const errors: Errors = {};
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(username)) {
    errors.username =
      "Pakai 3 sampai 32 karakter: huruf, angka, titik, garis bawah, atau strip.";
  }
  if (password.length < 8 || password.length > 72) {
    errors.password = "Pakai 8 sampai 72 karakter.";
  }
  return errors;
}

export function RegisterForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (hasSession()) router.replace("/");
  }, [router]);

  function fail(next: Errors) {
    setErrors(next);
    setPending(false);
    const field = next.username
      ? "username"
      : next.password
        ? "password"
        : null;
    if (field) document.getElementById(field)?.focus();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;

    const name = username.trim();
    const invalid = validate(name, password);
    if (invalid.username || invalid.password) return fail(invalid);

    setPending(true);
    setErrors({});
    const body: RegisterRequest = {
      username: name,
      password,
      fullName: fullName.trim() || undefined,
    };

    try {
      await api.post<UserResponse>("/auth/register", body, {
        skipErrorToast: true,
        skipAuthRedirect: true,
      });
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      if (status === 409) {
        return fail({
          username: "Username ini sudah dipakai. Coba yang lain.",
        });
      }
      // Without an answer the account may exist already.
      return fail({
        form:
          status === 400
            ? (detail ?? title)
            : "Tidak ada jawaban dari backend. Akun mungkin sudah dibuat, jadi coba masuk dulu.",
      });
    }

    try {
      await signIn(name, password);
      router.replace("/");
    } catch {
      fail({ form: "Akun sudah dibuat, tetapi belum bisa masuk. Coba masuk." });
    }
  }

  const describe = (field: Field) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": `${field}-hint`,
  });

  return (
    <form
      noValidate
      aria-busy={pending}
      className="grid gap-4"
      onSubmit={(event) => void handleSubmit(event)}
    >
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Buat akun</h2>
        <p className="mt-1">
          Akun baru langsung punya dompet berisi saldo dan poin demo.
        </p>
      </div>
      {errors.form ? <Notice tone="danger">{errors.form}</Notice> : null}

      <div className="grid gap-1.5">
        <Label htmlFor="username">Username</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          {...describe("username")}
        />
        <Hint id="username-hint" error={errors.username}>
          Minimal 3 karakter, tanpa spasi.
        </Hint>
      </div>

      <div className="grid gap-1.5">
        <PasswordField
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          {...describe("password")}
        />
        <Hint id="password-hint" error={errors.password}>
          Minimal 8 karakter.
        </Hint>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="full-name">
          Nama lengkap{" "}
          <span className="font-normal text-ink-500">(boleh kosong)</span>
        </Label>
        <Input
          id="full-name"
          name="name"
          autoComplete="name"
          maxLength={128}
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
        />
      </div>

      <Button type="submit" size="lg" aria-busy={pending}>
        {pending ? "Sedang membuat akun" : "Buat akun"}
      </Button>
      <p>
        Sudah punya akun?{" "}
        <Link
          href="/login"
          className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:decoration-2"
        >
          Masuk
        </Link>
      </p>
    </form>
  );
}

function Hint({
  id,
  error,
  children,
}: {
  id: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <p
      id={id}
      className={
        error ? "text-sm font-semibold text-danger" : "text-sm text-ink-500"
      }
    >
      {error ?? children}
    </p>
  );
}
