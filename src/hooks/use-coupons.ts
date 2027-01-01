"use client";

import { useEffect, useState } from "react";
import { fetchCoupons } from "@/lib/orders";
import type { CouponResponse } from "@/types/api";

/** Discounts the buyer can use now. Pass what changes after redeeming one. */
export function useCoupons(changes: unknown): CouponResponse[] {
  const [coupons, setCoupons] = useState<CouponResponse[]>([]);
  useEffect(() => {
    let stale = false;
    // Without the list one can still pay, only without a discount.
    fetchCoupons().then(
      (all) => stale || setCoupons(all.filter((coupon) => coupon.usable)),
      () => undefined,
    );
    return () => {
      stale = true;
    };
  }, [changes]);
  return coupons;
}
