/**
 * Demo wallet used when an ADMIN runs the kiosk. Everyone else always uses the
 * wallet whose owner is their own username (see `getWalletOwnerId`), because the
 * backend rejects access to other owners.
 */
export const DEMO_OWNER_ID = process.env.NEXT_PUBLIC_OWNER_ID ?? "demo-customer";
/** The store a new visitor starts in; they can pick another one. */
export const MERCHANT_ID = process.env.NEXT_PUBLIC_MERCHANT_ID ?? "merch-001";
