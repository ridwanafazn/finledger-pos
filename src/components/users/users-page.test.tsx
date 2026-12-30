import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { FakeBackend } from "@/test/backend";
import { UsersPage } from "./users-page";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
});

function openAsAdmin() {
  backend.asAdmin();
  render(<UsersPage />);
}
const click = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole("button", { name }));

async function fillNewUser(username: string) {
  openAsAdmin();
  await click("Tambah pengguna");
  await userEvent.type(screen.getByLabelText("Username"), username);
  await userEvent.type(screen.getByLabelText("Password"), "rahasia123");
  await click("Buat akun");
}

it("is closed to everyone but admins", () => {
  render(<UsersPage />);
  expect(screen.getByText("Halaman ini khusus admin")).toBeVisible();
  expect(backend.count("/users")).toBe(0);
});

it("disables an account after a confirmation, and enables it again", async () => {
  openAsAdmin();
  await click(/^sari/);
  await click("Nonaktifkan akun");
  expect(backend.users[1].enabled).toBe(true);
  await click("Ya, nonaktifkan");
  expect(await screen.findByRole("button", { name: "Aktifkan akun" })).toBeVisible();
  await click("Aktifkan akun");
  expect(await screen.findByRole("button", { name: "Nonaktifkan akun" })).toBeVisible();
});

it("checks the account when the answer is lost", async () => {
  openAsAdmin();
  await click(/^sari/);
  await click("Nonaktifkan akun");
  backend.failNext("/status", "lose-answer");
  await click("Ya, nonaktifkan");
  expect(await screen.findByRole("button", { name: "Aktifkan akun" })).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("does not offer to disable your own account", async () => {
  openAsAdmin();
  await click(/^admin/);
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText(/Ini akun Anda sendiri/)).toBeVisible();
  expect(dialog.queryByRole("button", { name: "Nonaktifkan akun" })).toBeNull();
});

it("creates an account and shows it in the list", async () => {
  await fillNewUser("budi");
  expect(await screen.findByText(/Akun budi sudah dibuat/)).toBeVisible();
  expect(await screen.findByRole("button", { name: /^budi/ })).toBeVisible();
  expect(backend.users[0].roles).toEqual(["CUSTOMER"]);
});

it("points at the username when it is taken", async () => {
  await fillNewUser("sari");
  expect(await screen.findByText(/sudah dipakai atau sudah punya dompet/)).toBeVisible();
  expect(screen.getByLabelText("Username")).toHaveFocus();
});

it("shows a temporary password once after a confirmed reset", async () => {
  openAsAdmin();
  await click(/^sari/);
  await click("Reset password");
  expect(backend.count("/password-reset")).toBe(0);
  await click("Ya, reset");
  expect(await screen.findByText("sementara1")).toBeVisible();
  await click("Tutup");
  await click(/^sari/);
  expect(screen.queryByText("sementara1")).toBeNull();
});

it("asks for another reset when the temporary password never arrives", async () => {
  openAsAdmin();
  await click(/^sari/);
  backend.failNext("/password-reset", "lose-answer");
  await click("Reset password");
  await click("Ya, reset");
  expect(await screen.findByText(/Reset sekali lagi/)).toBeVisible();
  await click("Reset password");
  await click("Ya, reset");
  expect(await screen.findByText("sementara2")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("gives a role together with its location", async () => {
  openAsAdmin();
  await click(/^sari/);
  await click("Ubah peran");
  await userEvent.click(screen.getByRole("checkbox", { name: /^Petugas toko/ }));
  await click("Simpan peran");
  expect(screen.getByText("Pilih lokasi untuk Petugas toko.")).toBeVisible();
  expect(backend.count("/roles")).toBe(0);

  const places = within(await screen.findByRole("group", { name: "Lokasi Petugas toko" }));
  expect(places.queryByText("DC Cikarang")).toBeNull();
  await userEvent.click(await places.findByRole("checkbox", { name: /Toko Kenanga/ }));
  await click("Simpan peran");
  expect(await screen.findByRole("button", { name: "Ubah peran" })).toBeVisible();
  expect(backend.users[1].roles).toEqual(["CUSTOMER", "STORE_STAFF"]);
  expect(within(screen.getByRole("dialog")).getByText("Toko Kenanga")).toBeVisible();
});

it("only offers franchise stores to a franchise owner", async () => {
  openAsAdmin();
  await click("Tambah pengguna");
  await userEvent.click(screen.getByRole("checkbox", { name: /^Pemilik waralaba/ }));
  const places = within(screen.getByRole("group", { name: "Lokasi Pemilik waralaba" }));
  expect(await places.findByText("Toko Melati")).toBeVisible();
  expect(places.queryByText("Toko Kenanga")).toBeNull();
});
