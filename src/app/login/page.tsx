"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import { DemoAccountSlider } from "@/components/auth/demo-account-slider";
import { ReceiptPreview } from "@/components/auth/receipt-preview";
import { BrandMark } from "@/components/layout/brand-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiProblemError, api } from "@/lib/api";
import { hasSession, setSession } from "@/lib/auth";
import {
  DEMO_ACCOUNTS,
  SHOW_DEMO_ACCOUNTS,
  type DemoAccount,
} from "@/lib/demo-accounts";
import type { AuthLoginResponse } from "@/types/api";

function delay(ms: number): CSSProperties {
  return { "--rise-delay": `${ms}ms` } as CSSProperties;
}

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <BrandMark />
      <div>
        <p className="text-[15px] font-bold leading-tight text-ink-900">
          zLedger
        </p>
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-ink-500">
          Belanja dan Poin
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDemo, setPendingDemo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasSession()) {
      router.replace("/");
      return;
    }
    // Warm the kiosk so the redirect after sign-in feels instant.
    router.prefetch("/");
  }, [router]);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void signIn(username, password);
  }

  function handleDemo(account: DemoAccount) {
    setUsername(account.username);
    setPassword(account.password);
    setPendingDemo(account.username);
    void signIn(account.username, account.password);
  }

  async function signIn(user: string, pass: string) {
    setSubmitting(true);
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
      if (caught instanceof ApiProblemError) {
        setError(
          caught.problem.status === 401
            ? "Username atau password salah."
            : (caught.problem.detail ?? caught.problem.title),
        );
      } else {
        setError("Tidak dapat masuk. Periksa koneksi ke backend.");
      }
      setSubmitting(false);
      setPendingDemo(null);
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="hidden flex-col border-r border-border bg-surface-muted p-12 lg:flex">
        <Brand />

        <div className="my-auto max-w-md py-12">
          <h1
            className="animate-rise text-balance text-[42px] font-extrabold leading-[1.08] tracking-tight text-ink-900"
            style={delay(40)}
          >
            Belanja hemat, poin tetap utuh.
          </h1>
          <p
            className="animate-rise mt-4 text-[15px] leading-relaxed text-ink-500"
            style={delay(140)}
          >
            Bayar dengan saldo IDR dan A-Poin sekaligus. Setiap pembayaran
            langsung tercatat sebagai jurnal ledger yang seimbang.
          </p>
          <div className="mt-9">
            <ReceiptPreview />
          </div>
        </div>
      </aside>

      <main className="flex min-w-0 flex-col bg-surface">
        <div className="p-5 lg:hidden">
          <Brand />
        </div>

        <div className="flex flex-1 items-center justify-center px-5 pb-10 pt-2 sm:px-10 lg:py-10">
          <div className="w-full max-w-[25rem]">
            <div className="animate-rise" style={delay(60)}>
              <h2 className="text-2xl font-bold tracking-tight text-ink-900">
                Masuk ke zLedger
              </h2>
              <p className="mt-1.5 text-balance text-[14px] leading-relaxed text-ink-500">
                Masuk untuk mulai belanja.
              </p>
            </div>

            <form
              onSubmit={handleSubmit}
              className="animate-rise mt-6 space-y-4"
              style={delay(140)}
            >
              <div className="space-y-1.5">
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
                  placeholder="customer"
                />
              </div>

              <div className="space-y-1.5">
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
                    placeholder="Masukkan password"
                    className="pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={
                      showPassword ? "Sembunyikan password" : "Tampilkan password"
                    }
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-surface-muted hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <p
                  id="login-error"
                  role="alert"
                  className="rounded-xl border border-debit/20 bg-debit/5 px-3 py-2.5 text-[12px] font-medium leading-relaxed text-rose-700"
                >
                  {error}
                </p>
              ) : null}

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={submitting}
              >
                {submitting && pendingDemo === null ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Memverifikasi
                  </>
                ) : (
                  <>
                    Masuk
                    <ArrowRight className="size-4" />
                  </>
                )}
              </Button>
            </form>

            {SHOW_DEMO_ACCOUNTS ? (
              <div
                className="animate-rise mt-7 border-t border-border pt-5"
                style={delay(220)}
              >
                <DemoAccountSlider
                  accounts={DEMO_ACCOUNTS}
                  disabled={submitting}
                  pendingUsername={pendingDemo}
                  onSelect={handleDemo}
                />
              </div>
            ) : null}

            <p className="mt-6 text-center text-[11px] leading-relaxed text-ink-500">
              Data demo sintetis. Sesi tersimpan di perangkat ini.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
