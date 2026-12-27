"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatMoney, shortId } from "@/lib/format";
import {
  fetchIdempotencyCache,
  runIdempotencyBurst,
  type IdempotencyBurst,
} from "@/lib/proof";
import type {
  Currency,
  IdempotencyInspectionResponse,
} from "@/types/api";
import { CacheRow } from "./cache-row";
import {
  ProofSection,
  ResultTable,
  StatBox,
  StatList,
  StatusText,
  Verdict,
} from "./proof-ui";

const AMOUNT = 1_000;

export function IdempotencyLab() {
  const [running, setRunning] = useState(false);
  const [burst, setBurst] = useState<IdempotencyBurst | null>(null);
  const [cache, setCache] = useState<IdempotencyInspectionResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);
    setBurst(null);
    setCache(null);

    try {
      const result = await runIdempotencyBurst(AMOUNT);
      setBurst(result);
      try {
        setCache(await fetchIdempotencyCache(result.key));
      } catch {
        setCache(null);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Uji idempotency tidak dapat dijalankan",
      );
    } finally {
      setRunning(false);
    }
  }

  const uniqueTransactions = burst
    ? new Set(
        burst.results
          .map((result) => result.transactionId)
          .filter((value): value is string => Boolean(value)),
      ).size
    : 0;
  const delta = burst ? burst.before - burst.after : 0;
  const passed =
    Boolean(burst) &&
    uniqueTransactions === 1 &&
    delta === AMOUNT &&
    burst?.replay.ok === true;

  const cached = (cache?.entries[0]?.cachedResponse ?? null) as Record<
    string,
    unknown
  > | null;
  const balances = (cached?.balances ?? {}) as Record<string, number>;

  return (
    <ProofSection
      title="Lima request, satu transaksi"
      description={`Lima request checkout identik dikirim bersamaan dengan satu X-Idempotency-Key. Backend harus membuat satu transaksi dan memotong saldo tepat ${formatMoney(AMOUNT, "IDR")} satu kali.`}
      action={
        <Button
          onClick={() => void (running ? undefined : handleRun())}
          aria-busy={running}
        >
          {running ? "Menjalankan" : "Jalankan 5 request"}
        </Button>
      }
    >
      {error ? <Verdict ok={false}>{error}</Verdict> : null}

      {burst ? (
        <div className="mt-6 space-y-6">
          <StatList>
            <StatBox label="Request" value="5" />
            <StatBox
              label="Transaksi unik"
              value={String(uniqueTransactions)}
            />
            <StatBox label="Saldo turun" value={formatMoney(delta, "IDR")} />
          </StatList>

          <Verdict ok={passed}>
            {passed
              ? "Lima request menghasilkan satu transaksi dan saldo hanya berkurang satu kali."
              : "Hasil tidak sesuai. Periksa jumlah transaksi unik dan perubahan saldo."}
          </Verdict>

          <ResultTable
            caption="Hasil per request"
            columns={["Request", "Status", "Durasi", "Transaksi"]}
          >
            {[
              ...burst.results.map((result) => ({
                ...result,
                name: String(result.index + 1),
              })),
              { ...burst.replay, name: "Ulangan" },
            ].map((result) => (
              <tr key={result.name}>
                <td>{result.name}</td>
                <td>
                  <StatusText ok={result.ok} status={result.status} />
                </td>
                <td>{result.durationMs.toFixed(0)} ms</td>
                <td className="break-all font-mono text-xs">
                  {result.transactionId
                    ? shortId(result.transactionId, 12)
                    : (result.errorCode ?? "gagal")}
                </td>
              </tr>
            ))}
          </ResultTable>

          {cache && cache.entries.length > 0 ? (
            <div>
              <h3 className="text-base font-bold">Respons tersimpan di Redis</h3>
              <p className="mt-0.5 break-all text-xs text-ink-500">
                {cache.entries[0].scope}, berlaku {cache.entries[0].ttlSeconds}{" "}
                detik lagi
              </p>
              <dl className="mt-2">
                <CacheRow
                  label="Transaksi"
                  value={String(cached?.transactionId ?? "tidak tersedia")}
                  mono
                />
                <CacheRow
                  label="Status"
                  value={String(cached?.status ?? "tidak tersedia")}
                />
                <CacheRow
                  label="Total"
                  value={formatMoney(
                    Number(cached?.totalAmount ?? 0),
                    (cached?.currency as Currency) ?? "IDR",
                  )}
                />
                <CacheRow
                  label="Saldo IDR"
                  value={formatMoney(Number(balances.IDR ?? 0), "IDR")}
                />
                <CacheRow
                  label="Saldo A-Poin"
                  value={formatMoney(Number(balances.A_POIN ?? 0), "A_POIN")}
                />
              </dl>
            </div>
          ) : null}
        </div>
      ) : null}
    </ProofSection>
  );
}
