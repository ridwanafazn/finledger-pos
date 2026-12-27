import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { api } from "@/lib/api";
import { setSession } from "@/lib/auth";
import type {
  CheckoutRequest,
  Entry,
  ReferenceType,
  SettlementResponse,
  UserResponse,
  VoucherResponse,
} from "@/types/api";

interface Journal {
  id: string;
  idempotencyKey: string;
  referenceType: ReferenceType;
  description: string;
  createdAt: string;
  totalDebit: number;
  reversedById?: string;
  entries: Array<Pick<Entry, "id" | "ownerId" | "accountType" | "currency" | "entryType" | "amount">>;
}

/** What happens to one request, instead of the normal answer. */
export type Fault =
  /** Processed, but the answer never arrives. */
  | "lose-answer"
  /** Never reaches the backend. */
  | "unreachable"
  | { status: number; errorCode?: string; detail?: string };

/**
 * In-memory FinLedger Engine with the rules the kiosk depends on: one charge
 * per key, single-use refresh tokens, and rewards that arrive later.
 */
export class FakeBackend {
  balances = { IDR: 500_000, A_POIN: 5_000 };
  journals: Journal[] = [];
  batches: SettlementResponse[] = [];
  vouchers: VoucherResponse[] = [];
  usernames = ["customer"];
  passwords = ["customer123", "rahasia123"];
  /** Correct, but only good for making a new password. */
  temporaryPassword = "";
  users: UserResponse[] = ["admin", "sari"].map((username) => ({
    id: `user-${username}`,
    username,
    email: "",
    fullName: "",
    enabled: true,
    roles: [username === "admin" ? "ADMIN" : "CUSTOMER"],
    createdAt: "2026-12-27T05:43:00",
    updatedAt: "2026-12-27T05:43:00",
  }));
  requests: Array<{ method: string; url: string; key?: string; auth?: string }> = [];
  faults: Array<{ url: string; fault: Fault }> = [];
  accessToken = "access-1";
  refreshToken = "refresh-1";
  rewardsPaused = false;
  private tokens = 1;

  install() {
    api.defaults.adapter = (config) => this.handle(config);
    setSession({
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenType: "Bearer",
      expiresInSeconds: 3_600,
      username: "customer",
      roles: ["CUSTOMER"],
    });
    return this;
  }

  /** Signs in as an admin instead of a customer. */
  asAdmin() {
    setSession({
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenType: "Bearer",
      expiresInSeconds: 3_600,
      username: "admin",
      roles: ["ADMIN"],
    });
    return this;
  }

  /** The next request whose URL contains `url` fails this way. */
  failNext(url: string, fault: Fault) {
    this.faults.push({ url, fault });
  }

  /** The current access token stops working, as after an hour. */
  expireAccessToken() {
    this.accessToken = "expired-on-server";
  }

  count(url: string) {
    return this.requests.filter((request) => request.url.includes(url)).length;
  }

  payments() {
    return this.journals.filter((j) => j.referenceType === "PAYMENT");
  }

  releaseRewards() {
    this.rewardsPaused = false;
    this.payments().forEach((payment) => this.reward(payment));
  }

  private async handle(config: InternalAxiosRequestConfig) {
    const url = config.url ?? "";
    const auth = config.headers.get("Authorization")?.toString();
    this.requests.push({
      method: (config.method ?? "get").toUpperCase(),
      url,
      key: config.headers.get("X-Idempotency-Key")?.toString(),
      auth,
    });
    // Let concurrent callers overlap, like real requests do.
    await new Promise((resolve) => setTimeout(resolve, 0));

    const index = this.faults.findIndex((entry) => url.includes(entry.url));
    const fault = index < 0 ? undefined : this.faults.splice(index, 1)[0].fault;
    if (fault === "unreachable") throw this.network(config);
    if (typeof fault === "object") return this.problem(config, fault);

    if (!url.startsWith("/auth/") && auth !== `Bearer ${this.accessToken}`) {
      return this.problem(config, { status: 401, errorCode: "UNAUTHORIZED" });
    }
    const answer = this.route(config, url);
    if (fault === "lose-answer") throw this.network(config);
    return answer;
  }

