import { AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from "axios";
import { api } from "@/lib/api";
import { setSession } from "@/lib/auth";
import type {
  CheckoutRequest,
  Entry,
  CouponResponse,
  LocationResponse,
  OrderRequest,
  OrderResponse,
  ProductResponse,
  ReferenceType,
  RefundResponse,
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
  orders: Array<OrderResponse & { key: string }> = [];
  /** How many times the next payments are answered with "still being processed". */
  slowPayments = 0;
  coupons: CouponResponse[] = [];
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
  locations: LocationResponse[] = [
    ["toko-001", "STORE", "Toko Melati", "FRANCHISE"],
    ["toko-002", "STORE", "Toko Kenanga", "OWNED"],
    ["dc-01", "DC", "DC Cikarang", "OWNED"],
  ].map(([code, type, name, ownership]) => ({
    id: `loc-${code}`,
    code,
    type,
    name,
    city: "Bekasi",
    ownership,
    merchantId: code === "toko-001" ? "merch-001" : type === "STORE" ? `store-${code}` : null,
    status: "ACTIVE",
    version: 0,
  }) as LocationResponse);
  products: ProductResponse[] = [
    ["beras-pandan-5kg", "Beras Pandan Wangi", "Sembako", "5 kg", 72_000],
    ["indomie-goreng-5", "Indomie Goreng", "Makanan", "5 bungkus", 15_000],
    ["chitato-65g", "Chitato Beef Mala", "Snack", "65 g", 12_500],
  ].map(([sku, name, category, unit, price]) => ({
    sku,
    name,
    category,
    unit,
    price,
    imageUrl: null,
    imageFit: "COVER",
    kind: "SIMPLE",
    status: "ACTIVE",
    version: 0,
    components: [],
  }) as unknown as ProductResponse);
  /** Stock per location id, then per SKU. A missing SKU is not sold there. */
  stock: Record<string, Record<string, number>> = {
    "loc-toko-001": { "beras-pandan-5kg": 120, "indomie-goreng-5": 4, "chitato-65g": 0 },
    "loc-toko-002": { "beras-pandan-5kg": 50 },
  };
  requests: Array<{ method: string; url: string; key?: string; auth?: string; body?: unknown }> = [];
  /** Fixed answers for pages whose rules live in the backend, by "GET /path". */
  answers: Record<string, unknown> = {};
  faults: Array<{ url: string; fault: Fault }> = [];
  accessToken = "access-1";
  refreshToken = "refresh-1";
  rewardsPaused = false;
  profile: Partial<UserResponse> = { username: "customer", roles: ["CUSTOMER"] };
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

  /** Signs in as staff with these roles, working at these places. */
  asStaff(roles: string[], ...codes: string[]) {
    setSession({
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenType: "Bearer",
      expiresInSeconds: 3_600,
      username: "petugas",
      roles,
    });
    this.profile = {
      username: "petugas",
      roles,
      locations: { [roles[0]]: this.locations.filter((place) => codes.includes(place.code)) },
    };
    return this;
  }

  /** Signs in as an admin instead of a customer. */
  asAdmin({ readOnly = false } = {}) {
    setSession({
      accessToken: this.accessToken,
      refreshToken: this.refreshToken,
      tokenType: "Bearer",
      expiresInSeconds: 3_600,
      username: "admin",
      roles: ["ADMIN"],
      readOnly,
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

  /** What the last request to this path sent. */
  sent(url: string) {
    return this.requests.findLast((request) => request.url === url && request.body);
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
      body: config.data ? JSON.parse(config.data) : undefined,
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
    const call = `${(config.method ?? "get").toUpperCase()} ${url.split("?")[0]}`;
    if (call in this.answers) return this.ok(config, this.answers[call]);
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
      return this.ok(config, this.profile);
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
    if (url === "/vouchers/mine") return this.ok(config, this.coupons);
    if (url.startsWith("/orders") || url.startsWith("/store-orders")) return this.handleOrders(config, url, body);
    if (url.startsWith("/refunds")) return this.decide(config, url, body);
    if (url.startsWith("/vouchers")) return this.manageVouchers(config, url, body);
    if (url === "/locations" && config.method === "get") return this.ok(config, this.locations);
    if (url.startsWith("/locations")) return this.manageLocations(config, url, body);
    if (url.startsWith("/products")) return this.sell(config, url, body);
    if (url.startsWith("/stock")) return this.stockRoom(config, url, body);
    if (url === "/admin/metrics") {
      return this.problem(config, { status: 403, errorCode: "FORBIDDEN" });
    }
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

  private query(config: InternalAxiosRequestConfig, url: string): Record<string, string> {
    return { ...Object.fromEntries(new URLSearchParams(url.split("?")[1])), ...config.params };
  }

  private manageLocations(
    config: InternalAxiosRequestConfig,
    url: string,
    body: Partial<LocationResponse>,
  ) {
    const id = url.split("?")[0].split("/")[2];
    if (id === "search") {
      const { q = "", type, status = "ACTIVE" } = this.query(config, url);
      return this.page(
        config,
        this.locations
          .filter((place) => !type || place.type === type)
          .filter((place) => status === "ALL" || place.status === status)
          .filter(
            (place) =>
              place.merchantId === q ||
              `${place.name} ${place.city} ${place.code}`.toLowerCase().includes(q.toLowerCase()),
          ),
      );
    }
    if (id) {
      const place = this.locations.find((item) => item.id === id);
      if (!place) return this.problem(config, { status: 404 });
      if (config.method === "patch") {
        if (body.version !== place.version) return this.problem(config, { status: 409, detail: "Muat ulang" });
        Object.assign(place, body, { version: place.version + 1 });
      }
      return this.ok(config, place);
    }
    if (this.locations.some((place) => place.code === body.code)) {
      return this.problem(config, { status: 409, detail: `Kode ${body.code} sudah dipakai lokasi lain` });
    }
    const place = { ...body, id: `loc-${body.code}`, status: "ACTIVE", version: 0 } as LocationResponse;
    this.locations.unshift(place);
    return this.ok(config, place);
  }

  private availability(locationId: string, product: ProductResponse) {
    const stock = this.stock[locationId]?.[product.sku];
    return stock === undefined ? null : stock <= 0 ? "OUT" : stock <= 10 ? "LOW" : "AVAILABLE";
  }

  private sell(config: InternalAxiosRequestConfig, url: string, body: Partial<ProductResponse>) {
    const [, , sku, action] = url.split("?")[0].split("/");
    const { q = "", category, status = "ACTIVE", locationId = "", page = 0, size = 24 } = this.query(config, url);
    if (sku) {
      const product = this.products.find((item) => item.sku === sku);
      if (!product) return this.problem(config, { status: 404, errorCode: "NOT_FOUND" });
      if (action === "availability") {
        return this.page(
          config,
          this.locations
            .filter((place) => place.name.toLowerCase().includes(q.toLowerCase()))
            .map((location) => ({ location, availability: this.availability(location.id, product) }))
            .filter((item) => item.availability),
        );
      }
      if (config.method === "patch") {
        if (body.version !== product.version) {
          return this.problem(config, { status: 409, detail: "Produk ini baru saja diubah orang lain" });
        }
        Object.assign(product, body, { version: product.version + 1 });
      }
      return this.ok(config, { ...product, availability: this.availability(locationId, product) });
    }
    if (config.method === "post") {
      if (this.products.some((item) => item.sku === body.sku)) {
        return this.problem(config, { status: 409, detail: `SKU ${body.sku} sudah dipakai produk lain` });
      }
      const product = { ...this.products[0], ...body, version: 0 } as ProductResponse;
      this.products.unshift(product);
      return this.ok(config, product);
    }
    const found = this.products
      .filter((item) => status === "ALL" || item.status === status)
      .filter((item) => !category || item.category === category)
      .filter((item) => `${item.name} ${item.sku}`.toLowerCase().includes(q.toLowerCase()))
      .map((item) => ({ ...item, availability: this.availability(locationId, item) }))
      .filter((item) => !locationId || item.availability);
    const start = Number(page) * Number(size);
    return this.ok(config, {
      content: found.slice(start, start + Number(size)),
      page: { number: Number(page), totalElements: found.length, totalPages: Math.ceil(found.length / Number(size)) },
    });
  }

  private stockRoom(
    config: InternalAxiosRequestConfig,
    url: string,
    body: { locationId?: string; items?: Array<{ sku: string; quantity: number }> },
  ) {
    const { locationId = "", low } = this.query(config, url);
    if (url === "/stock/opening") {
      const [{ sku, quantity }] = body.items!;
      if (!this.products.some((item) => item.sku === sku)) {
        return this.problem(config, { status: 400, detail: `Stok hanya untuk barang satuan yang ada di katalog: ${sku}` });
      }
      (this.stock[body.locationId!] ??= {})[sku] = quantity;
      return this.ok(config, []);
    }
    if (url === "/stock/reconciliation") {
      const balances = Object.values(this.stock).flatMap((items) => Object.keys(items)).length;
      return this.ok(config, {
        status: "BALANCED",
        balancesChecked: balances,
        movementsChecked: balances,
        discrepancyCount: 0,
        discrepancies: [],
        reservedDiscrepancies: [],
        unknownReferences: [],
        durationMs: 5,
        completedAt: "2026-12-30T07:00:00.123456Z",
      });
    }
    if (url.startsWith("/stock/movements")) {
      const { sku } = this.query(config, url);
      const quantity = this.stock[locationId][sku];
      return this.page(config, [
        { id: 1, sku, type: "INITIAL", quantity, balanceAfter: quantity, sourceType: "OPENING", sourceId: "x", actor: "pusat", createdAt: "2026-12-30T07:00:00Z" },
      ]);
    }
    return this.page(
      config,
      Object.entries(this.stock[locationId] ?? {})
        .filter(([, amount]) => low !== "true" || amount <= 10)
        .sort(([, a], [, b]) => a - b)
        .map(([sku, amount]) => {
          const product = this.products.find((item) => item.sku === sku)!;
          return { sku, name: product.name, unit: product.unit, onHand: amount, reserved: 0, available: amount };
        }),
    );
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
      if (action === "roles") {
        user.roles = body.roles!;
        user.locations = Object.fromEntries(
          Object.entries((body.locations ?? {}) as unknown as Record<string, string[]>).map(
            ([role, ids]) => [role, this.locations.filter((place) => ids.includes(place.id))],
          ),
        );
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

  private handleOrders(
    config: InternalAxiosRequestConfig,
    url: string,
    body: OrderRequest & { idr: number; points: number; status: OrderResponse["status"]; reason: string },
  ) {
    const [, , id, action] = url.split("?")[0].split("/");
    const key = config.headers.get("X-Idempotency-Key")?.toString() ?? "";
    if (!id) {
      if (config.method === "get") {
        const wanted = this.query(config, url).status?.split(",");
        return this.page(config, this.orders.filter((order) => !wanted || wanted.includes(order.status)));
      }
      const existing = this.orders.find((order) => order.key === key);
      if (existing) return this.ok(config, existing);
      const lines = body.items.map((item) => ({ ...item, product: this.products.find((p) => p.sku === item.sku)! }));
      const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
      const coupon = this.coupons.find((item) => item.id === body.voucherRedemptionId);
      const total = subtotal - (coupon?.discountAmount ?? 0);
      if (total !== body.expectedTotal) {
        return this.problem(config, { status: 409, errorCode: "PRICE_CHANGED", detail: "Harga berubah" });
      }
      const place = this.locations.find((item) => item.id === body.locationId)!;
      const order = {
        id: `order-${this.orders.length + 1}`,
        key,
        orderNumber: `KSQ-261230-00000${this.orders.length + 1}`,
        ownerId: "customer",
        status: "PENDING_PAYMENT",
        nextStatus: null,
        store: { id: place.id, name: place.name, city: place.city },
        fulfillment: body.fulfillment,
        deliveryAddress: body.deliveryAddress ?? null,
        subtotal,
        discount: subtotal - total,
        total,
        paidIdr: 0,
        paidPoints: 0,
        pointsEarned: 0,
        paymentTransactionId: null,
        expiresAt: "2099-12-30T07:15:00Z",
        createdAt: "2026-12-30T07:00:00Z",
        items: lines.map(({ product, quantity }) => ({
          id: product.sku, sku: product.sku, name: product.name, unitPrice: product.price, quantity, discount: 0, refundedQuantity: 0,
        })),
        refunds: [],
        history: [],
      } as OrderResponse & { key: string };
      this.orders.unshift(order);
      return this.ok(config, order);
    }
    const order = this.orders.find((item) => item.id === id);
    if (!order) return this.problem(config, { status: 404 });
    if (action === "pay" && this.slowPayments > 0) {
      this.slowPayments--;
      return this.ok(config, { ...order, processing: true });
    }
    if (action === "pay" && !order.paymentTransactionId) {
      if (order.status !== "PENDING_PAYMENT") {
        return this.problem(config, { status: 409, errorCode: "ORDER_EXPIRED", detail: "Batas waktu bayar pesanan ini sudah lewat" });
      }
      const paid = this.checkout(config, {
        idempotencyKey: `ORDER-PAY-${id}`,
        merchantId: this.locations.find((item) => item.id === order.store.id)!.merchantId!,
        totalAmount: order.total,
        tenders: [
          { currency: "IDR" as const, amount: body.idr },
          { currency: "A_POIN" as const, amount: body.points },
        ].filter((tender) => tender.amount > 0),
      } as CheckoutRequest);
      Object.assign(order, {
        status: "PAID",
        nextStatus: "PREPARING",
        paidIdr: body.idr,
        paidPoints: body.points,
        pointsEarned: paid.data.pointsEarned,
        paymentTransactionId: paid.data.transactionId,
      });
    }
    if (action === "cancel") {
      if (!["PENDING_PAYMENT", "CANCELLED"].includes(order.status)) {
        return this.problem(config, { status: 409, detail: "Pesanan ini sudah dibayar. Ajukan pengembalian" });
      }
      order.status = "CANCELLED";
    }
    if (action === "status") {
      const next = { PREPARING: "READY", READY: "COMPLETED" } as Record<string, OrderResponse["status"]>;
      if (body.status !== order.nextStatus) return this.problem(config, { status: 409, detail: "Status pesanan sudah berubah" });
      Object.assign(order, { status: body.status, nextStatus: next[body.status] ?? null });
    }
    if (action === "refunds") {
      const refund = {
        id: `refund-${id}`,
        orderId: id,
        orderNumber: order.orderNumber,
        ownerId: order.ownerId,
        status: "REQUESTED",
        reason: body.reason,
        idr: 72_000,
        points: 0,
        subsidy: 0,
        pointsRevoked: 0,
        note: null,
        handedOver: order.status === "COMPLETED",
        createdAt: "2026-12-30T08:00:00Z",
        items: body.items.map((item) => ({ ...item, name: order.items.find((line) => line.sku === item.sku)!.name, restock: false })),
      } as unknown as RefundResponse;
      if (!order.refunds.length) order.refunds.push(refund);
      return this.ok(config, refund);
    }
    return this.ok(config, order);
  }

  private decide(config: InternalAxiosRequestConfig, url: string, body: { note?: string; restock?: string[] }) {
    const [, , id, decision] = url.split("?")[0].split("/");
    const refunds = this.orders.flatMap((order) => order.refunds);
    if (!id) {
      const { status } = this.query(config, url);
      return this.page(config, refunds.filter((refund) => refund.status === status));
    }
    const refund = refunds.find((item) => item.id === id)!;
    Object.assign(refund, {
      status: decision === "approve" ? "COMPLETED" : "REJECTED",
      decidedBy: "admin",
      note: body.note ?? null,
      pointsRevoked: decision === "approve" ? 72 : 0,
      items: refund.items.map((item) => ({ ...item, restock: body.restock?.includes(item.sku) ?? false })),
    });
    return this.ok(config, refund);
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
          { id: `${id}-${currency}-c`, ownerId: request.merchantId ?? "merch-001", accountType: "REVENUE" as const, currency, entryType: "CREDIT" as const, amount },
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
