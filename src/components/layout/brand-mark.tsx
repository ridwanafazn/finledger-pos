import { cn } from "@/lib/utils";

/**
 * The mark: a Z built from one piece used twice, the second turned half a
 * circle. Debit and credit, always the same size. Keep in step with
 * src/app/icon.svg.
 */
const TOP = "M10.84 6H43.96L31.86 22.8H17.86L23.12 15.5H4Z";
const BOTTOM = "M37.16 42H4.04L16.14 25.2H30.14L24.88 32.5H44Z";

/** `bare` leaves out the tile, for the first beat of the splash. */
export function BrandLogo({
  bare = false,
  className,
}: {
  bare?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="-10 -10 68 68"
      aria-hidden="true"
      className={cn("size-9 shrink-0", className)}
    >
      {bare ? null : (
        <rect
          x="-10"
          y="-10"
          width="68"
          height="68"
          rx="13"
          className="fill-ink-900"
        />
      )}
      <path
        data-piece="top"
        d={TOP}
        className={bare ? "fill-ink-900" : "fill-label"}
      />
      <path
        data-piece="bottom"
        d={BOTTOM}
        className={bare ? "fill-ink-900" : "fill-surface"}
      />
    </svg>
  );
}

export function BrandMark({ logoClassName }: { logoClassName?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <BrandLogo className={logoClassName} />
      <span className="text-2xl font-extrabold leading-none tracking-tight [font-stretch:85%]">
        zLedger
      </span>
    </span>
  );
}
