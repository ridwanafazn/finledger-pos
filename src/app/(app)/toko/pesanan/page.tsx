import type { Metadata } from "next";
import { StoreOrdersPage } from "@/components/orders/store-orders-page";

export const metadata: Metadata = { title: "Pesanan toko" };

export default function Page() {
  return <StoreOrdersPage />;
}
