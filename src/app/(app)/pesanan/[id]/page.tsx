import type { Metadata } from "next";
import { OrderDetail } from "@/components/orders/order-detail";

export const metadata: Metadata = { title: "Pesanan" };

export default async function Page({ params }: PageProps<"/pesanan/[id]">) {
  const { id } = await params;
  return <OrderDetail id={id} />;
}
