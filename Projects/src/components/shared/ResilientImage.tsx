"use client";

import React, { useState } from "react";
import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackText?: string;
  fallbackClassName?: string;
}

/**
 * Displays a local or temporary preview image with a clean fallback
 * to student initials or a neutral Lucide icon if no image is available.
 */
export function ResilientImage({
  src,
  alt,
  className = "w-full h-full object-cover",
  fallbackText,
  fallbackClassName = "bg-gradient-to-br from-surface-container-low via-surface-container to-surface-container-high text-secondary",
}: ResilientImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const hasError = !src || failedSrc === src;

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "flex flex-col items-center justify-center select-none",
          fallbackClassName,
          className
        )}
      >
        {fallbackText ? (
          <span className="font-bold tracking-tight text-sm">{fallbackText}</span>
        ) : (
          <Package className="w-6 h-6 opacity-80" aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}
