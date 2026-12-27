import type { Metadata } from "next";
import { AccountPanel } from "@/components/account/account-panel";

export const metadata: Metadata = { title: "Akun" };

export default function Page() {
  return <AccountPanel />;
}
