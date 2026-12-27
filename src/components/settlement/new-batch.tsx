"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { toApiProblem } from "@/lib/api";
import { MERCHANT_ID } from "@/lib/config";
import { newIdempotencyKey } from "@/lib/idempotency";
import {
  createBatch,
  nextPeriod,
  previewBatch,
  toInputValue,
} from "@/lib/settlement";
import type {
  SettlementPreviewResponse,
  SettlementResponse,
} from "@/types/api";
import { Breakdown } from "./batch-parts";

export function NewBatch({
  batches,
  onCreated,
}: {
  batches: SettlementResponse[];
  onCreated: (batch: SettlementResponse) => void;
}) {
  const suggest = (merchant: string, list = batches) => {
    const period = nextPeriod(list.filter((b) => b.merchantId === merchant));
    return {
      from: toInputValue(period.start),
      to: toInputValue(period.end),
    };
  };
  const [merchantId, setMerchantId] = useState(MERCHANT_ID);
  const [period, setPeriod] = useState(() => suggest(MERCHANT_ID));
  /** Until someone picks a time, every calculation runs up to a minute ago. */
  const [picked, setPicked] = useState(false);
  const [busy, setBusy] = useState<"preview" | "create" | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The key belongs to the preview, so creating it twice gives one batch. */
  const [preview, setPreview] = useState<{
    data: SettlementPreviewResponse;
    key: string;
  } | null>(null);

  function edit(change: () => void) {
    change();
    setPreview(null);
    setError(null);
  }

  async function handlePreview(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const range = picked ? period : suggest(merchantId.trim());
    setPeriod(range);
    const start = new Date(range.from);
    const end = new Date(range.to);
    setPreview(null);
    if (!(end > start)) {
      setError("Akhir periode harus setelah awalnya.");
      return;
    }
    if (end.getTime() > Date.now() - 60_000) {
      setError("Akhir periode harus sudah lewat minimal satu menit.");
      return;
    }
    setBusy("preview");
    setError(null);
    try {
      const data = await previewBatch(merchantId.trim(), { start, end });
      setPreview({ data, key: newIdempotencyKey() });
    } catch (caught) {
      const problem = toApiProblem(caught);
      setError(problem.detail ?? problem.title);
    } finally {
      setBusy(null);
    }
  }

  async function handleCreate() {
    if (!preview || busy) return;
    setBusy("create");
    setError(null);
    try {
      const batch = await createBatch(preview.data, preview.key);
      setPreview(null);
      setPeriod(suggest(batch.merchantId, [batch, ...batches]));
      setPicked(false);
      onCreated(batch);
    } catch (caught) {
      const problem = toApiProblem(caught);
      setError(
        problem.status === 409
          ? "Periode ini bertumpuk dengan batch lain. Mulai dari akhir batch terakhir."
          : (problem.detail ?? problem.title),
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="new-heading">
      <h2 id="new-heading" className="text-xl font-bold tracking-tight">
        Hitung periode
      </h2>
      <form
        className="mt-3 grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => void handlePreview(event)}
      >
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="merchant">ID toko</Label>
          <Input
            id="merchant"
            required
            maxLength={64}
            autoCapitalize="none"
            spellCheck={false}
            value={merchantId}
            onChange={(event) =>
              edit(() => {
                setMerchantId(event.target.value);
                setPicked(false);
                setPeriod(suggest(event.target.value.trim()));
              })
            }
          />
        </div>
        {(
          [
            ["from", "Dari"],
            ["to", "Sampai sebelum"],
          ] as const
        ).map(([field, label]) => (
          <div key={field} className="grid min-w-0 gap-1.5">
            <Label htmlFor={`period-${field}`}>{label}</Label>
            <Input
              id={`period-${field}`}
              type="datetime-local"
              step={period[field].length > 16 ? 1 : undefined}
              required
              value={period[field]}
              onChange={(event) =>
                edit(() => {
                  setPicked(true);
                  setPeriod((current) => ({
                    ...current,
                    [field]: event.target.value,
                  }));
                })
              }
            />
          </div>
        ))}
        <Button
          type="submit"
          variant={preview ? "outline" : "default"}
          size="lg"
          aria-busy={busy === "preview"}
          className="sm:col-span-2"
        >
          {busy === "preview" ? "Menghitung" : "Hitung pencairan"}
        </Button>
      </form>

      {error ? (
        <Notice tone="danger" className="mt-5">
          {error}
        </Notice>
      ) : null}

      {preview ? (
        <div role="status" className="mt-6">
          <p className="mb-1 text-sm text-ink-700">
            {preview.data.paymentCount} pembayaran dan{" "}
            {preview.data.refundCount} pengembalian di periode ini.
          </p>
          <Breakdown batch={preview.data} />
          {preview.data.payable ? (
            <Button
              size="lg"
              className="mt-5 w-full"
              aria-busy={busy === "create"}
              onClick={() => void handleCreate()}
            >
              {busy === "create" ? "Membuat batch" : "Buat batch"}
            </Button>
          ) : (
            <div className="mt-4">
              <p className="font-semibold">
                Tidak ada yang bisa dicairkan di periode ini.
              </p>
              <p>Belanja yang baru terjadi bisa dihitung setelah dua menit.</p>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
