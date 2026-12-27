"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

export function TemporaryPassword({
  username,
  password,
}: {
  username: string;
  password: string;
}) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const Icon = copied ? Check : Copy;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-labelledby="temporary-heading"
      className="mt-5 rounded-md border border-ink-900 p-4"
    >
      <h3 id="temporary-heading" tabIndex={-1} className="font-bold outline-none">
        Password sementara
      </h3>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <code className="select-all break-all text-2xl font-bold">
          {password}
        </code>
        <Button variant="outline" onClick={() => void handleCopy()}>
          <Icon aria-hidden="true" />
          {copied ? "Sudah disalin" : "Salin"}
        </Button>
      </div>
      <p className="mt-3 text-sm">
        Catat sekarang, karena tidak akan ditampilkan lagi. Berikan ke{" "}
        {username}; saat masuk, pemilik akun diminta membuat password sendiri.
      </p>
      <p role="status" className={copied === false ? "mt-2 text-sm font-semibold" : "sr-only"}>
        {copied === null
          ? ""
          : copied
            ? "Password sudah disalin"
            : "Browser menolak menyalin. Pilih teksnya, lalu salin sendiri."}
      </p>
    </section>
  );
}
