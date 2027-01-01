import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { FakeBackend } from "@/test/backend";
import { LocationsPage } from "./locations-page";
import { ProductsPage } from "./products-page";

let backend: FakeBackend;
const user = userEvent.setup();
const dialog = () => within(screen.getByRole("dialog"));

beforeEach(() => {
  backend = new FakeBackend().install().asStaff(["PROCUREMENT"]);
});

describe("products", () => {
  it("is closed for store staff and loads nothing for them", async () => {
    backend.asStaff(["STORE_STAFF"], "toko-001");
    render(<ProductsPage />);
    expect(await screen.findByText(/tidak punya akses/)).toBeVisible();
    expect(backend.count("/products")).toBe(0);
  });

  it("changes a price with the version it was read with", async () => {
    render(<ProductsPage />);
    await user.click(await screen.findByRole("button", { name: /^Beras/ }));
    const price = dialog().getByLabelText("Harga (Rp)");
    await user.clear(price);
    await user.type(price, "75000");
    await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));
    expect(await screen.findByText("Beras Pandan Wangi sudah disimpan.")).toBeVisible();
    expect(await screen.findByText("Rp75.000")).toBeVisible();
    expect(backend.products[0].version).toBe(1);
  });

  it("keeps the form when someone else changed the product first", async () => {
    render(<ProductsPage />);
    await user.click(await screen.findByRole("button", { name: /^Beras/ }));
    backend.products[0].version = 5;
    await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));
    expect(await dialog().findByText(/baru saja diubah orang lain/)).toBeVisible();
  });

  it("checks a bundle before sending it", async () => {
    render(<ProductsPage />);
    await user.click(await screen.findByRole("button", { name: "Tambah paket" }));
    await user.click(dialog().getByRole("button", { name: "Tambahkan" }));
    expect(dialog().getByLabelText("SKU")).toHaveFocus();
    await user.type(dialog().getByLabelText("SKU"), "paket-uji");
    await user.type(dialog().getByLabelText("Nama"), "Paket Uji");
    await user.type(dialog().getByLabelText("Ukuran"), "1 paket");
    await user.type(dialog().getByLabelText("Harga (Rp)"), "80000");
    await user.type(dialog().getByLabelText("SKU barang 1"), "beras-pandan-5kg");
    await user.click(dialog().getByRole("button", { name: "Tambahkan" }));
    expect(dialog().getByText(/Isi SKU dan jumlah/)).toBeVisible();
    await user.type(dialog().getByLabelText("SKU barang 2"), "indomie-goreng-5");
    await user.click(dialog().getByRole("button", { name: "Tambahkan" }));
    expect(await screen.findByText("Paket Uji sudah disimpan.")).toBeVisible();
    expect(backend.products[0].components).toEqual([
      { sku: "beras-pandan-5kg", quantity: 1 },
      { sku: "indomie-goreng-5", quantity: 1 },
    ]);
  });
});

describe("locations", () => {
  it("adds a store and reports a code that is taken", async () => {
    render(<LocationsPage />);
    await user.click(await screen.findByRole("button", { name: "Tambah lokasi" }));
    await user.type(dialog().getByLabelText("Kode"), "toko-001");
    await user.type(dialog().getByLabelText("Nama"), "Toko Baru");
    await user.type(dialog().getByLabelText("Kota"), "Subang");
    await user.click(dialog().getByRole("button", { name: "Tambahkan" }));
    expect(await dialog().findByText(/sudah dipakai lokasi lain/)).toBeVisible();
    await user.type(dialog().getByLabelText("Kode"), "9");
    await user.click(dialog().getByRole("button", { name: "Tambahkan" }));
    expect(await screen.findByText("Toko Baru sudah disimpan.")).toBeVisible();
  });

  it("closes a store", async () => {
    render(<LocationsPage />);
    await user.click(await screen.findByRole("button", { name: /^Toko Kenanga/ }));
    await user.selectOptions(dialog().getByLabelText("Status"), "INACTIVE");
    await user.click(dialog().getByRole("button", { name: "Simpan perubahan" }));
    await waitFor(() => expect(backend.locations[1].status).toBe("INACTIVE"));
    expect(await screen.findByRole("button", { name: /^Toko Kenanga.*Ditutup/ })).toBeVisible();
  });
});
