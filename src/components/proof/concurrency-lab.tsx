"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toApiProblem } from "@/lib/api";
import { runConcurrencyBurst } from "@/lib/proof";
import type { VoucherRaceResponse } from "@/types/api";
import {
  ProofSection,
  ResultTable,
  StatBox,
  StatList,
  StatusText,
  Verdict,
} from "./proof-ui";

export function ConcurrencyLab() {
  const [running, setRunning] = useState(false);
  const [burst, setBurst] = useState<VoucherRaceResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);
    setBurst(null);

    try {
      setBurst(await runConcurrencyBurst());
    } catch (caught) {
      const { detail, title } = toApiProblem(caught);
      setError(detail ?? title);
    } finally {
      setRunning(false);
    }
  }

  const success = burst?.results.filter((result) => result.ok).length ?? 0;
  const rejected = burst ? burst.results.length - success : 0;
  const remainingQuota = burst?.voucher.remainingQuota ?? 0;
  const passed = Boolean(burst) && success === 5 && remainingQuota === 0;

  return (
    <ProofSection
      title="Kuota lima, dua puluh peminat"
      description="Backend menjalankan dua puluh thread; masing-masing menukar voucher berkuota lima dari dompet berbeda pada saat yang sama. Pessimistic lock pada baris voucher harus membuat tepat lima berhasil dan tidak pernah minus."
      action={
        <Button
          onClick={() => void (running ? undefined : handleRun())}
          aria-busy={running}
        >
          {running ? "Menjalankan" : "Jalankan 20 penukaran"}
        </Button>
      }
    >
      {error ? <Verdict ok={false}>{error}</Verdict> : null}

      {burst ? (
        <div className="mt-6 space-y-6">
          <StatList>
            <StatBox label="Percobaan" value={String(burst.results.length)} />
            <StatBox label="Berhasil" value={String(success)} />
            <StatBox label="Ditolak" value={String(rejected)} />
            <StatBox
              label="Sisa kuota"
              value={String(remainingQuota)}
              hint={`dari ${burst.voucher.totalQuota}`}
            />
          </StatList>

          <Verdict ok={passed}>
            {passed
              ? "Kuota lima terjual tepat lima kali. Tidak ada oversell dan tidak ada kuota negatif."
              : "Hasil tidak sesuai. Periksa jumlah keberhasilan dan sisa kuota."}
          </Verdict>

          <ResultTable
            caption="Hasil per pemilik"
            columns={["Pemilik", "Status", "Sisa kuota"]}
          >
            {burst.results.map((result) => (
              <tr key={result.ownerId}>
                <td className="break-all font-mono text-xs">{result.ownerId}</td>
                <td>
                  <StatusText ok={result.ok} status={result.status} />
                </td>
                <td>
                  {result.ok
                    ? String(result.remainingQuota ?? 0)
                    : (result.errorCode ?? "Tidak dapat")}
                </td>
              </tr>
            ))}
          </ResultTable>
        </div>
      ) : null}
    </ProofSection>
  );
}
