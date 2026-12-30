import type { Currency, Entry, ReferenceType } from "@/types/api";

export interface JournalLine {
  id: string;
  party: string;
  amount: number;
}

export interface JournalGroup {
  currency: Currency;
  /** Debit entries: where the value comes from. */
  out: JournalLine[];
  /** Credit entries: where it lands. */
  in: JournalLine[];
  difference: number;
}

export type JournalEntry = Pick<
  Entry,
  "id" | "ownerId" | "accountType" | "currency" | "entryType" | "amount"
>;

export const TRANSACTION_TITLE: Record<ReferenceType, string> = {
  PAYMENT: "Belanja",
  REWARD: "Poin dari belanja",
  REDEMPTION: "Tukar voucher",
  REFUND: "Pengembalian",
  SETTLEMENT: "Pencairan ke toko",
};

/** The one store whose name is known, such as the one just paid. */
export interface NamedStore {
  merchantId: string;
  name: string;
}

function partyName(
  entry: JournalEntry,
  ownerId: string,
  store?: NamedStore | null,
): string {
  if (entry.ownerId === ownerId) return "Dompet Anda";
  if (entry.ownerId.startsWith("system-promo-")) return "Potongan voucher, ditanggung Kiosq";
  if (entry.ownerId.startsWith("system")) {
    return entry.accountType === "REVENUE" ? "Fee Kiosq" : "Kas Kiosq";
  }
  if (entry.ownerId === store?.merchantId) return store.name;
  if (entry.accountType === "REVENUE") return `Toko ${entry.ownerId}`;
  return entry.ownerId;
}

const sum = (lines: JournalLine[]) =>
  lines.reduce((total, line) => total + line.amount, 0);

/** Groups entries per currency, because a journal must balance in each one. */
export function groupJournal(
  entries: JournalEntry[],
  ownerId: string,
  store?: NamedStore | null,
): JournalGroup[] {
  const groups = new Map<Currency, JournalGroup>();
  for (const entry of entries) {
    const group = groups.get(entry.currency) ?? {
      currency: entry.currency,
      out: [],
      in: [],
      difference: 0,
    };
    group[entry.entryType === "DEBIT" ? "out" : "in"].push({
      id: entry.id,
      party: partyName(entry, ownerId, store),
      amount: entry.amount,
    });
    groups.set(entry.currency, group);
  }
  return [...groups.values()]
    .map((group) => ({ ...group, difference: sum(group.out) - sum(group.in) }))
    .sort((a, b) => (a.currency === b.currency ? 0 : a.currency === "IDR" ? -1 : 1));
}