  private route(config: InternalAxiosRequestConfig, url: string) {
    const body = config.data ? JSON.parse(config.data) : {};
    if (url === "/auth/refresh") {
      if (body.refreshToken !== this.refreshToken) {
        return this.problem(config, { status: 401, errorCode: "UNAUTHORIZED" });
      }
      this.tokens += 1;
      this.accessToken = `access-${this.tokens}`;
      this.refreshToken = `refresh-${this.tokens}`;
      return this.ok(config, {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        username: "customer",
        roles: ["CUSTOMER"],
      });
    }
    if (url === "/auth/login") {
      if (this.temporaryPassword && body.password === this.temporaryPassword) {
        return this.problem(config, {
          status: 403,
          errorCode: "PASSWORD_CHANGE_REQUIRED",
        });
      }
      return this.passwords.includes(body.password)
        ? this.ok(config, {
            accessToken: this.accessToken,
            refreshToken: this.refreshToken,
            username: body.username,
            roles: ["CUSTOMER"],
          })
        : this.problem(config, { status: 401, errorCode: "UNAUTHORIZED" });
    }
    if (url === "/auth/change-password") {
      if (![...this.passwords, this.temporaryPassword].includes(body.currentPassword)) {
        return this.problem(config, { status: 401, errorCode: "UNAUTHORIZED" });
      }
      this.passwords = [body.newPassword];
      this.temporaryPassword = "";
      this.tokens += 1;
      this.accessToken = `access-${this.tokens}`;
      this.refreshToken = `refresh-${this.tokens}`;
      return this.ok(config, {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        username: body.username,
        roles: ["CUSTOMER"],
      });
    }
    if (url === "/auth/register") {
      if (this.usernames.includes(body.username)) {
        return this.problem(config, { status: 409, errorCode: "CONFLICT" });
      }
      this.usernames.push(body.username);
      return this.ok(config, { username: body.username, roles: ["CUSTOMER"] });
    }
    if (url.startsWith("/settlements")) return this.settle(config, url, body);
    if (url === "/auth/me") {
      return this.ok(config, { username: "customer", roles: ["CUSTOMER"] });
    }
    if (url === "/auth/logout") return this.ok(config, null);
    if (url === "/ledger/checkout") return this.checkout(config, body);
    if (url === "/ledger/accounts") {
      return this.page(
        config,
        (["IDR", "A_POIN"] as const).map((currency) => ({
          id: currency,
          ownerId: "customer",
          currency,
          balance: this.balances[currency],
        })),
      );
    }
    if (url.startsWith("/vouchers")) return this.manageVouchers(config, url, body);
    if (url.startsWith("/users")) return this.manageUsers(config, url, body);
    if (url.endsWith("/reverse")) return this.reverse(config, url.split("/")[3], body.reason);
    if (url.split("?")[0] === "/ledger/transactions") {
      const query = Object.fromEntries(new URLSearchParams(url.split("?")[1]));
      const { referenceType, ownerId, page = 0, size = 20 } = { ...query, ...config.params };
      return this.page(
        config,
        this.journals
          .filter((j) => !referenceType || j.referenceType === referenceType)
          .filter((j) => !ownerId || j.entries.some((e) => e.ownerId === ownerId))
          .map((j) => ({ ...j, ownerId: "customer", payerId: j.entries[0]?.ownerId, entryCount: j.entries.length, totalAmount: j.totalDebit }))
          .reverse()
          .slice(page * size, (page + 1) * size),
      );
    }
    if (url.startsWith("/ledger/transactions/")) {
      const journal = this.journals.find((j) => url.endsWith(j.id));
      return journal
        ? this.ok(config, journal)
        : this.problem(config, { status: 404, errorCode: "NOT_FOUND" });
    }
    return this.page(config, []);
  }

