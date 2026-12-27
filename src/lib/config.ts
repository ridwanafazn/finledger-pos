/**
 * Demo wallet used when an ADMIN runs the kiosk. Everyone else always uses the
 * wallet whose owner is their own username (see `getWalletOwnerId`), because the
 * backend rejects access to other owners.
 */
export const DEMO_OWNER_ID = process.env.NEXT_PUBLIC_OWNER_ID ?? "demo-customer";
export const MERCHANT_ID = process.env.NEXT_PUBLIC_MERCHANT_ID ?? "merch-001";

export const APP_NAME = "zLedger";
export const APP_TAGLINE = "Belanja hemat, poin tetap utuh.";
