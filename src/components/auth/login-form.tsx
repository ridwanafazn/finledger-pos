"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ShieldCheck, ShoppingBasket, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { signIn, toApiProblem } from "@/lib/api";
import { hasSession } from "@/lib/auth";
import {
  DEMO_ACCOUNTS,
  SHOW_DEMO_ACCOUNTS,
  type DemoAccount,
} from "@/lib/demo-accounts";
import { ChangePasswordForm } from "./change-password-form";
import { PasswordField } from "./password-field";

const ROLE_ICON = {
  CUSTOMER: ShoppingBasket,
  MERCHANT: Store,
  ADMIN: ShieldCheck,
};

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  /** Username being signed in, or null when idle. */
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Signed in with a temporary password: only good for making a new one. */
  const [temporary, setTemporary] = useState<{
    username: string;
    password: string;
  } | null>(null);

  useEffect(() => {
    if (hasSession()) {
      router.replace("/");
      return;
    }
    // Warm the kiosk so the redirect after sign-in feels instant.
    router.prefetch("/");
  }, [router]);

  /** Only fills in the form; signing in stays a separate step. */
  function handleDemo(account: DemoAccount) {
    setUsername(account.username);
    setPassword(account.password);
    setError(null);
    document.getElementById("sign-in")?.focus();
  }

  async function handleSignIn(user: string, pass: string) {
    if (pending) return;
    setPending(user);
    setError(null);

    try {
      await signIn(user, pass);
      // Stay in the loading state until the kiosk takes over.
      router.replace("/");
    } catch (caught) {
      const { status, errorCode, detail, title } = toApiProblem(caught);
      if (errorCode === "PASSWORD_CHANGE_REQUIRED") {
        setTemporary({ username: user, password: pass });
      } else {
        setError(
          status === 401 ? "Username atau password salah." : (detail ?? title),
        );
      }
      setPending(null);
    }
  }

  if (temporary) {
    return (
      <ChangePasswordForm
        username={temporary.username}
        temporaryPassword={temporary.password}
        submitLabel="Simpan dan masuk"
        onDone={() => router.replace("/")}
      >
        <div>
          <h2 className="text-2xl font-bold tracking-tight">
            Buat password baru
          </h2>
          <p className="mt-1">
            Password dari admin untuk{" "}
            <strong className="break-words">{temporary.username}</strong> hanya
            sementara. Ganti dengan password Anda sendiri.
          </p>
        </div>
      </ChangePasswordForm>
    );
  }

  return (
    <div aria-busy={pending !== null}>
      {error ? (
        <Notice tone="danger" id="login-error" className="mb-5">
          {error}
        </Notice>
      ) : null}

      {SHOW_DEMO_ACCOUNTS ? (
        <section aria-labelledby="demo-heading">
          <h2 id="demo-heading" className="text-lg font-bold">
            Coba dengan akun demo
          </h2>
          <p className="mt-1 text-sm">
            Pilih akun untuk mengisi form di bawah, lalu tekan Masuk.
          </p>
          <ul className="mt-2.5 grid gap-2">
            {DEMO_ACCOUNTS.map((account) => {
              const Icon = ROLE_ICON[account.role];
              const chosen =
                username === account.username && password === account.password;
              return (
                <li key={account.username}>
                  <button
                    type="button"
                    aria-pressed={chosen}
                    disabled={pending !== null}
                    onClick={() => handleDemo(account)}
                    className="flex min-h-16 w-full items-center justify-between gap-3 rounded-md border border-control px-4 py-2.5 text-left transition-colors duration-150 enabled:hover:border-ink-900 enabled:hover:bg-label aria-pressed:border-ink-900 aria-pressed:bg-surface-muted"
                  >
                    <Icon aria-hidden="true" className="size-6 shrink-0" />
                    <span className="flex-1">
                      <span className="block font-bold">{account.title}</span>
                      <span className="block text-sm">
                        {account.description}
                      </span>
                    </span>
                    {chosen ? (
                      <Check aria-hidden="true" className="size-5 shrink-0" />
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <form
        className="mt-8 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSignIn(username, password);
        }}
      >
        <h2 className="text-lg font-bold">
          {SHOW_DEMO_ACCOUNTS ? "Atau pakai akun sendiri" : "Masuk"}
        </h2>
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
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
        </div>
        <PasswordField
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "login-error" : undefined}
        />
        <Button
          id="sign-in"
          type="submit"
          size="lg"
          aria-busy={pending !== null && pending === username}
        >
          {pending !== null && pending === username ? "Sedang masuk" : "Masuk"}
        </Button>
        <p>
          Belum punya akun?{" "}
          <Link
            href="/daftar"
            className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 hover:decoration-2"
          >
            Daftar
          </Link>
        </p>
      </form>
    </div>
  );
}
