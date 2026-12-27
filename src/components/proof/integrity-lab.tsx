"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatDateTime, formatMoney, formatNumber } from "@/lib/format";
import { fetchReconciliationHistory, runReconciliation } from "@/lib/proof";
import type { ReconciliationRunResponse } from "@/types/api";
import {
  ProofSection,
  ResultTable,
  StatBox,
  StatList,
  Verdict,
} from "./proof-ui";

export function IntegrityLab() {
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<ReconciliationRunResponse | null>(null);
  const [history, setHistory] = useState<ReconciliationRunResponse[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);

    try {
      const result = await runReconciliation();
      setRun(result);
      try {
        setHistory(await fetchReconciliationHistory());
      } catch {
        setHistory([]);
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Rekonsiliasi tidak dapat dijalankan",
      );
    } finally {
      setRunning(false);
    }
  }

  const passed =
    Boolean(run) &&
    run?.status === "BALANCED" &&
    run.discrepancyCount === 0 &&
    run.unbalancedJournalCount === 0;

  return (
    <ProofSection
      title="Saldo cocok dengan jurnal"
      description="Rekonsiliasi membandingkan saldo setiap akun dengan jumlah mutasi ledger, lalu memeriksa keseimbangan setiap jurnal. Satu selisih pun akan muncul di sini."
      action={
        <Button
          onClick={() => void (running ? undefined : handleRun())}
          aria-busy={running}
        >
          {running ? "Memeriksa" : "Jalankan rekonsiliasi"}
        </Button>
      }
    >
      {error ? <Verdict ok={false}>{error}</Verdict> : null}

      {run ? (
        <div className="mt-6 space-y-6">
          <StatList>
            <StatBox
              label="Akun diperiksa"
              value={formatNumber(run.accountsChecked)}
            />
            <StatBox
              label="Temuan saldo"
              value={formatNumber(run.discrepancyCount)}
            />
            <StatBox
              label="Jurnal tidak seimbang"
              value={formatNumber(run.unbalancedJournalCount)}
            />
            <StatBox
              label="Total selisih"
              value={formatMoney(Number(run.totalAbsVariance), "IDR")}
            />
          </StatList>

          <Verdict ok={passed}>
            {passed
              ? "Semua saldo cocok dengan ledger dan seluruh jurnal seimbang."
              : "Ditemukan selisih. Periksa daftar temuan pada detail rekonsiliasi."}
          </Verdict>

          <p className="text-sm text-ink-700">
            Status {run.status}. Selesai{" "}
            {formatDateTime(run.completedAt ?? run.startedAt)}.
          </p>
        </div>
      ) : null}

      {history.length > 0 ? (
        <div className="mt-8">
          <ResultTable
            caption="Riwayat pemeriksaan"
            columns={["Waktu", "Akun", "Temuan", "Hasil"]}
          >
            {history.map((item) => (
              <tr key={item.id}>
                <td>{formatDateTime(item.completedAt ?? item.startedAt)}</td>
                <td>{formatNumber(item.accountsChecked)}</td>
                <td>{formatNumber(item.discrepancyCount)}</td>
                <td
                  className={
                    item.status === "BALANCED"
                      ? "font-bold text-ok"
                      : "font-bold text-danger"
                  }
                >
                  {item.status === "BALANCED" ? "Seimbang" : "Ada selisih"}
                </td>
              </tr>
            ))}
          </ResultTable>
        </div>
      ) : null}
    </ProofSection>
  );
}
