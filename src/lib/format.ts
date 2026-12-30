import type { Currency } from "@/types/api";

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 2,
});

export function formatMoney(amount: number, currency: Currency): string {
  if (currency === "IDR") {
    // Indonesian spelling has no space after "Rp".
    return idrFormatter.format(amount).replace(/\s/, "");
  }
  return `${numberFormatter.format(amount)} poin`;
}

export function formatNumber(amount: number): string {
  return numberFormatter.format(amount);
}

/** The backend sends UTC without an offset; a bare string would parse as local. */
export function parseBackendDate(iso: string): Date {
  return new Date(/(Z|[+-]\d{2}:\d{2})$/.test(iso) ? iso : `${iso}Z`);
}

/** The other way round: UTC without an offset, to the second. */
export function toBackendDate(date: Date): string {
  return date.toISOString().slice(0, 19);
}

export function formatDateTime(iso: string): string {
  const date = parseBackendDate(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** A calendar day such as 2027-03-01, which has no time zone. */
export function formatDate(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(
    new Date(year, month - 1, date),
  );
}

export function formatTime(iso: string): string {
  const date = parseBackendDate(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(date);
}

export function shortId(id: string, length = 8): string {
  if (!id) return "—";
  return id.length <= length ? id : id.slice(0, length);
}
