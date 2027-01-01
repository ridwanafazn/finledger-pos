import { api } from "@/lib/api";
import { parseBackendDate } from "@/lib/format";
import type {
  PageResponse,
  VoucherCreateRequest,
  VoucherResponse,
  VoucherStatus,
} from "@/types/api";

export type VoucherState =
  | "draft"
  | "stopped"
  | "ended"
  | "empty"
  | "scheduled"
  | "live";

/** The backend keeps a voucher ACTIVE after its period or quota has run out. */
export function voucherState(
  voucher: VoucherResponse,
  now = new Date(),
): VoucherState {
  if (voucher.status === "EXPIRED" || parseBackendDate(voucher.endsAt) < now) {
    return "ended";
  }
  if (voucher.remainingQuota <= 0) return "empty";
  if (voucher.status === "DRAFT") return "draft";
  if (voucher.status === "INACTIVE") return "stopped";
  return parseBackendDate(voucher.startsAt) > now ? "scheduled" : "live";
}

export interface VoucherForm {
  code: string;
  name: string;
  description: string;
  points: string;
  discount: string;
  minSpend: string;
  quota: string;
  from: string;
  to: string;
}
export type VoucherErrors = Partial<Record<keyof VoucherForm, string>>;

const wholeNumber = (text: string) => {
  const value = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return value >= 1 && value <= 1_000_000;
};

/** The backend's limits, plus a sane ceiling for the numbers. */
export function validateVoucher(form: VoucherForm, now = new Date()) {
  const errors: VoucherErrors = {};
  if (!/^[A-Z0-9_-]{1,64}$/.test(form.code.trim())) {
    errors.code = "Pakai huruf, angka, strip, atau garis bawah, tanpa spasi.";
  }
  if (!form.name.trim()) errors.name = "Isi nama voucher.";
  if (!wholeNumber(form.points)) {
    errors.points = "Isi angka bulat dari 1 sampai 1 juta.";
  }
  if (!wholeNumber(form.quota)) {
    errors.quota = "Isi angka bulat dari 1 sampai 1 juta.";
  }
  if (form.discount.trim() && !wholeNumber(form.discount)) {
    errors.discount = "Isi rupiah bulat sampai 1 juta, atau kosongkan.";
  }
  if (Number(form.discount) > 0 && !(Number(form.minSpend) > Number(form.discount))) {
    errors.minSpend = "Harus lebih besar dari potongannya.";
  } else if (form.minSpend.trim() && !wholeNumber(form.minSpend)) {
    errors.minSpend = "Isi rupiah bulat sampai 1 juta, atau kosongkan.";
  }
  if (!form.from) errors.from = "Isi waktu mulai.";
  const end = new Date(form.to);
  if (!form.to) errors.to = "Isi waktu berakhir.";
  else if (end <= new Date(form.from)) {
    errors.to = "Waktu berakhir harus setelah waktu mulai.";
  } else if (end <= now) errors.to = "Waktu berakhir sudah lewat.";
  return errors;
}

export async function createVoucher(
  body: VoucherCreateRequest,
): Promise<VoucherResponse> {
  const { data } = await api.post<VoucherResponse>("/vouchers", body, {
    skipErrorToast: true,
  });
  return data;
}

/** A voucher just made is always on the first page: newest come first. */
export async function findNewVoucher(
  code: string,
): Promise<VoucherResponse | undefined> {
  const { data } = await api.get<PageResponse<VoucherResponse>>("/vouchers", {
    params: { status: "DRAFT", size: 20 },
    skipErrorToast: true,
  });
  return data.content.find((voucher) => voucher.code === code);
}

export async function fetchVoucher(id: string): Promise<VoucherResponse> {
  const { data } = await api.get<VoucherResponse>(`/vouchers/${id}`, {
    skipErrorToast: true,
  });
  return data;
}

export async function setVoucherStatus(
  id: string,
  status: VoucherStatus,
): Promise<VoucherResponse> {
  const { data } = await api.patch<VoucherResponse>(
    `/vouchers/${id}/status`,
    { status },
    { skipErrorToast: true },
  );
  return data;
}
