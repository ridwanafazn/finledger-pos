import type { Metadata } from "next";
import { PurchaseOrdersPage } from "@/components/supply/purchase-orders-page";

export const metadata: Metadata = { title: "Pembelian" };

export default function Page() {
  return <PurchaseOrdersPage />;
}
