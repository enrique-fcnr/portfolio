"use client";

import { Eyes } from "@/components/eyes";
import { useLanguage } from "@/components/language";

export function Character({
  className = "",
  priority = false,
}: {
  className?: string;
  priority?: boolean;
}) {
  const { t } = useLanguage();
  return (
    // pointer-events-none lets the mouse reach the letters behind the picture
    <div className={`pointer-events-none aspect-[810/790] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/boneco.webp"
        alt={t.hero.picture}
        width={1620}
        height={1580}
        fetchPriority={priority ? "high" : undefined}
        loading={priority ? undefined : "lazy"}
        className="absolute inset-0 size-full"
      />
      <Eyes />
    </div>
  );
}
