import React from "react";
import {
  DEFAULT_STORE_LOGO_PATH,
  getPublicAssetUrl,
} from "@/lib/data/catalog-utils";

const SIZE_CLASSES = {
  sm: "h-10 w-10",
  md: "h-12 w-12",
  lg: "h-14 w-14",
} as const;

export function StoreEmblem({
  logoPath,
  alt = "",
  size = "md",
  className = "",
}: {
  logoPath?: string | null;
  alt?: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const resolvedUrl = getPublicAssetUrl(logoPath) || DEFAULT_STORE_LOGO_PATH;

  return (
    <img
      src={resolvedUrl}
      alt={alt}
      aria-hidden={alt === "" ? true : undefined}
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-xl border-2 border-[var(--color-gold-border)] bg-white object-contain p-0.5 ${className}`.trim()}
    />
  );
}
