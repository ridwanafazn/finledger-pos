import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { clearSession, getUsername, hasSession } from "@/lib/auth";
import { FakeBackend } from "@/test/backend";
import { router } from "@/test/setup";
import { LoginForm } from "./login-form";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
  clearSession();
  router.replace.mockClear();
});

async function signIn(password: string) {
  render(<LoginForm />);
  await userEvent.type(screen.getByLabelText("Username"), "customer");
  await userEvent.type(screen.getByLabelText("Password"), password);
  await userEvent.click(screen.getByRole("button", { name: "Masuk" }));
}

it("signs in and opens the kiosk", async () => {
  await signIn("customer123");
  await expect.poll(() => router.replace.mock.calls).toEqual([["/"]]);
  expect(getUsername()).toBe("customer");
});

it("explains a wrong password without trying to renew a session", async () => {
  await signIn("salah");
  expect(
    await screen.findByText("Username atau password salah."),
  ).toBeVisible();
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
    /salah/,
  );
  expect(hasSession()).toBe(false);
  expect(backend.count("/auth/refresh")).toBe(0);
});

it("asks for a new password after a temporary one, then opens the kiosk", async () => {
  backend.temporaryPassword = "sementara1";
  await signIn("sementara1");
  const next = await screen.findByLabelText("Password baru");
  expect(next).toHaveFocus();
  expect(hasSession()).toBe(false);
  await userEvent.type(next, "sementara1{Enter}");
  expect(screen.getByText(/harus berbeda/)).toBeVisible();
  expect(backend.count("/auth/change-password")).toBe(0);
  await userEvent.clear(next);
  await userEvent.type(next, "barubaru1{Enter}");
  await expect.poll(() => router.replace.mock.calls).toEqual([["/"]]);
  expect(getUsername()).toBe("customer");
  expect(JSON.stringify({ ...localStorage })).not.toContain("sementara1");
});

it("only fills in the form when a demo account is chosen", async () => {
  render(<LoginForm />);
  const account = screen.getByRole("button", { name: /^Customer/ });
  await userEvent.click(account);
  expect(screen.getByLabelText("Username")).toHaveValue("customer");
  expect(screen.getByLabelText("Password")).toHaveValue("customer123");
  expect(account).toHaveAttribute("aria-pressed", "true");
  expect(backend.count("/auth/login")).toBe(0);
  expect(screen.getByRole("button", { name: "Masuk" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => router.replace.mock.calls).toEqual([["/"]]);
});
