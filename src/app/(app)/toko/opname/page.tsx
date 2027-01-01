import type { Metadata } from "next";
import { CountsPage } from "@/components/supply/counts-page";

export const metadata: Metadata = { title: "Opname" };

export default function Page() {
  return <CountsPage role="STORE_STAFF" />;
}
