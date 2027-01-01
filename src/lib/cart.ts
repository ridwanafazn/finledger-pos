import { useSyncExternalStore } from "react";
import { fetchProduct } from "@/lib/catalog";
import type { ProductResponse as Product } from "@/types/api";

export interface CartLine {
  product: Product;
  qty: number;
}

const EMPTY: CartLine[] = [];
let lines: CartLine[] = EMPTY;
const listeners = new Set<() => void>();

function set(next: CartLine[]) {
  lines = next;
  listeners.forEach((listener) => listener());
}

/** Lives outside React so the cart survives moving between pages. */
export function useCart(): CartLine[] {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => lines,
    () => EMPTY,
  );
}

export function addToCart(product: Product): void {
  if (lines.some((line) => line.product.sku === product.sku)) {
    changeQty(product.sku, 1);
  } else {
    set([...lines, { product, qty: 1 }]);
  }
}

/** The most of one product in an order. */
export const MAX_QTY = 99;

/** A line that reaches zero is removed. */
export function changeQty(productId: string, delta: number): void {
  set(
    lines
      .map((line) =>
        line.product.sku === productId
          ? { ...line, qty: Math.min(line.qty + delta, MAX_QTY) }
          : line,
      )
      .filter((line) => line.qty > 0),
  );
}

/** Takes paid items out and keeps whatever was added in the meantime. */
export function removePaid(
  items: Array<{ sku: string; quantity: number }>,
): CartLine[] {
  items.forEach(({ sku, quantity }) => changeQty(sku, -quantity));
  return lines;
}

/** Puts today's prices in the cart, after the backend refused the old total. */
export async function refreshPrices(): Promise<void> {
  const products = await Promise.all(
    lines.map(({ product }) => fetchProduct(product.sku).catch(() => product)),
  );
  set(
    lines.map((line) => ({
      ...line,
      product: products.find(({ sku }) => sku === line.product.sku) ?? line.product,
    })),
  );
}

export function clearCart(): void {
  set(EMPTY);
}

export function cartTotal(items: CartLine[]): number {
  return items.reduce((sum, line) => sum + line.product.price * line.qty, 0);
}

export function cartCount(items: CartLine[]): number {
  return items.reduce((sum, line) => sum + line.qty, 0);
}
