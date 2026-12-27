"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Eye,
  EyeOff,
  ShieldCheck,
  ShoppingBasket,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { ApiProblemError, api } from "@/lib/api";
import { hasSession, setSession } from "@/lib/auth";
import { DEMO_ACCOUNTS, SHOW_DEMO_ACCOUNTS } from "@/lib/demo-accounts";
import type { AuthLoginResponse } from "@/types/api";

const ROLE_ICON = {
  CUSTOMER: ShoppingBasket,
  MERCHANT: Store,
  ADMIN: ShieldCheck,
};

export function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  /** Username being signed in, or null when idle. */
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasSession()) {
      router.replace("/");
      return;
    }
    // Warm the kiosk so the redirect after sign-in feels instant.
    router.prefetch("/");
  }, [router]);

  async function signIn(user: string, pass: string) {
    if (pending) return;
    setPending(user);
    setError(null);

    try {
      const { data } = await api.post<AuthLoginResponse>(
        "/auth/login",
        { username: user, password: pass },
        { skipErrorToast: true, skipAuthRedirect: true },
      );
      setSession(data);
      // Stay in the loading state until the kiosk takes over.
      router.replace("/");
    } catch (caught) {
      setError(
        caught instanceof ApiProblemError
          ? caught.problem.status === 401
            ? "Username atau password salah."
            : (caught.problem.detail ?? caught.problem.title)
          : "Tidak dapat masuk. Periksa koneksi ke backend.",
      );
      setPending(null);
    }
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
          <ul className="mt-2.5 grid gap-2">
            {DEMO_ACCOUNTS.map((account) => {
              const Icon = ROLE_ICON[account.role];
              return (
                <li key={account.username}>
                  <button
                    type="button"
                    aria-busy={pending === account.username}
                    onClick={() =>
                      void signIn(account.username, account.password)
                    }
                    className="flex min-h-16 w-full items-center justify-between gap-3 rounded-md border border-control px-4 py-2.5 text-left transition-colors duration-150 hover:border-ink-900 hover:bg-label"
                  >
                    <Icon aria-hidden="true" className="size-6 shrink-0" />
                    <span className="flex-1">
                      <span className="block font-bold">{account.title}</span>
                      <span className="block text-sm">
                        {pending === account.username
                          ? "Sedang masuk"
                          : account.description}
                      </span>
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-5 shrink-0"
                    />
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
          void signIn(username, password);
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
        <div className="grid gap-1.5">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "login-error" : undefined}
              className="pr-13"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label="Tampilkan password"
              aria-pressed={showPassword}
              className="absolute right-0.5 top-0.5 grid size-11 place-items-center rounded-md transition-colors duration-150 hover:bg-surface-muted"
            >
              {showPassword ? (
                <EyeOff aria-hidden="true" className="size-5" />
              ) : (
                <Eye aria-hidden="true" className="size-5" />
              )}
            </button>
          </div>
        </div>
        <Button
          type="submit"
          size="lg"
          aria-busy={pending !== null && pending === username}
        >
          {pending !== null && pending === username ? "Sedang masuk" : "Masuk"}
        </Button>
      </form>
    </div>
  );
}
