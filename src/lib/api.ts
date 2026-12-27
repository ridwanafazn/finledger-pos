import axios, { type AxiosError, type AxiosRequestConfig } from "axios";
import { toast } from "sonner";
import {
  clearSession,
  getAccessToken,
  getRefreshToken,
  setSession,
} from "@/lib/auth";
import { defaultTitle, humanizeProblem } from "@/lib/error-copy";
import { newIdempotencyKey } from "@/lib/idempotency";
import type { ApiProblem, AuthLoginResponse } from "@/types/api";

declare module "axios" {
  export interface AxiosRequestConfig {
    /** Suppress the automatic RFC 7807 toast (caller handles the error). */
    skipErrorToast?: boolean;
    /** Sign-in endpoints: send no token and leave the session alone on 401. */
    skipAuthRedirect?: boolean;
    /** Set once a request has been repeated with a renewed token. */
    renewed?: boolean;
  }
}

/** Upstream FinLedger Engine, used by the Next.js rewrite proxy. */
export const API_UPSTREAM_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080/api/v1";

/**
 * Browser-facing base URL. Defaults to the same-origin proxy so the app is
 * not blocked by backend CORS rules. Set NEXT_PUBLIC_API_DIRECT=true to call
 * the upstream directly (requires the backend to allow this origin).
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_DIRECT === "true"
    ? API_UPSTREAM_URL
    : "/api/backend";

/** Fired when the API answers 401 and the session has been cleared. */
export const UNAUTHORIZED_EVENT = "finledger:unauthorized";

export class ApiProblemError extends Error {
  readonly problem: ApiProblem;

  constructor(problem: ApiProblem) {
    super(problem.title);
    this.name = "ApiProblemError";
    this.problem = problem;
  }
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  // Allow the first request to wake a sleeping free-tier backend.
  timeout: 90_000,
  headers: { Accept: "application/json" },
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && !config.skipAuthRedirect) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }

  const method = (config.method ?? "get").toUpperCase();
  const needsKey = method === "POST" || method === "PATCH";
  if (needsKey && !config.headers.has("X-Idempotency-Key")) {
    config.headers.set("X-Idempotency-Key", newIdempotencyKey());
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    let problem = toApiProblem(error);
    const config = (error.config ?? {}) as AxiosRequestConfig;
    let expired = problem.status === 401 && !config.skipAuthRedirect;

    if (expired && !config.renewed) {
      const sent = String(config.headers?.Authorization ?? "");
      const renewal = await renewSession(sent.replace("Bearer ", ""));
      // Same headers, so a repeated payment keeps its idempotency key.
      if (renewal === "renewed") {
        return api.request({ ...config, renewed: true });
      }
      if (renewal !== "expired") {
        problem = renewal;
        expired = false;
      }
    }

    if (expired) {
      clearSession();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
      }
    }

    if (!config.skipErrorToast) {
      const copy = humanizeProblem(problem);
      toast.error(copy.title, { description: copy.description });
    }

    return Promise.reject(new ApiProblemError(problem));
  },
);

/** One renewal at a time, across tabs where the browser supports it. */
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request("finledger.refresh", task) as Promise<T>;
  }
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

/** Signed out, or signed in as someone else, while the renewal was running. */
const SESSION_CHANGED: ApiProblem = {
  status: 401,
  title: "Sesi sudah berakhir",
};

/**
 * Trades the refresh token for a new session. Each token works once, so callers
 * queue up and reuse a session that was renewed while they waited. Returns the
 * problem when the backend could not answer: the session may still be valid.
 */
function renewSession(
  failedToken: string,
): Promise<"renewed" | "expired" | ApiProblem> {
  return exclusive(async () => {
    const current = getAccessToken();
    if (current && current !== failedToken) return "renewed";
    const refreshToken = getRefreshToken();
    if (!current || !refreshToken) return "expired";

    try {
      const { data } = await api.post<AuthLoginResponse>(
        "/auth/refresh",
        { refreshToken },
        { skipErrorToast: true, skipAuthRedirect: true, timeout: 20_000 },
      );
      if (getRefreshToken() !== refreshToken) {
        revoke(data.refreshToken);
        return SESSION_CHANGED;
      }
      setSession(data);
      return "renewed";
    } catch (caught) {
      if (getRefreshToken() !== refreshToken) return SESSION_CHANGED;
      const problem = toApiProblem(caught);
      return [400, 401].includes(problem.status) ? "expired" : problem;
    }
  });
}

/** Signs out here at once; revoking the refresh token is best effort. */
export function endSession(): void {
  const refreshToken = getRefreshToken();
  clearSession();
  if (refreshToken) revoke(refreshToken);
}

function revoke(refreshToken: string): void {
  api
    .post(
      "/auth/logout",
      { refreshToken },
      { skipErrorToast: true, skipAuthRedirect: true },
    )
    .catch(() => undefined);
}

function readString(source: Record<string, unknown>, key: string) {
  const value = source[key];
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * Normalizes any thrown value into an RFC 7807 shaped problem.
 * The backend advertises `application/problem+json`, but some handlers
 * still answer with `application/json`, so both are accepted.
 */
export function toApiProblem(error: unknown): ApiProblem {
  if (error instanceof ApiProblemError) {
    return error.problem;
  }

  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0;
    const data = error.response?.data;

    if (data && typeof data === "object" && !Array.isArray(data)) {
      const body = data as Record<string, unknown>;
      const title = readString(body, "title");
      const detail = readString(body, "detail");
      const errorCode =
        readString(body, "errorCode") ?? readString(body, "code");

      if (title || detail || errorCode) {
        return {
          status,
          title: title ?? defaultTitle(status),
          detail,
          errorCode,
          instance: readString(body, "instance"),
          type: readString(body, "type"),
        };
      }
    }

    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return {
        status: 0,
        title: "Waktu permintaan habis",
        detail: "Backend tidak merespons dalam batas waktu.",
      };
    }

    if (!error.response) {
      return {
        status: 0,
        title: "Backend tidak dapat dihubungi",
        detail: `Tidak ada respons dari ${API_UPSTREAM_URL}. Pastikan FinLedger Engine berjalan.`,
      };
    }

    return { status, title: defaultTitle(status) };
  }

  return {
    status: 0,
    title: "Terjadi kesalahan tak terduga",
    detail: error instanceof Error ? error.message : undefined,
  };
}

export async function signIn(username: string, password: string) {
  const { data } = await api.post<AuthLoginResponse>(
    "/auth/login",
    { username, password },
    { skipErrorToast: true, skipAuthRedirect: true },
  );
  setSession(data);
}

/**
 * Replaces the password and this session; every other session ends. Runs in the
 * renewal queue, so a request that fails meanwhile picks up the new session
 * instead of signing out.
 */
export function changePassword(
  username: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  return exclusive(async () => {
    try {
      const { data } = await api.post<AuthLoginResponse>(
        "/auth/change-password",
        { username, currentPassword, newPassword },
        { skipErrorToast: true, skipAuthRedirect: true },
      );
      setSession(data);
    } catch (caught) {
      const { status } = toApiProblem(caught);
      if (status >= 400 && status < 500) throw caught;
      // The answer may be lost while the work is done: the new password tells.
      try {
        await signIn(username, newPassword);
      } catch {
        throw caught;
      }
    }
  });
}

/**
 * Sends a request with an explicit idempotency key.
 * Used by the stress test so all five attempts share one key.
 */
export function withIdempotencyKey(key: string): AxiosRequestConfig {
  return { headers: { "X-Idempotency-Key": key } };
}
