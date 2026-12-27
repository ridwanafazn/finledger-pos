import { cn } from "@/lib/utils";

/** The name set like the big digits on a shelf label. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "text-2xl font-extrabold leading-none tracking-tight [font-stretch:85%]",
        className,
      )}
    >
      zLedger
    </span>
  );
}
