import { existsSync } from "node:fs";
import { expect, it } from "vitest";
import { STAFF_PAGES } from "./navigation";

it.each(["STORE_STAFF", "DC_STAFF", "PROCUREMENT", "FRANCHISE_OWNER"])(
  "gives %s a bar that fits, with pages they may open",
  (role) => {
    const bar = STAFF_PAGES.filter((page) => page.bar.includes(role));
    // Akun is the fifth.
    expect(bar.length).toBeGreaterThan(0);
    expect(bar.length).toBeLessThanOrEqual(4);
    expect(bar.every((page) => page.roles.includes(role))).toBe(true);
  },
);

it("only links to pages that exist", () => {
  for (const { href } of STAFF_PAGES) {
    expect(existsSync(`src/app/(app)${href}/page.tsx`), href).toBe(true);
  }
});
