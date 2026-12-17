import React from "react";
import { cn } from "@/lib/utils";

export type TactileIconTone =
  | "emerald"
  | "teal"
  | "amber"
  | "indigo"
  | "rose"
  | "slate";

export type TactileIconSize = "xs" | "sm" | "md" | "lg";

export interface TactileIconProps {
  icon: React.ElementType;
  tone?: TactileIconTone;
  size?: TactileIconSize;
  /** Slight tactile hover lift (great for cards & interactive tiles). */
  interactive?: boolean;
  className?: string;
}

/**
 * Distinct, harmonious soft-3D tactile color palettes crafted for MindMate's
 * calm White & Sage Green Airbnb-inspired design system, with balanced contrast
 * across both Light Mode and Dark Mode.
 */
const TONE_STYLES: Record<
  TactileIconTone,
  { surface: string; icon: string; sheen: string }
> = {
  // Beranda / Wellness / Streak — Calm Forest Emerald
  emerald: {
    surface:
      "bg-gradient-to-b from-[#F1FBF4] via-[#DDF3E4] to-[#C6EAD2] border-[#B2E1C3] " +
      "shadow-[0_4px_10px_-3px_rgba(27,67,50,0.18),0_1px_2px_rgba(27,67,50,0.08),inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1.5px_0_rgba(27,67,50,0.08)] " +
      "dark:from-[#213F31] dark:via-[#193227] dark:to-[#12251D] dark:border-[#2C5543] " +
      "dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(116,198,157,0.28),inset_0_-1.5px_0_rgba(0,0,0,0.35)]",
    icon: "text-[#1B4332] dark:text-[#74C69D]",
    sheen: "from-white/75 via-white/15 to-transparent dark:from-[#74C69D]/20 dark:via-transparent",
  },
  // Obrolan / Chat / Breathing — Warm Teal / Aqua Sage
  teal: {
    surface:
      "bg-gradient-to-b from-[#F0FDFB] via-[#D5F6F1] to-[#B8ECE5] border-[#99E2D8] " +
      "shadow-[0_4px_10px_-3px_rgba(13,148,136,0.20),0_1px_2px_rgba(13,148,136,0.08),inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1.5px_0_rgba(13,148,136,0.10)] " +
      "dark:from-[#183C3C] dark:via-[#132F30] dark:to-[#0E2324] dark:border-[#245657] " +
      "dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(94,234,212,0.26),inset_0_-1.5px_0_rgba(0,0,0,0.35)]",
    icon: "text-[#0D9488] dark:text-[#5EEAD4]",
    sheen: "from-white/75 via-white/15 to-transparent dark:from-[#5EEAD4]/20 dark:via-transparent",
  },
  // Jurnal / Reflections / CBT — Soft Amber / Warm Honey
  amber: {
    surface:
      "bg-gradient-to-b from-[#FFFDF2] via-[#FEF3C7] to-[#FDE396] border-[#F7D170] " +
      "shadow-[0_4px_10px_-3px_rgba(217,119,6,0.20),0_1px_2px_rgba(217,119,6,0.08),inset_0_1px_0_rgba(255,255,255,0.94),inset_0_-1.5px_0_rgba(180,83,9,0.10)] " +
      "dark:from-[#3D2E15] dark:via-[#2F2310] dark:to-[#231A0B] dark:border-[#5C451F] " +
      "dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(252,211,77,0.24),inset_0_-1.5px_0_rgba(0,0,0,0.35)]",
    icon: "text-[#D97706] dark:text-[#FCD34D]",
    sheen: "from-white/80 via-white/15 to-transparent dark:from-[#FCD34D]/18 dark:via-transparent",
  },
  // Wawasan / Insights / Analytics — Soft Indigo / Slate Blue
  indigo: {
    surface:
      "bg-gradient-to-b from-[#F5F6FF] via-[#E4E7FF] to-[#D2D7FE] border-[#BDC4FC] " +
      "shadow-[0_4px_10px_-3px_rgba(79,70,229,0.18),0_1px_2px_rgba(79,70,229,0.08),inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1.5px_0_rgba(67,56,202,0.10)] " +
      "dark:from-[#23264D] dark:via-[#1B1D3B] dark:to-[#14162D] dark:border-[#363A70] " +
      "dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(165,180,252,0.26),inset_0_-1.5px_0_rgba(0,0,0,0.35)]",
    icon: "text-[#4F46E5] dark:text-[#A5B4FC]",
    sheen: "from-white/75 via-white/15 to-transparent dark:from-[#A5B4FC]/20 dark:via-transparent",
  },
  // Komunitas / Safety / Heart — Warm Terracotta / Soft Rose
  rose: {
    surface:
      "bg-gradient-to-b from-[#FFF5F7] via-[#FFE2E9] to-[#FECBD7] border-[#FBB3C4] " +
      "shadow-[0_4px_10px_-3px_rgba(225,29,72,0.17),0_1px_2px_rgba(225,29,72,0.08),inset_0_1px_0_rgba(255,255,255,0.92),inset_0_-1.5px_0_rgba(190,18,60,0.10)] " +
      "dark:from-[#3F1B26] dark:via-[#31141E] dark:to-[#240E16] dark:border-[#60293A] " +
      "dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(253,164,175,0.24),inset_0_-1.5px_0_rgba(0,0,0,0.35)]",
    icon: "text-[#E11D48] dark:text-[#FDA4AF]",
    sheen: "from-white/75 via-white/15 to-transparent dark:from-[#FDA4AF]/18 dark:via-transparent",
  },
  // Admin / Settings / Privacy — Cool Slate
  slate: {
    surface:
      "bg-gradient-to-b from-[#FAFCFE] via-[#EEF2F6] to-[#DFE6EE] border-[#CBD5E1] " +
      "shadow-[0_4px_10px_-3px_rgba(71,85,105,0.16),0_1px_2px_rgba(71,85,105,0.08),inset_0_1px_0_rgba(255,255,255,0.94),inset_0_-1.5px_0_rgba(51,65,85,0.09)] " +
      "dark:from-[#26303B] dark:via-[#1E2630] dark:to-[#161C24] dark:border-[#394757] " +
      "dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(203,213,225,0.20),inset_0_-1.5px_0_rgba(0,0,0,0.35)]",
    icon: "text-[#475569] dark:text-[#CBD5E1]",
    sheen: "from-white/80 via-white/15 to-transparent dark:from-white/10 dark:via-transparent",
  },
};

