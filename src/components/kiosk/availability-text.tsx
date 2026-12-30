import { CircleCheck, CircleMinus, CircleX } from "lucide-react";
import { AVAILABILITY_LABEL } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import type { Availability } from "@/types/api";

const LOOK = {
  AVAILABLE: { icon: CircleCheck, className: "text-ok" },
  LOW: { icon: CircleMinus, className: "text-ink-900" },
  OUT: { icon: CircleX, className: "text-danger" },
};

export function AvailabilityText({ value }: { value: Availability }) {
  const { icon: Icon, className } = LOOK[value];
  return (
    <span
      className={cn("flex items-center gap-1.5 text-sm font-bold", className)}
    >
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {AVAILABILITY_LABEL[value]}
    </span>
  );
}
