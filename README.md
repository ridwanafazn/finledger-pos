# Kiosq

The front end of the zLedger project: a retail kiosk demo built on the **FinLedger Engine** — a high-concurrency double-entry
ledger backend. Browse a supermarket shelf, order for pickup or delivery, pay
with IDR and A-Poin, then open the balanced journal behind every purchase.

## Demo Accounts

Seeded by the backend (`app.security.users`):

| Username | Password | Role | Use it for |
|---|---|---|---|
| `admin` | `admin123` | ADMIN | Everything but shopping: every admin page and the proof tests; read-only on the public server |
| `merchant` | `merchant123` | FRANCHISE_OWNER, CUSTOMER | A franchise owner who can also shop |
| `customer` | `customer123` | CUSTOMER | Checkout and redeem |

> The backend opens wallets for `customer` and `merchant` when it starts. The wallet that `admin`
> uses on the proof page comes from `deploy/seed-demo.sh` in the engine repository.

Each user spends from the wallet owned by their own username; the backend rejects any other
owner. `ADMIN` sessions use `NEXT_PUBLIC_OWNER_ID` (default `demo-customer`). Payments go to
the store the shopper picked; `NEXT_PUBLIC_MERCHANT_ID` (default `merch-001`) is the store a new visitor starts in.

## What It Demonstrates

1. **Shopping flow** — pick a store, search its shelf, product page with availability per store, cart, checkout.
2. **Multi-tender payment** — split a cart between IDR balance and A-Poin.
3. **Orders** — `/pesanan` follows an order and asks for refunds per item; `/toko/pesanan` is where staff prepare it.
4. **Idempotent payment** — one `X-Idempotency-Key` per business action, sent in both the
   header and the `idempotencyKey` body field.
5. **Two-sided journal** — the receipt and `/ledger` show where value left and where it landed,
   balanced per currency.
6. **Proof Center** — a separate `/proof` page with recorded load and outage results, and four runnable proofs: idempotency
   (5 requests, 1 transaction), concurrency (20 redemptions against quota 5), ledger
   and stock integrity (reconciliation), and live system metrics.
7. **RFC 7807 errors** — every failure is rendered from the backend problem payload.

## Tech Stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS v4, Archivo, Radix Dialog
- Axios with request/response interceptors
- Sonner, Lucide

## Getting Started

