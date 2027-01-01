import type { Metadata } from "next";
import { ProductsPage } from "@/components/central/products-page";

export const metadata: Metadata = { title: "Produk" };

export default function Page() {
  return <ProductsPage />;
}
