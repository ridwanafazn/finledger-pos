import {
  Ban,
  CalendarClock,
  CalendarX,
  CircleCheck,
  PackageX,
  PencilLine,
} from "lucide-react";
import type { VoucherState } from "@/lib/vouchers";

export const STATE = {
  live: { label: "Bisa ditukar", icon: CircleCheck },
  scheduled: { label: "Belum mulai", icon: CalendarClock },
  draft: { label: "Draf", icon: PencilLine },
  stopped: { label: "Dihentikan", icon: Ban },
  empty: { label: "Kuota habis", icon: PackageX },
  ended: { label: "Sudah berakhir", icon: CalendarX },
} satisfies Record<VoucherState, unknown>;
