import { useSyncExternalStore } from "react";
import type { Product } from "@/lib/catalog";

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
  if (lines.some((line) => line.product.id === product.id)) {
    changeQty(product.id, 1);
  } else {
    set([...lines, { product, qty: 1 }]);
  }
}

/** A line that reaches zero is removed. */
export function changeQty(productId: string, delta: number): void {
  set(
    lines
      .map((line) =>
        line.product.id === productId
          ? { ...line, qty: line.qty + delta }
          : line,
      )
      .filter((line) => line.qty > 0),
  );
}

/** Takes paid items out and keeps whatever was added in the meantime. */
export function removePaid(
  items: Array<{ productId: string; qty: number }>,
): CartLine[] {
  items.forEach(({ productId, qty }) => changeQty(productId, -qty));
  return lines;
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