  private reverse(config: InternalAxiosRequestConfig, id: string, reason: string) {
    const payment = this.journals.find((j) => j.id === id);
    if (!payment) return this.problem(config, { status: 404 });
    if (payment.reversedById) {
      return this.problem(config, { status: 400, detail: "sudah pernah dibalik" });
    }
    payment.reversedById = `refund-${id}`;
    this.journals.push({
      ...payment,
      id: payment.reversedById,
      reversedById: undefined,
      referenceType: "REFUND",
      description: reason,
      entries: payment.entries.map((entry) => ({
        ...entry,
        entryType: entry.entryType === "DEBIT" ? "CREDIT" : "DEBIT",
      })),
    });
    const reward = this.journals.find((j) => j.idempotencyKey === `REWARD-${id}`);
    return this.ok(config, {
      reversalTransactionId: payment.reversedById,
      pointsRevoked: reward?.totalDebit ?? 0,
    });
  }

  private manageVouchers(
    config: InternalAxiosRequestConfig,
    url: string,
    body: Partial<VoucherResponse>,
  ) {
    const [path, search] = url.split("?");
    const [, , id, action] = path.split("/");
    if (id) {
      const voucher = this.vouchers.find((item) => item.id === id);
      if (!voucher) return this.problem(config, { status: 404 });
      if (action === "redeem") {
        voucher.remainingQuota -= 1;
        this.balances.A_POIN -= voucher.pointsCost;
        return this.ok(config, { voucherCode: voucher.code, remainingQuota: voucher.remainingQuota });
      }
      if (config.method === "patch") voucher.status = body.status!;
      return this.ok(config, voucher);
    }
    if (config.method === "get") {
      const query = { ...Object.fromEntries(new URLSearchParams(search)), ...config.params };
      return this.page(
        config,
        this.vouchers
          .filter((item) => !query.activeOnly || item.status === "ACTIVE")
          .filter((item) => !query.status || item.status === query.status),
      );
    }
    if (this.vouchers.some((item) => item.code === body.code)) {
      return this.problem(config, {
        status: 400,
        detail: `Voucher dengan kode ${body.code} sudah ada`,
      });
    }
    const voucher = {
      ...body,
      id: `voucher-${body.code}`,
      remainingQuota: body.totalQuota,
      status: "DRAFT",
    } as VoucherResponse;
    this.vouchers.unshift(voucher);
    return this.ok(config, voucher);
  }

  private manageUsers(
    config: InternalAxiosRequestConfig,
    url: string,
    body: Partial<UserResponse>,
  ) {
    const [path, search] = url.split("?");
    const [, , id, action] = path.split("/");
    if (id) {
      const user = this.users.find((item) => item.id === id);
      if (!user) return this.problem(config, { status: 404 });
      if (action === "password-reset") {
        this.temporaryPassword = `sementara${this.count("/password-reset")}`;
        return this.ok(config, {
          username: user.username,
          temporaryPassword: this.temporaryPassword,
        });
      }
      if (config.method === "patch") user.enabled = body.enabled === true;
      return this.ok(config, user);
    }
    if (config.method === "get") {
      const q = new URLSearchParams(search).get("q") ?? "";
      return this.page(config, this.users.filter((user) => user.username.includes(q)));
    }
    if (this.users.some((user) => user.username === body.username)) {
      return this.problem(config, {
        status: 409,
        errorCode: "CONFLICT",
        detail: `Username '${body.username}' sudah dipakai`,
      });
    }
    const user = { ...this.users[1], ...body, id: `user-${body.username}`, enabled: true };
    this.users.unshift(user);
    return this.ok(config, user);
  }

