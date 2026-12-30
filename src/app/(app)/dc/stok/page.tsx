import type { Metadata } from "next";
import { StockPage } from "@/components/stock/stock-page";

export const metadata: Metadata = { title: "Stok gudang" };

export default function Page() {
  return <StockPage type="DC" />;
}
