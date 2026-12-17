import React from "react";
import { cn } from "@/lib/utils";

export type MindMateLogoVariant = "full" | "icon";
export type MindMateLogoSize = "sm" | "md" | "lg" | number;

export interface MindMateLogoProps {
  /** "full" renders mark + "MindMate" wordmark; "icon" renders the compact mark only. */
  variant?: MindMateLogoVariant;
  /** Preset size ("sm" | "md" | "lg") or explicit pixel size for the icon mark. */
  size?: MindMateLogoSize;
  /** Optional subtle subtitle rendered beneath the wordmark in "full" variant. */
  tagline?: string;
  className?: string;
}

const SIZE_MAP: Record<Exclude<MindMateLogoSize, number>, { mark: number; text: string; gap: string }> = {
  sm: { mark: 28, text: "text-base", gap: "gap-2" },
  md: { mark: 34, text: "text-lg", gap: "gap-2.5" },
  lg: { mark: 44, text: "text-2xl", gap: "gap-3" },
};

function resolveSizing(size: MindMateLogoSize) {
  if (typeof size === "number") {
    const text =
      size <= 28 ? "text-base" : size <= 38 ? "text-lg" : "text-2xl";
    const gap = size <= 28 ? "gap-2" : "gap-2.5";
    return { mark: size, text, gap };
  }
  return SIZE_MAP[size];
}

/**
 * MindMate Brand Logo
 *
 * Airbnb-inspired minimal organic mark combining a continuous rounded heart/embrace
 * silhouette with a growing calm leaf. Automatically reacts to Light & Dark themes
 * with smooth CSS color transitions.
 */
export function MindMateLogo({
  variant = "full",
  size = "md",
  tagline,
  className,
}: MindMateLogoProps) {
  const { mark, text, gap } = resolveSizing(size);

  const iconMark = (
    <svg
      width={mark}
      height={mark}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={variant === "icon" ? "MindMate" : undefined}
      aria-hidden={variant === "full" ? true : undefined}
      className="shrink-0"
    >
      {/* Continuous organic heart / protective embrace curve */}
      <path
        d="M18.6 13.6C16.9 9.2 13.3 7.3 9.9 8.1C6.1 9.0 4.7 13.1 5.4 17.7C6.5 24.9 13.5 29.8 20 33.4C26.5 29.8 33.5 24.9 34.6 17.7C35.0 15.1 34.5 12.6 33.3 10.6"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-[#1B4332] dark:stroke-[#74C69D] transition-colors duration-300"
      />

      {/* Emerging botanical leaf cradled inside the embrace */}
      <path
        d="M19.1 25.4C17.4 19.3 20.5 12.4 29.2 9.2C30.1 17.5 25.7 23.9 19.1 25.4Z"
        className="fill-[#52B788] dark:fill-[#D8F3DC] transition-colors duration-300"
      />

      {/* Delicate inner leaf vein for crisp botanical poise */}
      <path
        d="M20.6 23.6C22.0 20.6 23.8 17.9 26.2 14.8"
        strokeWidth="1.75"
        strokeLinecap="round"
        className="stroke-white/90 dark:stroke-[#1B4332]/85 transition-colors duration-300"
      />
    </svg>
  );

  if (variant === "icon") {
    return (
      <span
        className={cn("inline-flex items-center justify-center shrink-0", className)}
        aria-label="MindMate"
      >
        {iconMark}
      </span>
    );
  }

  return (
    <span
      className={cn("inline-flex items-center select-none", gap, className)}
      aria-label="MindMate"
    >
      {iconMark}
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-sans font-semibold tracking-[-0.015em] text-[#1F2937] dark:text-[#F3F6F4] transition-colors duration-300",
            text
          )}
        >
          MindMate
        </span>
        {tagline && (
          <span className="text-[11px] font-normal text-muted-foreground mt-0.5 transition-colors duration-300">
            {tagline}
          </span>
        )}
      </span>
    </span>
  );
}
