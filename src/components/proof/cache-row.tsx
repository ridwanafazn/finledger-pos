import { cn } from "@/lib/utils";

export function CacheRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 border-b border-border py-2 text-sm">
      <dt className="text-ink-700">{label}</dt>
      <dd className={cn("break-all font-semibold", mono && "font-mono text-xs")}>
        {value}
      </dd>
    </div>
  );
}
