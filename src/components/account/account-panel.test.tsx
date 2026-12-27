import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { api } from "@/lib/api";
import { getAccessToken } from "@/lib/auth";
import { FakeBackend } from "@/test/backend";
import { AccountPanel } from "./account-panel";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
  render(<AccountPanel />);
});

async function change(current: string, next: string) {
  await userEvent.click(screen.getByRole("button", { name: "Ganti password" }));
  await userEvent.type(screen.getByLabelText("Password sekarang"), current);
  await userEvent.type(screen.getByLabelText("Password baru"), next);
  await userEvent.click(screen.getByRole("button", { name: "Simpan password" }));
}

it("changes the password and keeps this device signed in", async () => {
  await change("customer123", "barubaru1");
  expect(await screen.findByText(/Password sudah diganti/)).toBeVisible();
  expect(screen.queryByRole("dialog")).toBeNull();
  await api.get("/auth/me");
  expect(getAccessToken()).toBe("access-2");
  expect(backend.count("/auth/refresh")).toBe(0);
});

it("points at the current password when it is wrong", async () => {
  await change("salah1234", "barubaru1");
  expect(await screen.findByText("Password yang sekarang salah.")).toBeVisible();
  expect(screen.getByLabelText("Password sekarang")).toHaveFocus();
  expect(getAccessToken()).toBe("access-1");
});

it("finds out with the new password when the answer is lost", async () => {
  backend.failNext("/auth/change-password", "lose-answer");
  await change("customer123", "barubaru1");
  expect(await screen.findByText(/Password sudah diganti/)).toBeVisible();
  expect(getAccessToken()).toBe("access-2");
});

it("says so when the change never reached the backend", async () => {
  backend.failNext("/auth/change-password", "unreachable");
  await change("customer123", "barubaru1");
  expect(await screen.findByText(/hasilnya belum pasti/)).toBeVisible();
  expect(getAccessToken()).toBe("access-1");
});
