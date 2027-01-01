import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { StockLab } from "@/components/proof/stock-lab";
import { FakeBackend } from "@/test/backend";
import { StockPage } from "./stock-page";

let backend: FakeBackend;
const user = userEvent.setup();
const dialog = () => within(screen.getByRole("dialog"));

beforeEach(() => {
  backend = new FakeBackend().install();
});

it("shows staff their own place, scarcest first, with its history", async () => {
  backend.asStaff(["STORE_STAFF"], "toko-001");
  render(<StockPage />);
  expect(await screen.findByRole("heading", { name: "Toko Melati" })).toBeVisible();
  const rows = await screen.findAllByRole("listitem");
  expect(rows[0]).toHaveTextContent(/Chitato.*0Habis/);
  expect(screen.queryByRole("button", { name: /Isi stok awal/ })).toBeNull();

  await user.click(within(rows[2]).getByRole("button"));
  expect(await dialog().findByText("Stok awal")).toBeVisible();
  expect(dialog().getByText("+120")).toBeVisible();
  await user.click(dialog().getByRole("button", { name: "Tutup" }));

  await user.click(screen.getByRole("checkbox"));
  expect(await screen.findByText("2 barang")).toBeVisible();
});

it("lets staff with more places switch between them", async () => {
  backend.asStaff(["STORE_STAFF"], "toko-001", "toko-002");
  render(<StockPage />);
  await user.selectOptions(await screen.findByLabelText("Lokasi"), "loc-toko-002");
  expect(await screen.findByRole("heading", { name: "Toko Kenanga" })).toBeVisible();
  expect(await screen.findByText("1 barang")).toBeVisible();
});

it("explains an account without a place", async () => {
  backend.asStaff(["DC_STAFF"]);
  render(<StockPage />);
  expect(await screen.findByText(/belum ditempatkan/)).toBeVisible();
});

it("lets the head office look up a place and record opening stock", async () => {
  backend.asStaff(["PROCUREMENT"]);
  render(<StockPage />);
  await user.click(await screen.findByRole("button", { name: /^DC Cikarang/ }));
  expect(await screen.findByText("Lokasi ini belum punya stok.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /Isi stok awal/ }));
  await user.type(dialog().getByLabelText("SKU"), "beras");
  await user.type(dialog().getByLabelText("Jumlah"), "40");
  await user.click(dialog().getByRole("button", { name: "Catat stok awal" }));
  expect(await dialog().findByText(/yang ada di katalog/)).toBeVisible();
  await user.type(dialog().getByLabelText("SKU"), "-pandan-5kg");
  await user.click(dialog().getByRole("button", { name: "Catat stok awal" }));
  expect(await screen.findByText(/sudah dicatat/)).toBeVisible();
  expect(backend.stock["loc-dc-01"]).toEqual({ "beras-pandan-5kg": 40 });
});

it("runs the stock check, and says who may", async () => {
  backend.asAdmin();
  render(<StockLab />);
  await user.click(screen.getByRole("button", { name: "Periksa stok" }));
  expect(await screen.findByText(/Semua stok cocok/)).toBeVisible();
  backend.failNext("/stock/reconciliation", { status: 403 });
  await user.click(screen.getByRole("button", { name: "Periksa stok" }));
  expect(await screen.findByText(/khusus admin/)).toBeVisible();
});
