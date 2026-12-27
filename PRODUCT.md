# Product

<!-- impeccable:product-schema 1 -->

> Inferred from docs/01_FE_SPEC.md, README.md and the owner's requests; confirm before relying on it.

## Platform

web

## Users

- **Primary: technical recruiters and engineers** opening a portfolio demo, usually for a few minutes on a
  laptop or phone. Job: judge whether the backend is real and whether the author builds with care.
- **In-app persona: a grocery shopper** who finds products, pays with IDR and A-Poin, and redeems vouchers.

## Product Purpose

A grocery kiosk on top of FinLedger Engine, a double-entry ledger. Success: a visitor completes a purchase,
sees both sides of its journal, and understands that no money or point appeared or vanished.

## Positioning

Every purchase, reward and refund can be opened as a balanced journal, and the proof page runs the real
concurrency, idempotency and reconciliation checks against the live backend.

## Operating Context

- Flow: sign in, browse, cart, pay with two tenders, see points arrive, open the ledger.
- Routes: `/login`, `/daftar`, `/pengembalian`, `/settlement` and `/pengguna` (admin), `/` (shop), `/ledger` (history), `/akun`, `/proof`.
- The developer runs it locally; the public deployment is resource-limited.

## Capabilities and Constraints

- Next.js, React, Tailwind. Interface copy is Indonesian. Light theme only.
- 1 A-Poin per Rp1.000 paid with IDR, credited asynchronously, revoked on refund.
- Ten static demo products; the backend has no product endpoint. Photos are real and load by URL;
  credits are in README.md.
- Admins refund whole purchases, pay stores, and add, disable or reset the password of accounts. Partial refunds do not exist.
- No discounts, delivery, top-up or password reset by email exist.

## Brand Commitments

- Name: Kiosq (the front end; the whole project and its backend are zLedger). Loyalty currency: A-Poin.
- Logo: the q of Kiosq, which is also a shopping basket: a yellow handle over a white basket. It comes together in the splash. Never ship a screen without logo, icons or photos.
- Must not look like a generic AI-generated interface (owner's explicit request).

## Evidence on Hand

Live endpoints, reconciliation results and docs/05 load-test proofs in the backend repo. No testimonials,
customers or usage numbers exist; do not invent them.

## Product Principles

1. Show the movement of value, do not claim it.
2. Shopping stays familiar; the ledger is the surprise.
3. Never display an offer or capability the backend does not have.

## Accessibility & Inclusion

WCAG 2.2 AA. Respect reduced motion. Cursors reflect what an element does.
