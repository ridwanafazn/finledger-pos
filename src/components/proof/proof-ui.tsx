import { Notice } from "@/components/ui/notice";
import { cn } from "@/lib/utils";

export function ProofSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-prose text-ink-700">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
      {children}
    </section>
  );
}

export function Verdict({
  ok,
  children,
}: {
  ok: boolean;
  children: React.ReactNode;
}) {
  return (
    <Notice tone={ok ? "ok" : "danger"} className="mt-5 font-semibold">
      {children}
    </Notice>
  );
}

export function StatList({ children }: { children: React.ReactNode }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 border-t-2 border-ink-900 sm:grid-cols-3 lg:grid-cols-4">
      {children}
    </dl>
  );
}

export function StatBox({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="border-b border-border py-3">
      <dt className="text-sm text-ink-700">{label}</dt>
      <dd className="text-xl font-bold leading-snug tabular-nums">{value}</dd>
      {hint ? <dd className="text-xs text-ink-500">{hint}</dd> : null}
    </div>
  );
}

export function ResultTable({
  caption,
  columns,
  children,
}: {
  caption: string;
  columns: string[];
  children: React.ReactNode;
}) {
  return (
    <table className="w-full text-left text-sm tabular-nums">
      <caption className="pb-2 text-left text-base font-bold">{caption}</caption>
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column}
              scope="col"
              className="border-b-2 border-ink-900 py-2 pr-3 font-bold"
            >
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="[&_td]:border-b [&_td]:border-border [&_td]:py-2 [&_td]:pr-3">
        {children}
      </tbody>
    </table>
  );
}

/** HTTP status with a word next to it, so colour is not the only signal. */
export function StatusText({ ok, status }: { ok: boolean; status: number }) {
  return (
    <span className={cn("font-bold", ok && "text-ok")}>
      {status} {ok ? "berhasil" : "ditolak"}
    </span>
  );
}
