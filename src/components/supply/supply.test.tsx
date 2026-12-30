import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { FakeBackend } from "@/test/backend";
import { pageOf } from "@/test/pages";
import { CountsPage } from "./counts-page";
import { PurchaseOrdersPage } from "./purchase-orders-page";
import { RecallsPage } from "./recalls-page";
import { ReceivingPage } from "./receiving-page";
import { RestockPage } from "./restock-page";
import { SuppliersPage } from "./suppliers-page";
import { ShipmentsPage, StoreReceivingPage } from "./transfers-page";

let backend: FakeBackend;
const user = userEvent.setup();
const dialog = () => within(screen.getByRole("dialog"));
const click = async (name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));
const press = async (name: string | RegExp) =>
  user.click(await dialog().findByRole("button", { name }));

const supplier = {
  id: "sup-1", code: "indofood", name: "Indofood", contact: null,
  leadTimeDays: 3, status: "ACTIVE", version: 2,
};
const order = {
  id: "po-1", poNumber: "PO-1", status: "ORDERED", supplierId: "sup-1", supplierName: "Indofood",
  dcId: "loc-dc-01", dcName: "DC Cikarang", expectedOn: "2027-01-03", note: null, total: 500_000,
  createdBy: "pusat", orderedAt: null, createdAt: "2026-12-30T01:00:00Z",
  items: [{ sku: "indomie-goreng-5", name: "Indomie Goreng", quantity: 50, unitCost: 10_000, received: 10 }],
  receipts: [],
};
const transfer = {
  id: "trf-1", transferNumber: "KRM-1", status: "REQUESTED", fromId: "loc-dc-01", fromName: "DC Cikarang",
  toId: "loc-toko-001", toName: "Toko Melati", note: null, createdBy: "pusat", dispatchedBy: null,
  dispatchedAt: null, receivedBy: null, receivedAt: null, createdAt: "2026-12-30T01:00:00Z",
  items: [{ sku: "indomie-goreng-5", name: "Indomie Goreng", quantity: 20, sent: 0 }], loads: [],
};
const count = {
  id: "opn-1", countNumber: "OPN-1", locationId: "loc-toko-001", locationName: "Toko Melati", status: "SUBMITTED",
  counted: 2, differences: 1, createdBy: "sari", submittedBy: "sari", submittedAt: "2026-12-30T02:00:00Z",
  decidedBy: null, decidedAt: null, note: null, createdAt: "2026-12-30T01:00:00Z",
  items: [
    { sku: "a", name: "Beras", unit: "5 kg", counted: 10, system: 10, countedBy: "sari", countedAt: "2026-12-30T01:00:00Z" },
    { sku: "b", name: "Telur", unit: "1 kg", counted: 7, system: 9, countedBy: "sari", countedAt: "2026-12-30T01:00:00Z" },
  ],
};

beforeEach(() => {
  backend = new FakeBackend().install().asStaff(["PROCUREMENT"]);
});

it("saves a supplier with the version it was read with", async () => {
  backend.answers = { "GET /suppliers": [supplier], "PUT /suppliers/sup-1": { ...supplier, name: "Indofood CBP" } };
  render(<SuppliersPage />);
  await click(/^Indofood/);
  await user.type(dialog().getByLabelText("Nama"), " CBP");
  await press("Simpan perubahan");
  expect(await screen.findByText("Indofood CBP sudah disimpan.")).toBeVisible();
  expect(backend.sent("/suppliers/sup-1")!.body).toMatchObject({ name: "Indofood CBP", version: 2, status: "ACTIVE" });
});

describe("purchase orders", () => {
  it("checks the lines, then saves a draft once per key", async () => {
    backend.answers = {
      "GET /purchase-orders": pageOf(),
      "GET /suppliers": [supplier],
      "GET /locations/search": pageOf(backend.locations[2]),
      "POST /purchase-orders": { ...order, status: "DRAFT" },
      "GET /purchase-orders/po-1": { ...order, status: "DRAFT" },
      "POST /purchase-orders/po-1/place": order,
    };
    render(<PurchaseOrdersPage />);
    await click("Buat pesanan");
    await press("Simpan draf");
    expect(dialog().getByText(/Isi SKU dan jumlah/)).toBeVisible();
    await user.type(dialog().getByLabelText("SKU barang 1"), "indomie-goreng-5");
    await user.type(dialog().getByLabelText("Jumlah barang 1"), "50");
    await user.type(dialog().getByLabelText("Harga beli barang 1"), "10000");
    backend.failNext("/purchase-orders", "lose-answer");
    await press("Simpan draf");
    expect(await dialog().findByText(/hasilnya belum pasti/)).toBeVisible();
    await press("Simpan draf");
    expect(await dialog().findByText("Rp10.000 per satuan")).toBeVisible();
    const tries = backend.requests.filter((r) => r.method === "POST" && r.url === "/purchase-orders");
    expect(tries).toHaveLength(2);
    expect(tries[0].key).toBeTruthy();
    expect(tries[1].key).toBe(tries[0].key);
    expect(tries[1].body).toMatchObject({
      supplierId: "sup-1", dcId: "loc-dc-01",
      items: [{ sku: "indomie-goreng-5", quantity: 50, unitCost: 10_000 }],
    });

    // Placing an order asks first.
    await press("Sudah dipesan ke supplier");
    expect(backend.count("/place")).toBe(0);
    await press("Sudah dipesan ke supplier");
    expect(backend.count("/place")).toBe(1);
  });
});

