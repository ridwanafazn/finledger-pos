"use client";

import { useSyncExternalStore } from "react";
import {
  canShop,
  getRoles,
  getUsername,
  hasRole,
  hasSession,
  isAdminSession,
  isReadOnlySession,
} from "@/lib/auth";

const subscribe = () => () => {};

/**
 * Reads session state from localStorage without hydration mismatches.
 * Returns `null` until the client snapshot is known, so callers never
 * redirect based on the server's "no session" placeholder.
 */
export function useHasSession(): boolean | null {
  return useSyncExternalStore(subscribe, hasSession, () => null);
}

/** `null` until the client snapshot is known. */
export function useIsAdmin(): boolean | null {
  return useSyncExternalStore(subscribe, isAdminSession, () => null);
}

/** `null` until the client snapshot is known. */
export function useHasRole(...roles: string[]): boolean | null {
  return useSyncExternalStore(
    subscribe,
    () => hasRole(...roles),
    () => null,
  );
}

/** Empty until the client snapshot is known. */
export function useRoles(): string[] {
  return useSyncExternalStore(subscribe, getRoles, () => "").split(",");
}

export function useIsReadOnly(): boolean {
  return useSyncExternalStore(subscribe, isReadOnlySession, () => false);
}

export function useCanShop(): boolean {
  return useSyncExternalStore(subscribe, canShop, () => true);
}

export function useUsername(): string | null {
  return useSyncExternalStore(subscribe, getUsername, () => null);
}
