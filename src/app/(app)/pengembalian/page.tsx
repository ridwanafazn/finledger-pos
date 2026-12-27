import type { Metadata } from "next";
import { RefundPage } from "@/components/refund/refund-page";

export const metadata: Metadata = { title: "Pengembalian" };

export default function Page() {
  return <RefundPage />;
}