it("receives goods per batch, and only what is still expected", async () => {
  backend.asStaff(["DC_STAFF"], "dc-01");
  backend.answers = {
    "GET /purchase-orders": pageOf(order),
    "GET /purchase-orders/po-1": { ...order, total: null },
    "POST /purchase-orders/po-1/receipts": order,
  };
  render(<ReceivingPage />);
  await click(/^Indofood/);
  await press("Terima barang");
  await user.type(dialog().getByLabelText("Diterima"), "41");
  await press("Catat penerimaan");
  expect(dialog().getByText(/Isi kode batch/)).toBeVisible();
  await user.type(dialog().getByLabelText("Kode batch"), "a1");
  await press("Catat penerimaan");
  expect(dialog().getByText(/tinggal 40 yang dipesan/)).toBeVisible();
  await user.clear(dialog().getByLabelText("Diterima"));
  await user.type(dialog().getByLabelText("Diterima"), "38");
  await user.type(dialog().getByLabelText("Ditolak"), "2");
  await press("Catat penerimaan");
  expect(dialog().getByText(/Isi alasan/)).toBeVisible();
  await user.type(dialog().getByLabelText("Alasan ditolak"), "penyok");
  await press("Catat penerimaan");
  expect(await screen.findByText(/stoknya bertambah/)).toBeVisible();
  expect(backend.sent("/purchase-orders/po-1/receipts")!.body).toMatchObject({
    lines: [{ sku: "indomie-goreng-5", lotCode: "A1", expiresOn: null, accepted: 38, rejected: 2, rejectReason: "penyok" }],
  });
});

describe("deliveries", () => {
  it("lets the DC send less than was asked", async () => {
    backend.asStaff(["DC_STAFF"], "dc-01");
    backend.answers = {
      "GET /stock-transfers": pageOf(transfer),
      "GET /stock-transfers/trf-1": transfer,
      "POST /stock-transfers/trf-1/dispatch": transfer,
    };
    render(<ShipmentsPage />);
    await click(/^Ke Toko Melati/);
    const amount = await dialog().findByLabelText("Dikirim, Indomie Goreng");
    expect(amount).toHaveValue("20");
    await user.clear(amount);
    await press("Berangkatkan");
    expect(dialog().getByText(/paling tidak satu barang/)).toBeVisible();
    await user.type(amount, "15");
    await press("Berangkatkan");
    expect(await screen.findByText("KRM-1 berangkat ke Toko Melati.")).toBeVisible();
    expect(backend.sent("/stock-transfers/trf-1/dispatch")!.body).toEqual({
      items: [{ sku: "indomie-goreng-5", quantity: 15 }],
    });
  });

  it("makes the store count every line and shows what is missing", async () => {
    backend.asStaff(["STORE_STAFF"], "toko-001");
    const moving = {
      ...transfer, status: "IN_TRANSIT",
      loads: [{ lineNo: 1, sku: "indomie-goreng-5", name: "Indomie Goreng", lotCode: "A1", expiresOn: "2027-06-01", quantity: 20, received: null }],
    };
    backend.answers = {
      "GET /stock-transfers": pageOf(moving),
      "GET /stock-transfers/trf-1": moving,
      "POST /stock-transfers/trf-1/receive": moving,
    };
    render(<StoreReceivingPage />);
    await click(/^Dari DC Cikarang/);
    await press("Terima barang");
    expect(dialog().getByText(/Isi hitungan setiap baris/)).toBeVisible();
    await user.type(dialog().getByLabelText(/^Diterima, Indomie/), "18");
    expect(dialog().getByText(/Kurang 2 barang/)).toBeVisible();
    await press("Terima barang");
    expect(await screen.findByText(/stok toko bertambah/)).toBeVisible();
    expect(backend.sent("/stock-transfers/trf-1/receive")!.body).toEqual({ loads: [{ lineNo: 1, received: 18 }] });
  });
});

