import * as React from "react";
import { cn } from "@/lib/utils";

/** 16px text keeps iOS from zooming into the field. */
export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "h-12 w-full rounded-md border border-control bg-surface px-3.5 text-base text-ink-900 transition-colors duration-150",
      "placeholder:text-ink-500 hover:border-ink-900 aria-invalid:border-danger",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";
