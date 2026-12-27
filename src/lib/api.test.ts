import type { AxiosAdapter } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api, endSession, UNAUTHORIZED_EVENT } from "@/lib/api";
import { getAccessToken, getRefreshToken, hasSession } from "@/lib/auth";
import { FakeBackend } from "@/test/backend";

let backend: FakeBackend;
const onUnauthorized = vi.fn();

beforeEach(() => {
  backend = new FakeBackend().install();
  onUnauthorized.mockClear();
  window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
});

const accounts = () => api.get("/ledger/accounts", { skipErrorToast: true });

describe("an expired access token", () => {
  it("is renewed once for requests that fail together", async () => {
    backend.expireAccessToken();
    const answers = await Promise.all([accounts(), accounts(), accounts()]);
    expect(answers.map((answer) => answer.status)).toEqual([200, 200, 200]);
    expect(backend.count("/auth/refresh")).toBe(1);
    expect(getAccessToken()).toBe(backend.accessToken);
    expect(getRefreshToken()).toBe(backend.refreshToken);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("repeats a write with the same body and idempotency key", async () => {
    backend.expireAccessToken();
    await api.post("/ledger/checkout", {
      idempotencyKey: "k",
      totalAmount: 5_000,
      tenders: [{ currency: "IDR", amount: 5_000 }],
    });
    const sent = backend.requests.filter((r) => r.url === "/ledger/checkout");
    expect(sent).toHaveLength(2);
    expect(sent[0].key).toBeTruthy();
    expect(sent[1].key).toBe(sent[0].key);
    expect(backend.payments()).toHaveLength(1);
  });

  it("never sends the expired token to the sign-in endpoints", async () => {
    backend.expireAccessToken();
    await accounts();
    const refresh = backend.requests.find((r) => r.url === "/auth/refresh");
    expect(refresh?.auth).toBeUndefined();
  });

  it("ends the session when the refresh token is refused", async () => {
    backend.expireAccessToken();
    backend.refreshToken = "used-elsewhere";
    await expect(accounts()).rejects.toMatchObject({ problem: { status: 401 } });
    expect(hasSession()).toBe(false);
    expect(onUnauthorized).toHaveBeenCalled();
  });

  it("keeps the session when the backend cannot answer the renewal", async () => {
    backend.expireAccessToken();
    backend.failNext("/auth/refresh", "unreachable");
    await expect(accounts()).rejects.toMatchObject({ problem: { status: 0 } });
    expect(hasSession()).toBe(true);
    expect((await accounts()).status).toBe(200);
  });

  it("keeps the session when renewals are rate limited", async () => {
    backend.expireAccessToken();
    backend.failNext("/auth/refresh", { status: 429 });
    await expect(accounts()).rejects.toMatchObject({ problem: { status: 429 } });
    expect(hasSession()).toBe(true);
  });

  it.each(["answered", "refused"])(
    "does not bring the session back after signing out (%s)",
    async (result) => {
      backend.expireAccessToken();
      if (result === "refused") backend.failNext("/auth/refresh", { status: 401 });
      const send = api.defaults.adapter as AxiosAdapter;
      api.defaults.adapter = (config) => {
        const answer = send(config);
        if (config.url === "/auth/refresh") endSession();
        return answer;
      };
      await expect(accounts()).rejects.toMatchObject({ problem: { status: 401 } });
      expect(hasSession()).toBe(false);
      expect(getRefreshToken()).toBeNull();
      // The token issued too late is revoked as well.
      await vi.waitFor(() =>
        expect(backend.count("/auth/logout")).toBe(result === "answered" ? 2 : 1),
      );
    },
  );

  it("does not loop when the renewed token is refused as well", async () => {
    backend.failNext("/ledger/accounts", { status: 401 });
    backend.failNext("/ledger/accounts", { status: 401 });
    await expect(accounts()).rejects.toMatchObject({ problem: { status: 401 } });
    expect(backend.count("/ledger/accounts")).toBe(2);
    expect(hasSession()).toBe(false);
  });
});

it("revokes the refresh token on sign-out", async () => {
  endSession();
  expect(hasSession()).toBe(false);
  await vi.waitFor(() => expect(backend.count("/auth/logout")).toBe(1));
});
