import type { Metadata } from "next";
import { LocationsPage } from "@/components/central/locations-page";

export const metadata: Metadata = { title: "Toko dan gudang" };

export default function Page() {
  return <LocationsPage />;
}
