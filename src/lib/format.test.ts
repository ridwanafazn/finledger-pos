import { describe, expect, it } from "vitest";
import { formatDateTime, formatMoney } from "./format";
import { groupJournal, type JournalEntry } from "./journal";

const entry = (
  id: string,
  currency: "IDR" | "A_POIN",
  entryType: "DEBIT" | "CREDIT",
  amount: number,
): JournalEntry => ({
  id,
  currency,
  entryType,
  amount,
  ownerId: entryType === "DEBIT" ? "me" : "merch-001",
  accountType: entryType === "DEBIT" ? "LIABILITY" : "REVENUE",
});

describe("format", () => {
  it("names the unit of every amount", () => {
    expect(formatMoney(137_500, "IDR")).toBe("Rp137.500");
    expect(formatMoney(1_000, "A_POIN")).toBe("1.000 poin");
  });

  it("reads backend timestamps without a zone as UTC", () => {
    expect(formatDateTime("2026-12-27T05:43:00")).toBe(
      formatDateTime("2026-12-27T05:43:00Z"),
    );
  });
});

describe("journal", () => {
  it("balances each currency on its own", () => {
    const groups = groupJournal(
      [
        entry("1", "A_POIN", "DEBIT", 1_000),
        entry("2", "A_POIN", "CREDIT", 1_000),
        entry("3", "IDR", "DEBIT", 137_500),
        entry("4", "IDR", "CREDIT", 137_000),
      ],
      "me",
    );
    expect(groups.map((g) => [g.currency, g.difference])).toEqual([
      ["IDR", 500],
      ["A_POIN", 0],
    ]);
    expect(groups[0].out[0].party).toBe("Dompet Anda");
    expect(groups[0].in[0].party).toBe("Toko merch-001");
  });
});
