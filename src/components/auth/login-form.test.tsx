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
