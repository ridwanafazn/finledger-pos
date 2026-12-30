import type { Metadata } from "next";
import { RestockPage } from "@/components/supply/restock-page";

export const metadata: Metadata = { title: "Isi ulang stok" };

export default function Page() {
  return <RestockPage />;
}
