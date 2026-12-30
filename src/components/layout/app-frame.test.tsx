import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { FakeBackend } from "@/test/backend";
import { router } from "@/test/setup";
import { AppFrame } from "./app-frame";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
  router.replace.mockClear();
});

const open = () => render(<AppFrame>isi halaman</AppFrame>);

it.each([
  ["STORE_STAFF", "/toko/pesanan"],
  ["DC_STAFF", "/dc/penerimaan"],
  ["PROCUREMENT", "/pusat/restock"],
  ["FRANCHISE_OWNER", "/waralaba"],
])("starts %s on their own page", async (role, home) => {
  backend.asStaff([role]);
  open();
  await expect.poll(() => router.replace.mock.calls).toEqual([[home]]);
  expect(screen.queryByText("isi halaman")).toBeNull();
});

it("tells the read-only admin what it cannot do", () => {
  backend.asAdmin({ readOnly: true });
  open();
  expect(screen.getByText(/tidak bisa mengubah apa pun/)).toBeVisible();
  expect(screen.getByText("isi halaman")).toBeVisible();
  expect(router.replace).not.toHaveBeenCalled();
});
