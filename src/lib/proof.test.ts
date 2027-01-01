import { beforeEach, expect, it } from "vitest";
import { getAccessToken, getUsername } from "@/lib/auth";
import { FakeBackend } from "@/test/backend";
import { runIdempotencyBurst } from "./proof";

let backend: FakeBackend;

beforeEach(() => {
  backend = new FakeBackend().install();
});

it("lets the demo customer pay when the admin is read-only", async () => {
  backend.asAdmin({ readOnly: true });
  const session = getAccessToken();
  const result = await runIdempotencyBurst(1_000);
  expect(backend.count("/auth/login")).toBe(1);
  expect(backend.payments()).toHaveLength(1);
  expect(result.before - result.after).toBe(1_000);
  expect([getUsername(), getAccessToken()]).toEqual(["admin", session]);
});

it("uses the signed-in wallet otherwise", async () => {
  await runIdempotencyBurst(1_000);
  expect(backend.count("/auth/login")).toBe(0);
});
