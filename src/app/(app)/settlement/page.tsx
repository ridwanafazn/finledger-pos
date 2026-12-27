import type { Metadata } from "next";
import { SettlementPage } from "@/components/settlement/settlement-page";

export const metadata: Metadata = { title: "Pencairan ke toko" };

export default function Page() {
  return <SettlementPage />;
}
