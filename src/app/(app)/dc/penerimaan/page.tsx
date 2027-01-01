import type { Metadata } from "next";
import { ReceivingPage } from "@/components/supply/receiving-page";

export const metadata: Metadata = { title: "Penerimaan barang" };

export default function Page() {
  return <ReceivingPage />;
}
