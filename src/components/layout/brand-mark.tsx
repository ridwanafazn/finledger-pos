import { cn } from "@/lib/utils";

/**
 * The mark: the q of Kiosq, which is also a shopping basket. The bowl of the
 * letter is the basket and the rest is its handle. Keep in step with
 * src/app/icon.svg.
 */
const HANDLE = "M7 20A17 17 0 0 1 41 20V44H32V20A8 8 0 0 0 16 20Z";
const BASKET = "M7.5 24H28.5V37H24A17 17 0 0 1 7.5 24Z";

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
      viewBox="-6 -6.5 60 60"
      aria-hidden="true"
      className={cn("size-9 shrink-0", className)}
    >
      {bare ? null : (
        <rect
          x="-6"
          y="-6.5"
          width="60"
          height="60"
          rx="11.5"
          className="fill-ink-900"
        />
      )}
      <path
        data-piece="handle"
        d={HANDLE}
        className={bare ? "fill-ink-900" : "fill-label"}
      />
      <path
        data-piece="basket"
        d={BASKET}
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
        Kiosq
      </span>
    </span>
  );
}
