import type { Metadata } from "next";
import { FranchisePage } from "@/components/franchise/franchise-page";

export const metadata: Metadata = { title: "Waralaba" };

export default function Page() {
  return <FranchisePage />;
}