  private settle(
    config: InternalAxiosRequestConfig,
    url: string,
    body: Partial<SettlementResponse>,
  ) {
    const amounts = {
      currency: "IDR" as const,
      grossAmount: 60_000,
      refundAmount: 10_000,
      feePercent: 1,
      feeAmount: 500,
      netAmount: 49_500,
    };
    if (url === "/settlements/preview") {
      const { merchantId, from, to } = config.params;
      return this.ok(config, {
        ...amounts,
        merchantId,
        periodStart: from,
        periodEnd: to,
        paymentCount: 2,
        refundCount: 1,
        payable: true,
      });
    }
    if (url === "/settlements") {
      if (config.method === "get") return this.page(config, this.batches);
      const batch = {
        ...amounts,
        ...body,
        id: `batch-${this.batches.length + 1}`,
        status: "PENDING",
        itemCount: 3,
      } as SettlementResponse;
      this.batches.unshift(batch);
      return this.ok(config, batch);
    }
    const [, , id, action] = url.split("/");
    const batch = this.batches.find((item) => item.id === id);
    if (!batch) return this.problem(config, { status: 404 });
    if (action) {
      if (batch.status !== "PENDING") {
        return this.problem(config, { status: 409, detail: "Sudah selesai" });
      }
      batch.status = action === "pay" ? "PAID" : "CANCELLED";
    }
    return this.ok(config, batch);
  }

  private checkout(config: InternalAxiosRequestConfig, request: CheckoutRequest) {
    let journal = this.journals.find((j) => j.idempotencyKey === request.idempotencyKey);
    const idr = request.tenders.find((t) => t.currency === "IDR")?.amount ?? 0;
    if (!journal) {
      if (idr > this.balances.IDR) {
        return this.problem(config, {
          status: 400,
          errorCode: "BALANCE_INSUFFICIENT",
          detail: "Saldo tidak mencukupi",
        });
      }
      const id = `tx-${this.journals.length + 1}`;
      journal = {
        id,
        idempotencyKey: request.idempotencyKey,
        referenceType: "PAYMENT",
        description: "",
        createdAt: "2026-12-27T05:43:00",
        totalDebit: request.totalAmount,
        entries: request.tenders.flatMap(({ currency, amount }) => [
          { id: `${id}-${currency}-d`, ownerId: "customer", accountType: "LIABILITY" as const, currency, entryType: "DEBIT" as const, amount },
          { id: `${id}-${currency}-c`, ownerId: "merch-001", accountType: "REVENUE" as const, currency, entryType: "CREDIT" as const, amount },
        ]),
      };
      request.tenders.forEach(({ currency, amount }) => {
        this.balances[currency] -= amount;
      });
      this.journals.push(journal);
      if (!this.rewardsPaused) this.reward(journal);
    }
    return this.ok(config, {
      transactionId: journal.id,
      totalAmount: request.totalAmount,
      pointsEarned: Math.floor(idr / 1_000),
      status: "SUCCESS",
    });
  }

  private reward(payment: Journal) {
    const key = `REWARD-${payment.id}`;
    const idr = payment.entries.find((e) => e.currency === "IDR")?.amount ?? 0;
    const points = Math.floor(idr / 1_000);
    if (!points || this.journals.some((j) => j.idempotencyKey === key)) return;
    this.balances.A_POIN += points;
    this.journals.push({
      ...payment,
      id: `reward-${payment.id}`,
      idempotencyKey: key,
      referenceType: "REWARD",
      totalDebit: points,
      entries: [],
    });
  }

  private page(config: InternalAxiosRequestConfig, content: unknown[]) {
    return this.ok(config, { content, page: { number: 0, totalElements: content.length, totalPages: 1 } });
  }

  private ok(config: InternalAxiosRequestConfig, data: unknown): AxiosResponse {
    return { data: structuredClone(data), status: 200, statusText: "OK", headers: {}, config };
  }

  private problem(
    config: InternalAxiosRequestConfig,
    { status, errorCode, detail }: Exclude<Fault, string>,
  ): never {
    const response = {
      ...this.ok(config, { title: `HTTP ${status}`, status, errorCode, detail }),
      status,
    };
    throw new AxiosError(`HTTP ${status}`, undefined, config, null, response);
  }

  private network(config: InternalAxiosRequestConfig) {
    return new AxiosError("Network Error", "ERR_NETWORK", config);
  }
}
