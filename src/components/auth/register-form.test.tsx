import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { clearSession, getUsername, hasSession } from "@/lib/auth";
import { FakeBackend } from "@/test/backend";
import { router } from "@/test/setup";
import { RegisterForm } from "./register-form";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
  clearSession();
  router.replace.mockClear();
});

async function register(username: string, password: string) {
  render(<RegisterForm />);
  await userEvent.type(screen.getByLabelText("Username"), username);
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Buat akun" }));
}

it("creates the account, signs in and opens the kiosk", async () => {
  await register("budi", "rahasia123");
  await expect.poll(() => router.replace.mock.calls).toEqual([["/"]]);
  expect(getUsername()).toBe("budi");
});

it("says which field is wrong before asking the backend", async () => {
  await register("a b", "pendek");
  const username = screen.getByLabelText("Username");
  expect(username).toHaveAccessibleDescription(/3 sampai 32/);
  expect(username).toHaveFocus();
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
    /8 sampai 72/,
  );
  expect(backend.count("/auth/register")).toBe(0);
});

it("points at the username when it is taken", async () => {
  await register("customer", "rahasia123");
  await expect
    .poll(() => screen.getByLabelText("Username"))
    .toHaveAccessibleDescription(/sudah dipakai/);
  expect(hasSession()).toBe(false);
});

it("does not claim failure when the answer is lost", async () => {
  backend.failNext("/auth/register", "lose-answer");
  await register("budi", "rahasia123");
  expect(await screen.findByText(/mungkin sudah dibuat/)).toBeVisible();
});
