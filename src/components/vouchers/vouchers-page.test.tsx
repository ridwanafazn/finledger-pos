import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { validateVoucher, voucherState } from "@/lib/vouchers";
import { FakeBackend } from "@/test/backend";
import type { VoucherResponse } from "@/types/api";
import { VouchersPage } from "./vouchers-page";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
});

const click = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name }));

async function fillVoucher() {
  backend.asAdmin();
  render(<VouchersPage />);
  await click("Tambah voucher");
  await userEvent.type(screen.getByLabelText("Nama"), "Kopi susu");
  await userEvent.type(screen.getByLabelText("Kode"), "kopi-1");
  await userEvent.type(screen.getByLabelText("Harga dalam poin"), "500");
  await userEvent.type(screen.getByLabelText("Kuota"), "10");
}

it("is closed to everyone but admins", () => {
  render(<VouchersPage />);
  expect(screen.getByText("Halaman ini khusus admin")).toBeVisible();
  expect(backend.count("/vouchers")).toBe(0);
});

it("makes a draft, activates it, and stops it again", async () => {
  await fillVoucher();
  await click("Simpan sebagai draf");
  expect(await screen.findByText(/Pelanggan belum melihat voucher ini/)).toBeVisible();
  expect(backend.vouchers[0]).toMatchObject({ code: "KOPI-1", pointsCost: 500, status: "DRAFT" });
  await click("Aktifkan voucher");
  await click("Hentikan penukaran");
  expect(await screen.findByRole("button", { name: "Aktifkan voucher" })).toBeVisible();
  expect(backend.vouchers[0].status).toBe("INACTIVE");
});

it("finds the voucher when the answer to making it is lost", async () => {
  await fillVoucher();
  backend.failNext("/vouchers", "lose-answer");
  await click("Simpan sebagai draf");
  expect(await screen.findByRole("button", { name: "Aktifkan voucher" })).toBeVisible();
  expect(backend.vouchers).toHaveLength(1);
});

it("checks the status when the answer to changing it is lost", async () => {
  await fillVoucher();
  await click("Simpan sebagai draf");
  await screen.findByRole("button", { name: "Aktifkan voucher" });
  backend.failNext("/status", "lose-answer");
  await click("Aktifkan voucher");
  expect(await screen.findByRole("button", { name: "Hentikan penukaran" })).toBeVisible();
});

it("points at the code when it is taken", async () => {
  backend.vouchers = [{ id: "old", code: "KOPI-1", status: "INACTIVE" } as VoucherResponse];
  await fillVoucher();
  await click("Simpan sebagai draf");
  expect(await screen.findByText("Kode ini sudah dipakai voucher lain.")).toBeVisible();
  expect(screen.getByLabelText("Kode")).toHaveFocus();
});

it("derives what a voucher is really doing", () => {
  const now = new Date("2026-12-27T00:00:00Z");
  const voucher = {
    status: "ACTIVE",
    remainingQuota: 5,
    startsAt: "2026-12-01T00:00:00",
    endsAt: "2026-12-31T00:00:00",
  } as VoucherResponse;
  expect(voucherState(voucher, now)).toBe("live");
  expect(voucherState({ ...voucher, remainingQuota: 0 }, now)).toBe("empty");
  expect(voucherState({ ...voucher, endsAt: "2026-12-26T00:00:00" }, now)).toBe("ended");
  expect(voucherState({ ...voucher, startsAt: "2026-12-28T00:00:00" }, now)).toBe("scheduled");
  expect(voucherState({ ...voucher, status: "DRAFT" }, now)).toBe("draft");
});

it("refuses fractions, zero, and a period that ends before it starts", () => {
  const errors = validateVoucher(
    { code: "A B", name: " ", description: "", points: "1,5", quota: "0", discount: "10000", minSpend: "10000", from: "2026-12-28T10:00", to: "2026-12-28T09:00" },
    new Date("2026-12-27T00:00:00"),
  );
  expect(Object.keys(errors).sort()).toEqual(["code", "minSpend", "name", "points", "quota", "to"]);
});
