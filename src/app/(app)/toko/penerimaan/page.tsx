import type { Metadata } from "next";
import { StoreReceivingPage } from "@/components/supply/transfers-page";

export const metadata: Metadata = { title: "Barang datang" };

export default function Page() {
  return <StoreReceivingPage />;
}
