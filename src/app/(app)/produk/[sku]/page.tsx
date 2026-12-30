import type { Metadata } from "next";
import { ProductDetail } from "@/components/kiosk/product-detail";

export const metadata: Metadata = { title: "Produk" };

export default async function Page({ params }: PageProps<"/produk/[sku]">) {
  const { sku } = await params;
  return <ProductDetail sku={sku} />;
}
