"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toApiProblem } from "@/lib/api";
import { formatDateTime, formatNumber } from "@/lib/format";
import { runStockReconciliation } from "@/lib/proof";
import type { StockReconciliationResponse } from "@/types/api";
import {
  ProofSection,
  ResultTable,
  StatBox,
  StatList,
  Verdict,
} from "./proof-ui";

export function StockLab() {
  const [running, setRunning] = useState(false);
  const [run, setRun] = useState<StockReconciliationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRun() {
    setRunning(true);
    setError(null);
    try {
      setRun(await runStockReconciliation());
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setError(
        status === 403
          ? "Pemeriksaan stok khusus admin. Masuk sebagai Admin untuk menjalankannya."
          : (detail ?? title),
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <ProofSection
      title="Stok cocok dengan pergerakannya"
      description="Setiap perubahan stok dicatat sebagai pergerakan yang tidak bisa diubah. Pemeriksaan ini menjumlahkan semuanya, lalu membandingkannya dengan stok setiap barang di setiap lokasi. Stok yang ditahan pesanan juga dicocokkan."
      action={
        <Button
          onClick={() => void (running ? undefined : handleRun())}
          aria-busy={running}
        >
          {running ? "Memeriksa" : "Periksa stok"}
        </Button>
      }
    >
      {error ? <Verdict ok={false}>{error}</Verdict> : null}
      {run ? (
        <div className="mt-6 space-y-6">
          <StatList>
            <StatBox
              label="Stok diperiksa"
              value={formatNumber(run.balancesChecked)}
            />
            <StatBox
              label="Pergerakan dijumlahkan"
              value={formatNumber(run.movementsChecked)}
            />
            <StatBox
              label="Selisih"
              value={formatNumber(run.discrepancyCount)}
            />
            <StatBox
              label="Lama pemeriksaan"
              value={`${formatNumber(run.durationMs)} ms`}
            />
          </StatList>
          <Verdict ok={run.status === "BALANCED"}>
            {run.status === "BALANCED"
              ? "Semua stok cocok dengan riwayat pergerakannya."
              : "Ada stok yang tidak cocok dengan riwayatnya."}
          </Verdict>
          {run.discrepancies.length ? (
            <ResultTable
              caption="Selisih pertama yang ditemukan"
              columns={["Barang", "Stok", "Jumlah pergerakan"]}
            >
              {run.discrepancies.map((item) => (
                <tr key={`${item.locationId}-${item.sku}`}>
                  <td>{item.sku}</td>
                  <td>{formatNumber(item.onHand)}</td>
                  <td>{formatNumber(item.movementTotal)}</td>
                </tr>
              ))}
            </ResultTable>
          ) : null}
          {run.reservedDiscrepancies.length ? (
            <ResultTable
              caption="Stok yang ditahan tetapi tidak cocok dengan pesanan"
              columns={["Barang", "Ditahan", "Menurut pesanan"]}
            >
              {run.reservedDiscrepancies.map((item) => (
                <tr key={`${item.locationId}-${item.sku}`}>
                  <td>{item.sku}</td>
                  <td>{formatNumber(item.reserved)}</td>
                  <td>{formatNumber(item.reservedByOrders)}</td>
                </tr>
              ))}
            </ResultTable>
          ) : null}
          {run.unknownReferences.length ? (
            <p className="break-words text-sm">
              Tidak dikenal di katalog atau daftar lokasi:{" "}
              {run.unknownReferences.join(", ")}
            </p>
          ) : null}
          <p className="text-sm text-ink-700">
            Selesai {formatDateTime(run.completedAt)}.
          </p>
        </div>
      ) : null}
    </ProofSection>
  );
}
