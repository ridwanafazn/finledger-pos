"use client";

import { useRef, useState } from "react";
import { Activity, Gauge, Repeat, Scale, UsersRound } from "lucide-react";
import { ConcurrencyLab } from "./concurrency-lab";
import { IdempotencyLab } from "./idempotency-lab";
import { IntegrityLab } from "./integrity-lab";
import { LoadResults } from "./load-results";
import { StockLab } from "./stock-lab";
import { SystemPulse } from "./system-pulse";

function Integrity() {
  return (
    <div className="grid gap-12">
      <IntegrityLab />
      <StockLab />
    </div>
  );
}

const TABS = [
  {
    id: "idempotency",
    label: "Idempotency",
    icon: Repeat,
    Panel: IdempotencyLab,
  },
  {
    id: "concurrency",
    label: "Konkurensi",
    icon: UsersRound,
    Panel: ConcurrencyLab,
  },
  { id: "integrity", label: "Integritas", icon: Scale, Panel: Integrity },
  { id: "system", label: "Sistem", icon: Activity, Panel: SystemPulse },
  { id: "load", label: "Hasil uji", icon: Gauge, Panel: LoadResults },
];

export function ProofPage() {
  const [index, setIndex] = useState(0);
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);
  const { id, Panel } = TABS[index];

  function handleKeyDown(event: React.KeyboardEvent) {
    const last = TABS.length - 1;
    const next = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    setIndex(next);
    buttons.current[next]?.focus();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:pb-12">
      <h1 className="text-3xl font-bold tracking-tight">Pusat bukti</h1>
      <p className="mt-1.5 max-w-prose text-ink-700">
        Uji di empat tab pertama berjalan langsung di backend dan bisa menambah
        data demo. Tab terakhir berisi hasil uji beban dan gangguan.
      </p>

      <div
        role="tablist"
        aria-label="Jenis bukti"
        onKeyDown={handleKeyDown}
        className="mt-6 grid grid-cols-2 gap-1.5 sm:grid-cols-5 [&>:last-child]:max-sm:col-span-2"
      >
        {TABS.map((tab, position) => (
          <button
            key={tab.id}
            ref={(node) => {
              buttons.current[position] = node;
            }}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={position === index}
            aria-controls="proof-panel"
            tabIndex={position === index ? 0 : -1}
            onClick={() => setIndex(position)}
            className="flex min-h-11 items-center justify-center gap-2 rounded-md border border-control px-3 text-sm font-bold transition-colors duration-150 hover:border-ink-900 aria-selected:border-ink-900 aria-selected:bg-ink-900 aria-selected:text-white"
          >
            <tab.icon aria-hidden="true" className="size-4.5" />
            {tab.label}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="proof-panel"
        aria-labelledby={`tab-${id}`}
        className="mt-8"
      >
        <Panel />
      </div>
    </div>
  );
}
