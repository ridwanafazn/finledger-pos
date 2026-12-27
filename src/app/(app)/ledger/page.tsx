import type { Metadata } from "next";
import { Suspense } from "react";
import { LedgerPanel } from "@/components/audit/ledger-panel";

export const metadata: Metadata = {
  title: "Riwayat transaksi",
  description: "Riwayat transaksi zLedger dengan jurnal dua sisi.",
};

export default function Page() {
  return (
    <Suspense>
      <LedgerPanel />
    </Suspense>
  );
}
