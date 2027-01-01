import { Fragment } from "react";
import { formatMoney } from "@/lib/format";
import {
  groupJournal,
  type JournalEntry,
  type JournalLine,
  type NamedStore,
} from "@/lib/journal";
import { cn } from "@/lib/utils";
import type { Currency } from "@/types/api";

function Side({
  lines,
  currency,
  align,
}: {
  lines: JournalLine[];
  currency: Currency;
  align: "left" | "right";
}) {
  return (
    <td
      className={cn(
        "w-1/2 pt-3.5 align-top",
        align === "right" && "text-right",
      )}
    >
      {lines.map((line) => (
        <div key={line.id} className="mb-1.5">
          <span className="block break-words text-xs text-ink-500">
            {line.party}
          </span>
          <span className="block text-lg font-bold leading-tight tabular-nums">
            {formatMoney(line.amount, currency)}
          </span>
        </div>
      ))}
    </td>
  );
}

/** Both sides of one journal, balanced per currency. */
export function JournalView({
  entries,
  ownerId,
  caption,
  store,
}: {
  entries: JournalEntry[];
  ownerId: string;
  caption: string;
  store?: NamedStore | null;
}) {
  const groups = groupJournal(entries, ownerId, store);
  const balanced = groups.every((group) => group.difference === 0);

  return (
    <div>
      <table className="w-full table-fixed border-separate border-spacing-x-px border-spacing-y-0">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="text-sm">
            <th
              scope="col"
              className="border-b-2 border-ink-900 pb-2 text-left font-bold"
            >
              Keluar <span className="font-normal text-ink-500">(debit)</span>
            </th>
            <th
              scope="col"
              className="border-b-2 border-ink-900 pb-2 text-right font-bold"
            >
              Masuk <span className="font-normal text-ink-500">(kredit)</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <Fragment key={group.currency}>
              <tr>
                <Side
                  lines={group.out}
                  currency={group.currency}
                  align="left"
                />
                <Side
                  lines={group.in}
                  currency={group.currency}
                  align="right"
                />
              </tr>
              <tr aria-hidden="true">
                {["origin-right", "origin-left [animation-delay:180ms]"].map(
                  (origin) => (
                    <td key={origin}>
                      <div
                        className={cn(
                          "animate-flow h-3.5",
                          group.currency === "IDR" ? "bg-idr" : "bg-poin",
                          origin,
                        )}
                      />
                    </td>
                  ),
                )}
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
      <p
        className={cn(
          "mt-4 rounded-md px-3 py-3 text-center text-sm font-bold tabular-nums",
          balanced ? "bg-surface-muted" : "border border-danger text-danger",
        )}
      >
        {balanced ? "Seimbang, selisih " : "Tidak seimbang, selisih "}
        {groups
          .map((group) => formatMoney(group.difference, group.currency))
          .join(" dan ")}
      </p>
    </div>
  );
}
