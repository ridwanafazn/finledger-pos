"use client";

import { ChevronRight, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Notice } from "@/components/ui/notice";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { usePage } from "@/hooks/use-page";
import { digits, EMPTY_LINE, type Line } from "@/lib/supply";
import type { ApiProblem, ProductResponse } from "@/types/api";

/** One row of a list that opens its detail. */
export function RowButton({
  title,
  detail,
  value,
  note,
  onClick,
}: {
  title: string;
  detail: string;
  value: string;
  note?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={onClick}
      className="flex min-h-18 w-full items-center gap-3 px-3 py-2.5 text-left transition-colors duration-150 hover:bg-label"
    >
      <span className="min-w-0 flex-1">
        <span className="block break-words font-semibold">{title}</span>
        <span className="block break-words text-xs">{detail}</span>
      </span>
      <span className="max-w-[45%] text-right">
        <span className="block text-sm font-semibold tabular-nums">{value}</span>
        {note ? <span className="block text-xs tabular-nums">{note}</span> : null}
      </span>
      <ChevronRight aria-hidden="true" className="size-5 shrink-0" />
    </button>
  );
}

/** Which part of a list to show. */
export function Filter({
  id,
  label = "Tampilkan",
  value,
  options,
  onChange,
}: {
  id: string;
  label?: string;
  value: string;
  options: Record<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <div className="grid w-full gap-1.5 sm:w-60">
      <Label htmlFor={id}>{label}</Label>
      <Select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {Object.entries(options).map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </Select>
    </div>
  );
}

/** A record with what can be done to it at the bottom. */
export function DetailDialog({
  title,
  busy = false,
  error,
  loadError,
  loading = false,
  footer,
  onClose,
  children,
}: {
  title: string;
  busy?: boolean;
  /** Why the last change failed. */
  error?: string;
  loadError?: ApiProblem | null;
  loading?: boolean;
  footer?: React.ReactNode;
  onClose: () => void;
  children?: React.ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(open) => (open || busy ? undefined : onClose())}>
      <DialogContent>
        <div className="grid gap-4 overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
          <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
            {title}
          </DialogTitle>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          {loadError ? (
            <Notice tone="danger">
              Data ini tidak dapat dimuat. {loadError.detail ?? loadError.title}
            </Notice>
          ) : loading ? (
            <div role="status">
              <span className="sr-only">Memuat</span>
              <Skeleton className="h-40" />
            </div>
          ) : (
            children
          )}
        </div>
        {footer ? (
          <div className="grid gap-2 border-t border-border px-5 py-4 sm:auto-cols-fr sm:grid-flow-col sm:px-6">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

export function Facts({ rows }: { rows: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="border-t border-border">
      {rows
        .filter(([, value]) => value !== null && value !== undefined && value !== "")
        .map(([label, value]) => (
          <div
            key={label}
            className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 border-b border-border py-2"
          >
            <dt className="text-ink-700">{label}</dt>
            <dd className="min-w-0 break-words text-right font-semibold tabular-nums">
              {value}
            </dd>
          </div>
        ))}
    </dl>
  );
}

/** Lines of goods: what on the left, how many on the right. */
export function Goods({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ key: string; name: string; detail?: string; value: string }>;
}) {
  return (
    <section>
      <h3 className="text-lg font-bold">{title}</h3>
      <ul className="mt-2 border-t border-border">
        {rows.map((row) => (
          <li
            key={row.key}
            className="flex items-center justify-between gap-4 border-b border-border py-2"
          >
            <span className="min-w-0">
              <span className="block break-words font-semibold">{row.name}</span>
              {row.detail ? (
                <span className="block break-words text-xs">{row.detail}</span>
              ) : null}
            </span>
            <span className="shrink-0 text-right font-bold tabular-nums">
              {row.value}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Suggestions for SKU fields; the backend checks what is typed. */
export function SkuOptions({ id }: { id: string }) {
  const { data } = usePage<ProductResponse>("/products?status=ACTIVE&size=100");
  return (
    <datalist id={id}>
      {data?.content
        .filter((product) => product.kind === "SIMPLE")
        .map((product) => (
          <option key={product.sku} value={product.sku}>
            {product.name}
          </option>
        ))}
    </datalist>
  );
}

export function Lines({
  lines,
  costs = false,
  error,
  onChange,
}: {
  lines: Line[];
  /** Asks for the price per unit as well. */
  costs?: boolean;
  error?: string;
  onChange: (lines: Line[]) => void;
}) {
  const set = (index: number, change: Partial<Line>) =>
    onChange(lines.map((line, i) => (i === index ? { ...line, ...change } : line)));
  return (
    <fieldset aria-describedby={error ? "lines-error" : undefined}>
      <legend className="text-sm font-bold">Barang</legend>
      <SkuOptions id="sku-options" />
      <ul className="mt-1.5 grid gap-3">
        {lines.map((line, index) => (
          <li
            key={index}
            className="grid grid-cols-[minmax(0,1fr)_5rem_2.75rem] gap-2"
          >
            <Input
              aria-label={`SKU barang ${index + 1}`}
              aria-invalid={error ? true : undefined}
              placeholder="SKU"
              list="sku-options"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              value={line.sku}
              onChange={(event) =>
                set(index, { sku: event.target.value.toLowerCase() })
              }
            />
            <Input
              aria-label={`Jumlah barang ${index + 1}`}
              placeholder="Jumlah"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={line.quantity}
              onChange={(event) =>
                set(index, { quantity: digits(event.target.value) })
              }
            />
            <button
              type="button"
              aria-label={`Hapus barang ${index + 1}`}
              disabled={lines.length === 1}
              onClick={() => onChange(lines.filter((_, i) => i !== index))}
              className="grid size-11 place-items-center self-center rounded-md transition-colors duration-150 enabled:hover:bg-surface-muted disabled:opacity-40"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
            {costs ? (
              <Input
                aria-label={`Harga beli barang ${index + 1}`}
                placeholder="Harga beli per satuan (Rp)"
                inputMode="numeric"
                autoComplete="off"
                maxLength={9}
                value={line.cost}
                onChange={(event) =>
                  set(index, { cost: digits(event.target.value) })
                }
                className="col-span-2"
              />
            ) : null}
          </li>
        ))}
      </ul>
      {error ? (
        <p id="lines-error" role="alert" className="mt-2 text-sm font-semibold text-danger">
          {error}
        </p>
      ) : null}
      <Button
        type="button"
        variant="outline"
        className="mt-3"
        onClick={() => onChange([...lines, EMPTY_LINE])}
      >
        <Plus aria-hidden="true" />
        Tambah barang
      </Button>
    </fieldset>
  );
}

/** Heading of a list that belongs to one place, with its buttons. */
export function PlaceHeading({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div>
        <h2 id="place-heading" className="text-xl font-bold">
          {title}
        </h2>
        {detail ? (
          <p role="status" className="text-sm tabular-nums text-ink-700">
            {detail}
          </p>
        ) : null}
      </div>
      <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
        {children}
      </div>
    </div>
  );
}
