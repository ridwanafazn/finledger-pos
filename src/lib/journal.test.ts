import { expect, it } from "vitest";
import { groupJournal, type JournalEntry } from "./journal";

const entry = (
  ownerId: string,
  accountType: JournalEntry["accountType"],
  entryType: JournalEntry["entryType"],
  amount: number,
): JournalEntry => ({
  id: ownerId,
  ownerId,
  accountType,
  currency: "IDR",
  entryType,
  amount,
});

it("splits a payout between the store and the fee", () => {
  const [group] = groupJournal(
    [
      entry("merch-001", "REVENUE", "DEBIT", 50_000),
      entry("system-settlement", "ASSET", "CREDIT", 49_500),
      entry("system-fee", "REVENUE", "CREDIT", 500),
    ],
    "demo-customer",
  );
  expect(group.out.map((line) => line.party)).toEqual(["Toko merch-001"]);
  expect(group.in.map((line) => line.party)).toEqual([
    "Kas zLedger",
    "Fee zLedger",
  ]);
  expect(group.difference).toBe(0);
});
