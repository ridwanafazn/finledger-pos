import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { FakeBackend } from "@/test/backend";
import { SettlementPage } from "./settlement-page";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
});

function openAsAdmin() {
  backend.asAdmin();
  render(<SettlementPage />);
}

const click = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name }));

async function createBatch() {
  openAsAdmin();
  await click("Hitung pencairan");
  await click("Buat batch");
  return within(await screen.findByRole("dialog"));
}

it("is closed to everyone but admins", () => {
  render(<SettlementPage />);
  expect(screen.getByText("Halaman ini khusus admin")).toBeVisible();
  expect(backend.count("/settlements")).toBe(0);
});

it("creates a batch from the preview and pays it after a confirmation", async () => {
  const dialog = await createBatch();
  await click("Bayar ke toko");
  expect(backend.count("/pay")).toBe(0);
  expect(dialog.getByText(/Bayar Rp49\.500 ke merch-001\?/)).toBeVisible();
  await click("Ya, bayar");
  expect(await dialog.findByText("Sudah dibayar")).toBeVisible();
});

it("checks the batch when the answer to a payment is lost", async () => {
  const dialog = await createBatch();
  backend.failNext("/pay", "lose-answer");
  await click("Bayar ke toko");
  await click("Ya, bayar");
  expect(await dialog.findByText("Sudah dibayar")).toBeVisible();
  expect(dialog.queryByRole("alert")).toBeNull();
});

it("retries with the same key while the result is unknown", async () => {
  const dialog = await createBatch();
  backend.failNext("/pay", "unreachable");
  backend.failNext("/settlements/batch-1", "unreachable");
  await click("Bayar ke toko");
  await click("Ya, bayar");
  expect(await dialog.findByText(/hasilnya belum pasti/)).toBeVisible();
  await click("Ya, bayar");
  expect(await dialog.findByText("Sudah dibayar")).toBeVisible();
  const keys = backend.requests
    .filter((request) => request.url.endsWith("/pay"))
    .map((request) => request.key);
  expect(keys).toHaveLength(2);
  expect(new Set(keys).size).toBe(1);
});

it("explains how to settle a refund that came after the period", async () => {
  const dialog = await createBatch();
  backend.failNext("/pay", { status: 400, errorCode: "BALANCE_INSUFFICIENT" });
  await click("Bayar ke toko");
  await click("Ya, bayar");
  expect(await dialog.findByText(/Batalkan batch ini, lalu hitung lagi/)).toBeVisible();
});

it("offers the period of a cancelled batch again", async () => {
  const dialog = await createBatch();
  const { periodStart, periodEnd } = backend.batches[0];
  backend.batches.unshift({
    ...backend.batches[0],
    id: "batch-2",
    status: "PAID",
    periodStart: periodEnd,
    periodEnd: "2099-01-01T00:00:00",
  });
  await click("Batalkan batch");
  await click("Ya, batalkan");
  expect(await dialog.findByText("Dibatalkan")).toBeVisible();
  await click("Tutup");
  await click("Hitung pencairan");
  await click("Buat batch");
  await screen.findByRole("dialog");
  expect(backend.batches[0]).toMatchObject({ periodStart, periodEnd });
});

it("explains an overlapping period", async () => {
  openAsAdmin();
  await click("Hitung pencairan");
  await screen.findByRole("button", { name: "Buat batch" });
  backend.failNext("/settlements", { status: 409 });
  await click("Buat batch");
  expect(await screen.findByText(/bertumpuk dengan batch lain/)).toBeVisible();
});
