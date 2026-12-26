"use client";

import { useState } from "react";
import type { UiTheme } from "@/lib/display";
import { getThemeAsset } from "@/lib/themeAssets";

const CONFETTI_COLOURS = ["var(--gold)", "var(--mint)", "var(--rose)", "var(--sky)", "var(--paper)"] as const;

const CONFETTI = Array.from({ length: 28 }, (_, index) => ({
  left: `${(index * 17) % 100}%`,
  delay: `${(index % 8) * 55}ms`,
  duration: `${1800 + (index % 6) * 160}ms`,
  drift: `${((index % 11) - 5) * 16}px`,
  spin: `${220 + (index % 6) * 80}deg`,
  colour: CONFETTI_COLOURS[index % CONFETTI_COLOURS.length],
  wide: index % 3 === 0,
}));

export function MarketingBadgeUnlock({ badge, theme }: { badge: { id: string; label: string; file: string }; theme: UiTheme }) {
  const [open, setOpen] = useState(true);

  if (!open) {
    return (
      <div className="flex min-h-[18rem] items-center justify-center rounded-3xl border border-line bg-ink/60 p-6">
        <button type="button" className="rounded-xl border border-line px-4 py-2 text-sm font-semibold text-mint" onClick={() => setOpen(true)}>
          Play the unlock again
        </button>
      </div>
    );
  }

  return (
    <div className="relative min-h-[18rem] overflow-hidden rounded-3xl border border-gold/30 bg-ink">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
        {CONFETTI.map((piece, index) => (
          <span
            key={`confetti-${index}`}
            className={piece.wide ? "deductaroo-confetti deductaroo-confetti-wide" : "deductaroo-confetti"}
            style={{
              left: piece.left,
              background: piece.colour,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
              ["--drift" as string]: piece.drift,
              ["--spin" as string]: piece.spin,
            }}
          />
        ))}
      </div>
      <button
        type="button"
        className="deductaroo-achievement-toast relative z-10 mx-auto mt-8 flex w-[min(22rem,calc(100%-2rem))] flex-col items-center rounded-3xl border border-gold/40 bg-panel px-6 py-6 text-center shadow-lg"
        onClick={() => setOpen(false)}
      >
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Achievement unlocked</span>
        <span className="deductaroo-achievement-glow mt-4 flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={getThemeAsset(theme, badge.file)} alt="" className="deductaroo-achievement-badge h-28 w-28 object-contain" />
        </span>
        <span className="mt-3 block text-xl font-semibold tracking-tight text-paper">{badge.label}</span>
        <span className="mt-2 block text-sm leading-6 text-fog">This year&apos;s records reached that mark.</span>
        <span className="mt-4 block text-sm text-mint">Click to close</span>
      </button>
    </div>
  );
}
