import * as React from "react";
import { ChevronDown } from "lucide-react";

/** Native select, so phones show their own picker. */
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        className="h-12 w-full appearance-none rounded-md border border-control bg-surface pl-3.5 pr-10 text-base text-ink-900 transition-colors duration-150 hover:border-ink-900"
        {...props}
      />
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3 top-3.5 size-5"
      />
    </div>
  );
}
