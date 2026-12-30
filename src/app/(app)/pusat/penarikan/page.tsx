import type { Metadata } from "next";
import { RecallsPage } from "@/components/supply/recalls-page";

export const metadata: Metadata = { title: "Lacak dan tarik batch" };

export default function Page() {
  return <RecallsPage />;
}
