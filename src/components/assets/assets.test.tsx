import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { FranchisePage } from "@/components/franchise/franchise-page";
import { StockPage } from "@/components/stock/stock-page";
import { FakeBackend } from "@/test/backend";
import { pageOf } from "@/test/pages";
import { AssetsPage } from "./assets-page";

let backend: FakeBackend;
const user = userEvent.setup();
const dialog = () => within(screen.getByRole("dialog"));

beforeEach(() => {
  backend = new FakeBackend().install().asStaff(["STORE_STAFF"], "toko-001");
});

it("swaps a cylinder once, also when the answer is lost", async () => {
  backend.answers = {
    "GET /assets/summary": [{ kind: "LPG_3KG", status: "FILLED", count: 5 }],
    "GET /assets": pageOf(),
    "POST /assets/swaps": {},
  };
  render(<AssetsPage />);
  expect(await screen.findByRole("row", { name: "LPG 3 kg 5 0" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Tukar tabung" }));
  await user.type(dialog().getByLabelText("Tabung isi yang diserahkan"), "lpg-1");
  await user.click(dialog().getByRole("button", { name: "Catat penukaran" }));
  expect(dialog().getByText(/Isi nama pelanggan/)).toBeVisible();
  await user.type(dialog().getByLabelText("Nama pelanggan"), "Bu Sri");
  await user.type(dialog().getByLabelText(/^Tabung kosong/), "lpg-2");
  backend.failNext("/assets/swaps", "lose-answer");
  await user.click(dialog().getByRole("button", { name: "Catat penukaran" }));
  expect(await dialog().findByText(/belum pasti/)).toBeVisible();
  await user.click(dialog().getByRole("button", { name: "Catat penukaran" }));
  expect(await screen.findByText("LPG-1 sekarang dipegang Bu Sri.")).toBeVisible();
  const swaps = backend.requests.filter(({ url }) => url === "/assets/swaps");
  expect(new Set(swaps.map(({ key }) => key)).size).toBe(1);
  expect(swaps[1].body).toEqual({
    locationId: "loc-toko-001", customer: "Bu Sri", outSerial: "LPG-1", inSerial: "LPG-2",
  });
});

it("confirms goods taken off the shelf with the amount on screen", async () => {
  backend.answers = {
    "GET /stock/quarantine": pageOf({
      locationId: "loc-toko-001", lotId: "lot-1", lotCode: "A1", expiresOn: null, sku: "a", name: "Beras", quantity: 6,
      reason: "RECALL", removedBy: null, removedAt: null, createdAt: "2026-12-30T01:00:00Z",
    }),
    "POST /stock/quarantine/removed": {},
  };
  render(<StockPage />);
  await user.selectOptions(await screen.findByLabelText("Tampilkan"), "quarantine");
  await user.click(await screen.findByRole("button", { name: /Sudah diambil/ }));
  expect(backend.sent("/stock/quarantine/removed")!.body).toEqual({
    locationId: "loc-toko-001", lotId: "lot-1", quantity: 6,
  });
});

it("shows an owner their store without letting them change the agreement", async () => {
  backend.asStaff(["FRANCHISE_OWNER"], "toko-001");
  backend.answers = {
    "GET /franchise/stores/loc-toko-001": {
      locationId: "loc-toko-001", name: "Toko Melati", city: "Bekasi", since: "2026-12-01", unsettled: 1_250_000,
      sales: { gross: 2_000_000, refund: 50_000, payments: 31, refunds: 1 },
      agreements: [{ id: "a", locationId: "loc-toko-001", royaltyPercent: 7.5, startsOn: "2026-01-01", endsOn: null, note: null, createdBy: "admin", createdAt: "2026-01-01T00:00:00Z" }],
    },
    "GET /franchise/stores/loc-toko-001/settlements": pageOf(),
  };
  render(<FranchisePage />);
  expect(await screen.findByText("Rp1.250.000")).toBeVisible();
  expect(screen.getByText("Royalti 7,5%")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Buat perjanjian" })).toBeNull();
});
