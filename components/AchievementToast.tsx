"use client";

import { useEffect, useRef } from "react";
import { getThemeAsset } from "@/lib/themeAssets";
import type { UiTheme } from "@/lib/display";

const CONFETTI_COLOURS = ["var(--gold)", "var(--mint)", "var(--rose)", "var(--sky)", "var(--paper)"] as const;

const CONFETTI = Array.from({ length: 56 }, (_, index) => ({
  left: `${(index * 17) % 100}%`,
  delay: `${(index % 10) * 55}ms`,
  duration: `${2200 + (index % 7) * 180}ms`,
  drift: `${((index % 11) - 5) * 22}px`,
  spin: `${220 + (index % 6) * 80}deg`,
  colour: CONFETTI_COLOURS[index % CONFETTI_COLOURS.length],
  wide: index % 3 === 0,
}));

const STREAMERS = Array.from({ length: 12 }, (_, index) => ({
  angle: `${-64 + index * 11}deg`,
  delay: `${index * 32}ms`,
  colour: CONFETTI_COLOURS[index % CONFETTI_COLOURS.length],
  length: `${2.8 + (index % 4) * 0.45}rem`,
}));

const FIREWORKS = [
  { left: "16%", top: "20%", delay: "60ms", colour: "var(--gold)" },
  { left: "82%", top: "18%", delay: "160ms", colour: "var(--rose)" },
  { left: "22%", top: "72%", delay: "260ms", colour: "var(--mint)" },
  { left: "78%", top: "70%", delay: "360ms", colour: "var(--sky)" },
  { left: "50%", top: "12%", delay: "480ms", colour: "var(--gold)" },
] as const;

const SPARKS = Array.from({ length: 12 }, (_, index) => index * 30);

export function AchievementToast({
  badges,
  uiTheme,
  onDone,
}: {
  badges: ReadonlyArray<{ id: string; label: string; file: string }>;
  uiTheme: UiTheme;
  onDone: () => void;
}) {
  const onDoneRef = useRef(onDone);
  useEffect(() => {
    onDoneRef.current = onDone;
  }, [onDone]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDoneRef.current();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  if (badges.length === 0) return null;
  const shown = badges.slice(0, 3);
  const title = badges.length === 1 ? badges[0].label : `${badges.length} badges unlocked`;
  const detail =
    badges.length === 1 ? "This year's records reached that mark." : badges.map((badge) => badge.label).join(" · ");

  return (
    <div className="deductaroo-achievement-overlay fixed inset-0 z-[60] flex items-center justify-center p-4" onClick={onDone}>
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
        {FIREWORKS.map((burst) => (
          <span
            key={`${burst.left}-${burst.top}`}
            className="deductaroo-firework"
            style={{ left: burst.left, top: burst.top, animationDelay: burst.delay, color: burst.colour }}
          >
            {SPARKS.map((angle) => (
              <span key={angle} className="deductaroo-spark" style={{ transform: `rotate(${angle}deg)`, animationDelay: burst.delay }} />
            ))}
          </span>
        ))}
        <PartyPopper side="left" />
        <PartyPopper side="right" />
      </div>
      <button type="button" className="deductaroo-achievement-toast relative z-10 flex w-[min(28rem,calc(100%-1rem))] flex-col items-center rounded-3xl border border-gold/40 bg-panel px-6 py-7 text-center shadow-lg sm:px-8 sm:py-8">
        <span className="text-xs font-semibold uppercase tracking-[0.22em] text-gold">Achievement unlocked</span>
        <span className="deductaroo-achievement-glow mt-5 flex items-center justify-center">
          {shown.map((badge, index) => (
            <img
              key={badge.id}
              src={getThemeAsset(uiTheme, badge.file)}
              alt=""
              className={shown.length === 1 ? "deductaroo-achievement-badge h-36 w-36 object-contain sm:h-40 sm:w-40" : "deductaroo-achievement-badge h-24 w-24 object-contain sm:h-28 sm:w-28"}
              style={{ marginLeft: index === 0 ? 0 : -12, animationDelay: `${index * 70}ms` }}
            />
          ))}
        </span>
        <span className="mt-4 block text-2xl font-semibold tracking-tight text-paper sm:text-3xl">{title}</span>
        <span className="mt-2 block max-w-sm text-sm leading-6 text-fog">{detail}</span>
        <span className="mt-5 block text-sm text-mint">Click to close</span>
      </button>
    </div>
  );
}

function PartyPopper({ side }: { side: "left" | "right" }) {
  return (
    <span className={`deductaroo-popper deductaroo-popper-${side}`}>
      <span className="deductaroo-popper-cone" />
      {STREAMERS.map((streamer, index) => (
        <span
          key={`${side}-${index}`}
          className="deductaroo-streamer"
          style={{
            background: streamer.colour,
            height: streamer.length,
            animationDelay: streamer.delay,
            ["--angle" as string]: streamer.angle,
          }}
        />
      ))}
    </span>
  );
}
