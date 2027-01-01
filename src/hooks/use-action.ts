"use client";

import { useState } from "react";
import { saveProblem } from "@/components/ui/form-dialog";
import { toApiProblem } from "@/lib/api";

/** Runs one change at a time and keeps why it failed. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  /** True once `work` is done. */
  async function run(work: () => Promise<unknown>): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setError(undefined);
    try {
      await work();
      return true;
    } catch (caught) {
      setError(saveProblem(toApiProblem(caught)));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, setError, run };
}
