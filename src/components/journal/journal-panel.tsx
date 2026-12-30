"use client";

import { Notice } from "@/components/ui/notice";
import { Skeleton } from "@/components/ui/skeleton";
import { useJournal } from "@/hooks/use-transactions";
import { getWalletOwnerId } from "@/lib/auth";
import type { NamedStore } from "@/lib/journal";
import { JournalView } from "./journal-view";

/** Loads one transaction and shows its journal. */
export function JournalPanel({
  transactionId,
  store,
}: {
  transactionId: string;
  store?: NamedStore | null;
}) {
  const { journal, error } = useJournal(transactionId);

  if (error) {
    return (
      <Notice tone="danger">
        Jurnal tidak dapat dimuat. {error.detail ?? error.title}
      </Notice>
    );
  }
  if (!journal) {
    return (
      <div role="status">
        <span className="sr-only">Memuat jurnal</span>
        <Skeleton className="h-52" />
      </div>
    );
  }
  return (
    <JournalView
      key={journal.id}
      entries={journal.entries}
      ownerId={getWalletOwnerId()}
      store={store}
      caption="Jurnal transaksi: nilai yang keluar dan yang masuk"
    />
  );
}
