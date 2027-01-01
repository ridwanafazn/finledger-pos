import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { addToCart } from "@/lib/cart";
import { FakeBackend } from "@/test/backend";
import { router } from "@/test/setup";
import { ProductDetail } from "./product-detail";
import { StorePicker } from "./store-picker";

let backend: FakeBackend;
const user = userEvent.setup();

beforeEach(() => {
  backend = new FakeBackend().install();
  router.push.mockClear();
});

it("shows the price, what a bundle holds and whether the store has it", async () => {
  backend.products[0].components = [
    { sku: "indomie-goreng-5", name: "Indomie Goreng", unit: "5 bungkus", quantity: 2 },
  ];
  render(<ProductDetail sku="beras-pandan-5kg" />);
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Beras Pandan Wangi");
  expect(screen.getByText("Rp72.000")).toBeVisible();
  expect(screen.getByText("2×")).toBeVisible();
  await user.click(screen.getByRole("button", { name: /Tambah ke keranjang/ }));
  expect(screen.getByRole("link", { name: /1 di keranjang/ })).toBeVisible();
});

it("switches the store, which empties the cart", async () => {
  render(<ProductDetail sku="beras-pandan-5kg" />);
  await user.click(await screen.findByRole("button", { name: /Tambah ke keranjang/ }));
  await user.click(await screen.findByRole("button", { name: "Pilih Toko Kenanga" }));
  expect(await screen.findByText(/^Di/)).toHaveTextContent("Toko Kenanga");
  expect(screen.queryByRole("link", { name: /di keranjang/ })).toBeNull();
});

it("cannot sell what the store does not carry", async () => {
  delete backend.stock["loc-toko-001"]["beras-pandan-5kg"];
  render(<ProductDetail sku="beras-pandan-5kg" />);
  expect(await screen.findByText("Tidak dijual di toko ini")).toBeVisible();
  expect(screen.getByRole("button", { name: /Tambah ke keranjang/ })).toBeDisabled();
});

it("says so when the product does not exist", async () => {
  render(<ProductDetail sku="tidak-ada" />);
  expect(await screen.findByText("Produk tidak ditemukan")).toBeVisible();
});

it("picks a store and warns that the cart is emptied", async () => {
  addToCart(backend.products[0]);
  render(<StorePicker />);
  expect(screen.getByText(/mengosongkan keranjang \(1 barang\)/)).toBeVisible();
  const row = (await screen.findByText("Toko Kenanga")).closest("li")!;
  expect(screen.queryByText("DC Cikarang")).toBeNull();
  await user.click(within(row).getByRole("button"));
  expect(router.push).toHaveBeenCalledWith("/");
  expect(JSON.parse(localStorage.getItem("finledger.store")!).merchantId).toBe("store-toko-002");
  expect(screen.queryByText(/mengosongkan/)).toBeNull();
});
