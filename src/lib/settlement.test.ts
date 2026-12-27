import { expect, it } from "vitest";
import type { SettlementResponse } from "@/types/api";
import { openPeriods, toInputValue } from "./settlement";

const NOW = new Date("2026-12-27T07:30:40Z");
const batch = (start: number, end: number, status = "PAID") =>
  ({
    periodStart: `2026-12-${start}T00:00:00`,
    periodEnd: `2026-12-${end}T00:00:00`,
    status,
  }) as SettlementResponse;
const open = (batches: SettlementResponse[], openedAt?: string) =>
  openPeriods(batches, openedAt, NOW).map(({ start, end }) => [
    start.toISOString().slice(5, 16),
    end.toISOString().slice(5, 16),
  ]);

it("starts at the store's first day and ends a minute ago", () => {
  expect(open([], "2026-10-01T03:04:05.6")).toEqual([
    ["10-01T03:04", "12-27T07:29"],
  ]);
});

it("offers a cancelled period again, before the newest one", () => {
  const batches = [batch(24, 26), batch(22, 24, "CANCELLED"), batch(20, 22)];
  expect(open(batches, "2026-12-20T00:00:00")).toEqual([
    ["12-22T00:00", "12-24T00:00"],
    ["12-26T00:00", "12-27T07:29"],
  ]);
});

it("keeps odd seconds, which would otherwise overlap the last batch", () => {
  const date = new Date("2026-12-26T17:00:07Z");
  expect(new Date(toInputValue(date)).getTime()).toBe(date.getTime());
});
