"use client";

import { useState } from "react";
import { ChevronRight, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { PagedList } from "@/components/ui/paged-list";
import { usePage } from "@/hooks/use-page";
import { toApiProblem } from "@/lib/api";
import { toQuery } from "@/lib/catalog";
import { formatDateTime, formatMoney } from "@/lib/format";
import { decideRefund } from "@/lib/orders";
import type { RefundResponse } from "@/types/api";
import { refundValue } from "./refund-value";

const EMPTY = {
  REQUESTED: "Tidak ada pengajuan yang menunggu.",
  COMPLETED: "Belum ada pengajuan yang disetujui.",
  REJECTED: "Belum ada pengajuan yang ditolak.",
};

export function Requests({ status }: { status: RefundResponse["status"] }) {
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<RefundResponse | null>(null);
  const { data, error, reload } = usePage<RefundResponse>(
    `/refunds?${toQuery({ status, page, size: 12 })}`,
  );
  return (
    <>
      <PagedList
        name="pengajuan"
        data={data}
        error={error}
        empty={EMPTY[status]}
        onRetry={reload}
        onPage={setPage}
      >
        {(refund) => (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setOpen(refund)}
            className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
          >
            <Undo2 aria-hidden="true" className="size-6 shrink-0" />
            <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <span className="min-w-0">
                <span className="block break-words font-semibold">
                  {refund.ownerId}: {refund.reason}
                </span>
                <span className="block text-xs">
                  {refund.orderNumber}, {formatDateTime(refund.createdAt)}
                </span>
              </span>
              <span className="font-bold tabular-nums sm:shrink-0">
                {refundValue(refund)}
              </span>
            </span>
            <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
          </button>
        )}
      </PagedList>
      {open ? (
        <DecisionDialog
          key={open.id}
          refund={open}
          onDecided={(refund) => {
            setOpen(refund);
            reload();
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </>
  );
}

function DecisionDialog({
  refund,
  onDecided,
  onClose,
}: {
  refund: RefundResponse;
  onDecided: (refund: RefundResponse) => void;
  onClose: () => void;
}) {
  const [restock, setRestock] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const waiting = refund.status === "REQUESTED";

  async function decide(decision: "approve" | "reject") {
    if (busy) return;
    setBusy(decision);
    setError(null);
    try {
      onDecided(
        await decideRefund(refund.id, decision, {
          note: note.trim() || undefined,
          restock,
        }),
      );
    } catch (caught) {
      const { status, detail, title } = toApiProblem(caught);
      setError(
        status >= 400 && status < 500
          ? (detail ?? title)
          : "Belum ada jawaban dari backend, jadi hasilnya belum pasti. Coba lagi; uangnya tidak akan dikembalikan dua kali.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent>
        <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
          <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
            Kembalikan {refundValue(refund)}
          </DialogTitle>
          <p className="mt-1 break-words text-sm text-ink-700">
            {refund.ownerId}, {refund.orderNumber},{" "}
            {formatDateTime(refund.createdAt)}
          </p>
          {refund.status === "COMPLETED" ? (
            <Notice tone="ok" className="mt-4">
              Disetujui {refund.decidedBy}. Uangnya sudah masuk ke dompet
              pembeli.
              {refund.pointsRevoked
                ? ` ${formatMoney(refund.pointsRevoked, "A_POIN")} dari belanja ini ikut ditarik.`
                : null}
            </Notice>
          ) : null}
          {refund.status === "REJECTED" ? (
            <Notice tone="ok" className="mt-4">
              Ditolak {refund.decidedBy}. Pembeli bisa mengajukan lagi.
            </Notice>
          ) : null}
          <h3 className="mt-5 font-bold">Alasan pembeli</h3>
          <p className="break-words">{refund.reason}</p>
          {refund.note ? (
            <>
              <h3 className="mt-4 font-bold">Catatan admin</h3>
              <p className="break-words">{refund.note}</p>
            </>
          ) : null}
          <h3 className="mt-5 font-bold">Barang</h3>
          <ul className="mt-1 border-t border-border">
            {refund.items.map((item) => (
              <li
                key={item.sku}
                className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 border-b border-border py-2"
              >
                <span className="min-w-0 break-words">
                  {item.quantity} × {item.name}
                </span>
                {waiting && refund.handedOver ? (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold">
                    <input
                      type="checkbox"
                      className="size-5 accent-ink-900"
                      checked={restock.includes(item.sku)}
                      onChange={(event) =>
                        setRestock((current) =>
                          event.target.checked
                            ? [...current, item.sku]
                            : current.filter((sku) => sku !== item.sku),
                        )
                      }
                    />
                    Layak dijual lagi
                    <span className="sr-only">, {item.name}</span>
                  </label>
                ) : item.restock ? (
                  <span className="text-sm">Kembali ke rak</span>
                ) : null}
              </li>
            ))}
          </ul>
          {waiting ? (
            <>
              <p className="mt-2 text-sm text-ink-700">
                {refund.handedOver
                  ? "Yang dicentang menambah stok toko. Yang rusak biarkan kosong."
                  : "Barangnya belum diserahkan, jadi semuanya otomatis bisa dijual lagi."}
              </p>
              <div className="mt-5 grid gap-1.5">
                <Label htmlFor="note">
                  Catatan untuk pembeli{" "}
                  <span className="font-normal text-ink-500">
                    (boleh kosong)
                  </span>
                </Label>
                <Input
                  id="note"
                  autoComplete="off"
                  maxLength={255}
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              </div>
            </>
          ) : null}
          {error ? (
            <Notice tone="danger" className="mt-4">
              {error}
            </Notice>
          ) : null}
        </div>
        {waiting ? (
          <div className="grid grid-cols-2 gap-2 border-t border-border px-5 py-4 sm:px-6">
            <Button
              variant="outline"
              size="lg"
              aria-busy={busy === "reject"}
              onClick={() => void decide("reject")}
            >
              {busy === "reject" ? "Menolak" : "Tolak"}
            </Button>
            <Button
              size="lg"
              aria-busy={busy === "approve"}
              onClick={() => void decide("approve")}
            >
              {busy === "approve" ? "Mengembalikan" : "Setujui"}
            </Button>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