it("accepts a restock suggestion with a changed amount", async () => {
  backend.answers = {
    "GET /replenishment/suggestions": pageOf({
      id: "sug-1", locationId: "loc-toko-001", locationName: "Toko Melati", locationType: "STORE", sku: "indomie-goreng-5",
      name: "Indomie Goreng", quantity: 36, available: 4, incoming: 0, sourceName: "DC Cikarang", status: "OPEN",
      createdAt: "2026-12-30T01:00:00Z",
    }),
    "POST /replenishment/suggestions/sug-1/accept": {},
  };
  render(<RestockPage />);
  const amount = await screen.findByLabelText("Jumlah Indomie Goreng");
  await user.clear(amount);
  await user.type(amount, "40");
  await click("Kirim ke toko");
  expect(await screen.findByText(/DC Cikarang diminta mengirim Indomie Goreng/)).toBeVisible();
  expect(backend.sent("/replenishment/suggestions/sug-1/accept")!.body).toEqual({ quantity: 40 });
});

describe("stock counts", () => {
  it("shows differences first and needs a reason to refuse", async () => {
    backend.answers = {
      "GET /stock-counts": pageOf(count),
      "GET /stock-counts/opn-1": count,
      "POST /stock-counts/opn-1/reject": count,
    };
    render(<CountsPage role="STORE_STAFF" />);
    await click(/^Toko Melati/);
    const rows = await dialog().findAllByRole("listitem");
    expect(rows[0]).toHaveTextContent(/Telur.*Tercatat 9, dihitung 7.*−2/);
    await press("Tolak, hitung ulang");
    expect(dialog().getByText(/Tulis alasannya/)).toBeVisible();
    expect(backend.count("/reject")).toBe(0);
    await user.type(dialog().getByLabelText(/Catatan/), "hitung lagi telurnya");
    await press("Tolak, hitung ulang");
    expect(backend.sent("/stock-counts/opn-1/reject")!.body).toEqual({ note: "hitung lagi telurnya" });
  });

  it("does not tell counters what the books say", async () => {
    backend.asStaff(["DC_STAFF"], "dc-01");
    const open = { ...count, status: "COUNTING", differences: null, items: [{ ...count.items[0], system: null }] };
    backend.answers = {
      "GET /stock-counts": pageOf(),
      "POST /stock-counts": open,
      "GET /stock-counts/opn-1": open,
      "POST /stock-counts/opn-1/items": open,
    };
    render(<CountsPage role="DC_STAFF" />);
    await click("Mulai opname");
    expect(await dialog().findByText(/dihitung sari/)).toBeVisible();
    expect(dialog().queryByText(/Tercatat/)).toBeNull();
    await user.type(dialog().getByLabelText("SKU barang"), "b");
    await user.type(dialog().getByLabelText("Jumlah"), "0");
    await press("Catat hitungan");
    expect(backend.sent("/stock-counts/opn-1/items")!.body).toEqual({ sku: "b", counted: 0 });
  });
});

it("traces a batch and only recalls it with a reason", async () => {
  const trace = {
    lotId: "lot-1", lotCode: "A1", expiresOn: "2027-06-01", sku: "indomie-goreng-5", name: "Indomie Goreng",
    received: 40, sold: 3, moving: [], recall: null,
    places: [{ locationId: "loc-dc-01", name: "DC Cikarang", onHand: 17, quarantined: 0, removed: false }],
    sales: [{ orderId: "o-1", orderNumber: "ORD-9", store: "Toko Melati", quantity: 3 }],
  };
  backend.answers = {
    "GET /lots": [{ id: "lot-1", lotCode: "A1", expiresOn: "2027-06-01", sku: trace.sku, name: trace.name, blocked: false }],
    "GET /lots/lot-1/trace": trace,
    "GET /recalls": pageOf(),
    "POST /recalls": {},
  };
  render(<RecallsPage />);
  await user.type(screen.getByLabelText(/Kode batch/), "a1");
  await click(/^Indomie Goreng/);
  expect(await dialog().findByText("ORD-9")).toBeVisible();
  await press("Tarik batch ini");
  expect(dialog().getByText(/tidak bisa dibatalkan/)).toBeVisible();
  await press("Tarik dari semua lokasi");
  expect(dialog().getByText(/Tulis alasan/)).toBeVisible();
  expect(backend.sent("/recalls")).toBeUndefined();
  await user.type(dialog().getByLabelText("Alasan"), "kemasan bocor");
  await press("Tarik dari semua lokasi");
  expect(backend.sent("/recalls")!.body).toEqual({ lotId: "lot-1", reason: "kemasan bocor" });
});
