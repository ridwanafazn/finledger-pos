import { DEMO_OWNER_ID } from "@/lib/config";
import type { AuthLoginResponse } from "@/types/api";

const ACCESS_TOKEN_KEY = "finledger.access_token";
const REFRESH_TOKEN_KEY = "finledger.refresh_token";
const USERNAME_KEY = "finledger.username";
const ROLES_KEY = "finledger.roles";
const READ_ONLY_KEY = "finledger.read_only";

function isBrowser() {
  return typeof window !== "undefined";
}

export function getAccessToken(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getUsername(): string | null {
  if (!isBrowser()) return null;
  return window.localStorage.getItem(USERNAME_KEY);
}

export function isAdminSession(): boolean {
  if (!isBrowser()) return false;
  return hasRole("ADMIN");
}

/** Signed in as a demo account that can look at everything and change nothing. */
export function isReadOnlySession(): boolean {
  return isBrowser() && window.localStorage.getItem(READ_ONLY_KEY) === "true";
}

/** As one string, so React can compare it. */
export function getRoles(): string {
  return isBrowser() ? (window.localStorage.getItem(ROLES_KEY) ?? "") : "";
}

export function hasRole(...wanted: string[]): boolean {
  return getRoles().split(",").some((role) => wanted.includes(role));
}

/** Staff accounts have no wallet, so the shop is not their first page. */
export function canShop(): boolean {
  if (!isBrowser()) return true;
  const roles = window.localStorage.getItem(ROLES_KEY);
  return !roles || /\b(ADMIN|CUSTOMER|MERCHANT)\b/.test(roles);
}

/** Wallet owner for the signed-in user; the backend enforces the same rule. */
export function getWalletOwnerId(): string {
  const username = getUsername();
  return isAdminSession() || !username ? DEMO_OWNER_ID : username;
}

export function hasSession(): boolean {
  return Boolean(getAccessToken());
}

export function setSession(auth: AuthLoginResponse): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, auth.accessToken);
  if (auth.refreshToken) {
    window.localStorage.setItem(REFRESH_TOKEN_KEY, auth.refreshToken);
  }
  if (auth.username) {
    window.localStorage.setItem(USERNAME_KEY, auth.username);
  }
  window.localStorage.setItem(ROLES_KEY, (auth.roles ?? []).join(","));
  window.localStorage.setItem(READ_ONLY_KEY, String(auth.readOnly === true));
}

export function clearSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USERNAME_KEY);
  window.localStorage.removeItem(ROLES_KEY);
  window.localStorage.removeItem(READ_ONLY_KEY);
}
