import { cn } from "@/lib/utils";

/**
 * The mark: a shelf tag whose Z is two equal bars joined by one stroke, the
 * debit and the credit of a journal. Keep in step with src/app/icon.svg.
 */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      aria-hidden="true"
      className={cn("size-9 shrink-0", className)}
    >
      <path
        className="fill-ink-900"
        d="M6 0h27.5L48 14.5V42a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V6a6 6 0 0 1 6-6Z"
      />
      <circle cx="37" cy="13.5" r="2.6" className="fill-label" />
      <path
        className="fill-label"
        d="M10 12h18v7.2L20.6 32H36v7H10v-7.2L17.4 19H10Z"
      />
    </svg>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5", className)}>
      <BrandLogo />
      <span className="text-2xl font-extrabold leading-none tracking-tight [font-stretch:85%]">
        zLedger
      </span>
    </span>
  );
}
