"use client";

import { Button } from "./button";
import { Dialog, DialogContent, DialogTitle } from "./dialog";
import { Hint } from "./hint";
import { Label } from "./label";
import { Notice } from "./notice";

/** A form in a dialog. It cannot be closed while it is being saved. */
export function FormDialog({
  title,
  error,
  busy,
  submit,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  error?: string;
  busy: boolean;
  submit: string;
  onSubmit: () => Promise<void>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent>
        <form
          noValidate
          aria-busy={busy}
          className="flex min-h-0 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!busy) void onSubmit();
          }}
        >
          <div className="grid gap-4 overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
            <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
              {title}
            </DialogTitle>
            {error ? <Notice tone="danger">{error}</Notice> : null}
            {children}
          </div>
          <div className="border-t border-border px-5 py-4 sm:px-6">
            <Button type="submit" size="lg" className="w-full" aria-busy={busy}>
              {busy ? "Menyimpan" : submit}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Label, control and the help or error under it. */
export function Field({
  id,
  label,
  optional,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: (props: {
    id: string;
    "aria-invalid"?: true;
    "aria-describedby"?: string;
  }) => React.ReactNode;
}) {
  const described = error || hint ? `${id}-hint` : undefined;
  return (
    <div className="grid content-start gap-1.5">
      <Label htmlFor={id}>
        {label}
        {optional ? (
          <span className="font-normal text-ink-500"> (boleh kosong)</span>
        ) : null}
      </Label>
      {children({
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": described,
      })}
      {described ? (
        <Hint id={described} error={error}>
          {hint}
        </Hint>
      ) : null}
    </div>
  );
}

/** What to tell when saving failed. */
export function saveProblem({
  status,
  detail,
  title,
}: {
  status: number;
  detail?: string;
  title: string;
}): string {
  return status >= 400 && status < 500
    ? (detail ?? title)
    : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Muat ulang halaman untuk memeriksanya.";
}
