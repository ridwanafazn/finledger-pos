"use client";

import Image from "next/image";
import { useState } from "react";
import { Package } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProductResponse } from "@/types/api";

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
  product: Pick<ProductResponse, "imageUrl" | "imageFit">;
  sizes: string;
  eager?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const { imageUrl, imageFit } = product;
  const packshot = imageFit === "CONTAIN";
  const missing = failed || !imageUrl;

  return (
    <span
      className={cn(
        "relative block shrink-0 overflow-hidden",
        packshot && !missing ? "bg-surface" : "bg-surface-muted",
        className,
      )}
    >
      {missing ? (
        <Package
          aria-hidden="true"
          className="absolute inset-0 m-auto size-1/3 text-control"
        />
      ) : (
        <Image
          src={imageUrl}
          alt=""
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          onError={() => setFailed(true)}
          className={cn(
            packshot ? "object-contain p-[6%]" : "object-cover",
            imageFit === "TOP" && "object-top",
          )}
        />
      )}
    </span>
  );
}
