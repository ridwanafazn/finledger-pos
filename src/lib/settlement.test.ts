import { expect, it } from "vitest";
import type { SettlementResponse } from "@/types/api";
import { nextPeriod, toInputValue } from "./settlement";

const NOW = new Date("2026-12-27T07:30:40Z");
const batch = (periodEnd: string, status = "PAID") =>
  ({ periodEnd, status }) as SettlementResponse;

it("starts where the last batch that counts ended", () => {
  const period = nextPeriod(
    [
      batch("2026-12-27T05:00:00", "CANCELLED"),
      batch("2026-12-20T00:00:00"),
      batch("2026-12-26T17:00:00"),
    ],
    NOW,
  );
  expect(period.start.toISOString()).toBe("2026-12-26T17:00:00.000Z");
});

it("ends before now, so late payments fall in the next batch", () => {
  expect(nextPeriod([], NOW).end.toISOString()).toBe(
    "2026-12-27T07:29:00.000Z",
  );
});

it("keeps odd seconds, which would otherwise overlap the last batch", () => {
  const date = new Date("2026-12-26T17:00:07Z");
  expect(new Date(toInputValue(date)).getTime()).toBe(date.getTime());
});