const SIZE_STYLES: Record<
  TactileIconSize,
  { box: string; icon: string; stroke: number }
> = {
  xs: { box: "w-6 h-6 rounded-lg", icon: "w-3.5 h-3.5", stroke: 2.1 },
  sm: { box: "w-8 h-8 rounded-xl", icon: "w-4 h-4", stroke: 2 },
  md: { box: "w-11 h-11 rounded-2xl", icon: "w-5 h-5", stroke: 1.9 },
  lg: { box: "w-12 h-12 rounded-2xl", icon: "w-6 h-6", stroke: 1.85 },
};

export function TactileIcon({
  icon: Icon,
  tone = "emerald",
  size = "md",
  interactive = false,
  className,
}: TactileIconProps) {
  const t = TONE_STYLES[tone];
  const s = SIZE_STYLES[size];

  return (
    <span
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 border overflow-hidden transition-all duration-200",
        s.box,
        t.surface,
        interactive &&
          "group-hover:-translate-y-0.5 group-hover:scale-[1.03]",
        className
      )}
    >
      {/* Subtle top-light 3D specular gloss */}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b",
          t.sheen
        )}
      />
      <Icon
        strokeWidth={s.stroke}
        className={cn(
          "relative z-10 drop-shadow-[0_1px_1px_rgba(0,0,0,0.08)] transition-colors duration-200",
          s.icon,
          t.icon
        )}
      />
    </span>
  );
}
