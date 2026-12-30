import type { Metadata } from "next";
import { StorePicker } from "@/components/kiosk/store-picker";

export const metadata: Metadata = { title: "Pilih toko" };

export default function Page() {
  return <StorePicker />;
}
