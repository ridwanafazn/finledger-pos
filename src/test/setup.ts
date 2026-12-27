import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { clearCart } from "@/lib/cart";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

/** Shared so tests can assert on redirects. */
export const router = { replace: vi.fn(), prefetch: vi.fn(), push: vi.fn() };

afterEach(() => {
  cleanup();
  clearCart();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
  vi.useRealTimers();
});