1. Start the [FinLedger Engine backend](https://github.com/ridwanafazn/zLedger) on `http://localhost:8080`.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create `.env.local` (copy from `.env.example`):

   ```env
   NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1
   NEXT_PUBLIC_OWNER_ID=demo-customer
   NEXT_PUBLIC_MERCHANT_ID=merch-001
   ```

4. Run the dev server:

   ```bash
   npm run dev
   ```

5. Open the printed URL and sign in with `customer` / `customer123`.

## Project Structure

```
finledger-pos/
├── docs/
│   ├── 01_FE_SPEC.md        # UI/UX rules, design tokens, API contract
│   └── 02_AGENT_TASKS.md    # Phased implementation roadmap
├── src/
│   ├── app/                 # App Router entry, layout, global styles
│   │   ├── (app)/           # shop, history, account and proof pages, one shell
│   │   ├── (auth)/          # sign-in and registration
│   │   └── api/backend/     # same-origin proxy to the FinLedger Engine
│   ├── components/
│   │   ├── account/         # profile panel
│   │   ├── audit/           # transaction history
│   │   ├── auth/            # login form
│   │   ├── central/         # head office: products and locations
│   │   ├── journal/         # two-sided journal view
│   │   ├── kiosk/           # shelf, cart, checkout, receipt, vouchers
│   │   ├── layout/          # shell, navigation, brand
│   │   ├── orders/          # a buyer's orders, the store's queue
│   │   ├── proof/           # proof page labs
│   │   ├── providers/       # wallet context
│   │   ├── supply/          # suppliers, purchasing, transfers, counts, recalls
│   │   ├── assets/          # gas cylinders and water gallons
│   │   ├── franchise/       # a franchise owner's store
│   │   ├── stock/           # stock per place, by item or batch
│   │   └── ui/              # primitives
│   ├── hooks/               # wallet, profile, transactions, session
│   ├── lib/                 # api client, idempotency, catalog, format
│   └── types/               # API types
├── .env.example
├── .env.local               # local only, never committed
└── README.md
```

## Pages

| Route | Audience | Purpose |
|---|---|---|
| `/` | Shopper | Shelf, cart, checkout, vouchers |
| `/produk/[sku]` | Shopper | Price, bundle contents, stores that have it |
| `/pilih-toko` | Shopper | Choose the store to shop in |
| `/toko/stok` | Store and DC staff, franchise owner, head office | Stock per place, movements, opening stock |
| `/pusat/produk`, `/pusat/lokasi` | Head office, admin | Manage products, bundles, stores and centers |
| `/pusat/restock`, `/pusat/po`, `/pusat/supplier` | Head office | Restock suggestions, purchase orders, suppliers |
| `/pusat/penarikan` | Head office | Trace a batch and recall it |
| `/dc/penerimaan`, `/dc/pengiriman` | Center staff | Receive purchases by batch, send goods to stores |
| `/toko/penerimaan`, `/toko/tabung` | Store staff | Receive transfers, swap gas cylinders and water gallons |
| `/toko/opname`, `/dc/opname` | Staff, head office | Count stock, approve differences |
| `/dc/stok` | Center staff, head office | Stock per center, by item or batch |
| `/waralaba` | Franchise owner, admin | Sales, royalty and payouts per store |
| `/akun` | Everyone | Profile, links to every page the role can open, sign-out |
| `/settlement` | Admin | Work out, create and pay store batches |
| `/login` | Shopper | JWT sign-in |
| `/daftar` | Shopper | Create an account; its wallet is ready at once |
| `/ledger` | Everyone | Transaction history with two-sided journals |
| `/proof` | Technical reviewer | Runnable evidence for idempotency, concurrency, integrity, metrics; recorded load and outage results |

`/proof` is linked from the account page.

## API Surface

Only these endpoints are used. Anything else is out of scope.

| Method | Path | Idempotency Key |
|---|---|---|
| `POST` | `/auth/register` | no |
| `POST` | `/auth/login` | no |
| `POST` | `/auth/refresh` | no |
| `POST` | `/auth/logout` | no |
| `GET` | `/settlements`, `/settlements/{id}`, `/settlements/preview` | no |
| `POST` | `/settlements`, `/settlements/{id}/pay`, `/settlements/{id}/cancel` | yes |
| `POST` | `/auth/change-password` | no |
| `GET` | `/auth/me` | no |
| `GET` | `/ledger/accounts` | no |
| `POST` | `/ledger/accounts` | header |
| `GET` | `/ledger/accounts/{accountId}/balance` | no |
| `GET` | `/ledger/accounts/{accountId}/mutations` | no |
| `POST` | `/ledger/checkout` | header + body |
| `GET` | `/ledger/transactions` | no |
| `GET` | `/ledger/transactions/{id}` | no |
| `GET` | `/vouchers` | no |
| `POST` | `/vouchers/{voucherId}/redeem` | header |
| `POST` | `/vouchers` | header |
| `PATCH` | `/vouchers/{voucherId}/status` | header |
| `POST` | `/reconciliation/runs` | header |
| `GET` | `/reconciliation/runs` | no |
| `GET` | `/admin/metrics` | no |
| `POST` | `/admin/proofs/voucher-race` | no |
| `GET` | `/products`, `/products/{sku}`, `/products/{sku}/availability` | no |
| `POST`, `PATCH` | `/products`, `/products/{sku}` | no, the SKU and version guard it |
| `GET` | `/locations`, `/locations/search`, `/locations/{id}` | no |
| `POST`, `PATCH` | `/locations`, `/locations/{id}` | no, the code and version guard it |
| `GET` | `/stock`, `/stock/movements` | no |
| `POST` | `/stock/opening`, `/stock/reconciliation` | no, safe to repeat |
| `GET`, `POST`, `PUT` | `/suppliers`, `/purchase-orders` and their actions | header to create an order or record a receipt |
| `GET`, `POST` | `/stock-transfers`, `/stock-counts`, `/assets` and their actions | header to create a transfer or swap a cylinder |
| `GET`, `POST` | `/stock/lots`, `/stock/quarantine`, `/lots`, `/recalls` | no, their status guards them |
| `GET`, `PUT`, `POST`, `DELETE` | `/replenishment/rules`, `/replenishment/suggestions` | no, their status guards them |
| `GET`, `POST` | `/franchise/stores/{id}`, `/franchise/agreements` | no |
| `PUT` | `/users/{id}/roles` | no |
| `GET` | `/admin/outbox` | no |
| `GET` | `/admin/outbox/summary` | no |
| `GET` | `/admin/idempotency?key=` | no |

Every other `POST`/`PATCH` outside `/auth/*` needs an `X-Idempotency-Key` UUID, generated once per business action,
never per HTTP attempt. A payment that got no answer is resent with its original key.

### CORS and the proxy

The backend only accepts its configured CORS origins, so the browser never calls it
directly. Requests go to the same-origin route handler at `/api/backend/*`, which forwards
them server-to-server to `NEXT_PUBLIC_API_URL`. This also means the app works on any dev
port. Set `NEXT_PUBLIC_API_DIRECT=true` to bypass the proxy.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Lint the codebase |
| `npm run typecheck` | Type-check without emitting |
| `npm test` | Run the automated tests |

## Product Photos

Photos load by URL through `next/image`, which resizes and caches them. The allowed hosts are in
`next.config.ts`. If a photo fails to load, the card shows an icon instead.

| Product | Source | Licence |
|---|---|---|
| Beras Pandan Wangi | [Uncooked ST25 rice on bamboo surface](https://commons.wikimedia.org/wiki/File:Uncooked_ST25_rice_on_bamboo_surface.jpg), VinhNguyen.1257 | CC BY-SA 4.0 |
| Telur Ayam Negeri | [Brown-eggs](https://commons.wikimedia.org/wiki/File:Brown-eggs.jpg) | Public domain |
| Packaged food and drinks | [Open Food Facts](https://world.openfoodfacts.org) contributors | CC BY-SA |
| Lifebuoy, Pepsodent | [Open Beauty Facts](https://world.openbeautyfacts.org) contributors | CC BY-SA |

Brand names and packaging belong to their owners. They appear only as sample goods in this demo,
and the prices are examples.

## Documentation

- [`docs/01_FE_SPEC.md`](docs/01_FE_SPEC.md) — design language, responsive rules, API contract.
- [`docs/02_AGENT_TASKS.md`](docs/02_AGENT_TASKS.md) — implementation phases.
