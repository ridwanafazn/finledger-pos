# zLedger

A retail kiosk demo built on the **FinLedger Engine** — a high-concurrency double-entry
ledger backend. Browse a supermarket shelf, add to cart, pay
with IDR and A-Poin, then open the balanced journal behind every purchase.

## Demo Accounts

Seeded by the backend (`app.security.users`):

| Username | Password | Role | Use it for |
|---|---|---|---|
| `admin` | `admin123` | ADMIN | Full demo: create accounts, checkout, redeem |
| `merchant` | `merchant123` | MERCHANT | Merchant-side checkout |
| `customer` | `customer123` | CUSTOMER | Customer checkout and redeem |

> Account creation (`POST /ledger/accounts`) requires **ADMIN**. Use `admin` for the
> first run so the demo wallet can be provisioned.

Each user spends from the wallet owned by their own username; the backend rejects any other
owner. `ADMIN` sessions use `NEXT_PUBLIC_OWNER_ID` (default `demo-customer`). Payments go to
merchant `NEXT_PUBLIC_MERCHANT_ID` (default `merch-001`).

## What It Demonstrates

1. **Shopping flow** — search, categories, product shelf, cart, checkout.
2. **Multi-tender payment** — split a cart between IDR balance and A-Poin.
3. **Idempotent checkout** — one `X-Idempotency-Key` per business action, sent in both the
   header and the `idempotencyKey` body field.
4. **Two-sided journal** — the receipt and `/ledger` show where value left and where it landed,
   balanced per currency.
5. **Proof Center** — a separate `/proof` page with four runnable proofs: idempotency
   (5 requests, 1 transaction), concurrency (20 redemptions against quota 5), ledger
   integrity (reconciliation), and live system metrics from Prometheus.
6. **RFC 7807 errors** — every failure is rendered from the backend problem payload.

## Tech Stack

- Next.js 16 (App Router), React 19, TypeScript
- Tailwind CSS v4, Archivo, Radix Dialog
- Axios with request/response interceptors
- Sonner, Lucide

## Getting Started

1. Start the [FinLedger Engine backend](https://github.com/ridwanafzn/zLedger) on `http://localhost:8080`.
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

5. Open the printed URL and sign in with `admin` / `admin123`.

## Project Structure

```
zledger-pos/
├── docs/
│   ├── 01_FE_SPEC.md        # UI/UX rules, design tokens, API contract
│   └── 02_AGENT_TASKS.md    # Phased implementation roadmap
├── src/
│   ├── app/                 # App Router entry, layout, global styles
│   │   ├── (app)/           # shop, history, account and proof pages, one shell
│   │   ├── login/           # sign-in
│   │   └── api/backend/     # same-origin proxy to the FinLedger Engine
│   ├── components/
│   │   ├── account/         # profile panel
│   │   ├── audit/           # transaction history
│   │   ├── auth/            # login form
│   │   ├── journal/         # two-sided journal view
│   │   ├── kiosk/           # shelf, cart, checkout, receipt, vouchers
│   │   ├── layout/          # shell, navigation, brand
│   │   ├── proof/           # proof page labs
│   │   ├── providers/       # wallet context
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
| `/akun` | Shopper | Profile, links, sign-out |
| `/login` | Shopper | JWT sign-in |
| `/ledger` | Everyone | Transaction history with two-sided journals |
| `/proof` | Technical reviewer | Runnable evidence for idempotency, concurrency, integrity, metrics |

`/proof` is linked from the account page.

## API Surface

Only these endpoints are used. Anything else is out of scope.

| Method | Path | Idempotency Key |
|---|---|---|
| `POST` | `/auth/login` | header |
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
| `GET` | `/admin/outbox` | no |
| `GET` | `/admin/outbox/summary` | no |
| `GET` | `/admin/idempotency?key=` | no |

Every `POST`/`PATCH` carries an `X-Idempotency-Key` UUID, generated once per business action,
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

## Documentation

- [`docs/01_FE_SPEC.md`](docs/01_FE_SPEC.md) — design language, responsive rules, API contract.
- [`docs/02_AGENT_TASKS.md`](docs/02_AGENT_TASKS.md) — six implementation phases.
