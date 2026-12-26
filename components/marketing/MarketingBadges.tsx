"use client";

import { useEffect, useState } from "react";
import { BADGES } from "@/lib/achievements";
import type { UiTheme } from "@/lib/display";
import { getThemeAsset } from "@/lib/themeAssets";
import { MarketingBadgeUnlock } from "@/components/marketing/MarketingBadgeUnlock";

const SHOWN = ["wfh-100-hrs", "mileage-500-km", "receipts-10", "audit-shielded"] as const;
const DEMO = ["wfh-100-hrs", "mileage-500-km"] as const;

export function MarketingBadges({ theme }: { theme: UiTheme }) {
  const badges = SHOWN.map((id) => BADGES.find((badge) => badge.id === id)).filter((badge) => badge != null);
  const demo = DEMO.map((id) => BADGES.find((badge) => badge.id === id)).filter((badge) => badge != null);
  const [index, setIndex] = useState(0);
  const [playKey, setPlayKey] = useState(0);

  useEffect(() => {
    if (demo.length < 2) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % demo.length);
      setPlayKey((current) => current + 1);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [demo.length]);

  const playing = demo[index] ?? demo[0];

  return (
    <section id="badges" className="scroll-mt-20 border-b border-line py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-black sm:text-3xl">Badges when you hit a milestone</h2>
          <p className="mt-3 text-sm leading-6 text-fog">
            Unlock badges when you hit certain milestones.
          </p>
        </div>
        {playing ? (
          <div className="mx-auto mt-8 max-w-xl">
            <MarketingBadgeUnlock key={`${playing.id}-${theme}-${playKey}`} badge={playing} theme={theme} />
          </div>
        ) : null}
        <ul className="mx-auto mt-8 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
          {badges.map((badge) => (
            <li key={badge.id} className="rounded-2xl border border-line bg-panel/50 p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={getThemeAsset(theme, badge.file)} alt="" className="mx-auto h-16 w-16 object-contain" />
              <p className="mt-3 text-center text-sm font-semibold">{badge.label}</p>
              <p className="mt-1 text-center text-xs leading-5 text-fog">{badge.hint}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
