"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

export const Dialog = DialogPrimitive.Root;
export const DialogTitle = DialogPrimitive.Title;

/** Bottom sheet on phones, centred from the sm breakpoint. */
export function DialogContent({
  children,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink-900/60" />
      <DialogPrimitive.Content
        aria-describedby={undefined}
        className="animate-sheet fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-lg bg-surface pb-[env(safe-area-inset-bottom)] sm:bottom-6 sm:rounded-lg"
        {...props}
      >
        {children}
        <DialogPrimitive.Close
          aria-label="Tutup"
          className="absolute right-2 top-2 grid size-11 place-items-center rounded-md transition-colors duration-150 hover:bg-surface-muted"
        >
          <X aria-hidden="true" className="size-5" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
