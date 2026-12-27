"use client";

import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";
import type { Product } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/**
 * Decorative: the product name always stands next to it. Packshots on white
 * keep their full outline, other photos fill the frame.
 */
export function ProductPhoto({
  product,
  sizes,
  eager = false,
  className,
}: {
  product: Product;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const { src, packshot, top } = product.photo;

  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden",
        packshot || failed ? "bg-surface" : "bg-surface-muted",
        className,
      )}
    >
      {failed ? (
        <Package
          aria-hidden="true"
          className="absolute inset-0 m-auto size-1/3 text-control"
        />
      ) : (
        <Image
          src={src}
          alt=""
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
          className={cn(
            packshot ? "object-contain p-[6%]" : "object-cover",
            top && "object-top",
          )}
        />
      )}
    </span>
  );
}
