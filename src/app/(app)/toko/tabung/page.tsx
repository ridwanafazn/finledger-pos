import type { Metadata } from "next";
import { AssetsPage } from "@/components/assets/assets-page";

export const metadata: Metadata = { title: "Tabung dan galon" };

export default function Page() {
  return <AssetsPage />;
}
