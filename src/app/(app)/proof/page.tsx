import type { Metadata } from "next";
import { ProofPage } from "@/components/proof/proof-page";

export const metadata: Metadata = {
  title: "Pusat bukti",
  description:
    "Uji idempotency, konkurensi, dan integritas ledger langsung ke FinLedger Engine.",
};

export default function Page() {
  return <ProofPage />;
}
