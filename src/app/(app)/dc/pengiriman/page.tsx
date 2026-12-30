import type { Metadata } from "next";
import { ShipmentsPage } from "@/components/supply/transfers-page";

export const metadata: Metadata = { title: "Pengiriman ke toko" };

export default function Page() {
  return <ShipmentsPage />;
}
