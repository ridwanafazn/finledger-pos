import { DEMO_OWNER_ID } from "@/lib/config";
import type { AuthLoginResponse } from "@/types/api";

const ACCESS_TOKEN_KEY = "finledger.access_token";
const REFRESH_TOKEN_KEY = "finledger.refresh_token";
const USERNAME_KEY = "finledger.username";
const ROLES_KEY = "finledger.roles";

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
  const roles = window.localStorage.getItem(ROLES_KEY) ?? "";
  return roles.split(",").includes("ADMIN");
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
}

export function clearSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  window.localStorage.removeItem(USERNAME_KEY);
  window.localStorage.removeItem(ROLES_KEY);
}
