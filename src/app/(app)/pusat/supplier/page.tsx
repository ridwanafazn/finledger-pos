import type { Metadata } from "next";
import { SuppliersPage } from "@/components/supply/suppliers-page";

export const metadata: Metadata = { title: "Supplier" };

export default function Page() {
  return <SuppliersPage />;
}
