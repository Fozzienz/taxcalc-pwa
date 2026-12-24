"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import type { BadgeState } from "@/lib/achievements";
import { getThemeAsset } from "@/lib/themeAssets";
import type { UiTheme } from "@/lib/display";

export function AchievementsDrawer({
  badges,
  uiTheme,
  yearLabel,
  onClose,
}: {
  badges: readonly BadgeState[];
  uiTheme: UiTheme;
  yearLabel: string;
  onClose: () => void;
}) {
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseRef.current();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const core = badges.filter((badge) => badge.group === "core");
  const pins = badges.filter((badge) => badge.group === "pin");
  const unlocked = badges.filter((badge) => badge.unlocked).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/70" onClick={onClose}>
      <aside
        className="flex h-full w-full max-w-md flex-col border-l border-line bg-panel shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div>
            <h2 id={titleId} className="text-lg font-semibold tracking-tight">
              Achievements
            </h2>
            <p className="mt-1 text-sm text-fog">
              {unlocked} of {badges.length} for {yearLabel}. Badges follow this year's records.
            </p>
          </div>
          <button type="button" className="focus-ring rounded-lg p-2 text-fog hover:text-paper" aria-label="Close achievements" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4">
          <BadgeGroup title="Core achievements" badges={core} uiTheme={uiTheme} />
          <BadgeGroup title="Milestone pins" badges={pins} uiTheme={uiTheme} />
          <p className="text-xs leading-5 text-fog">
            Audit Shielded means the claimed items that need a receipt have one attached. It is not protection from an ATO review.
          </p>
        </div>
      </aside>
    </div>
  );
}

function BadgeGroup({ title, badges, uiTheme }: { title: string; badges: readonly BadgeState[]; uiTheme: UiTheme }) {
  return (
    <section>
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="mt-3 grid grid-cols-2 gap-3">
        {badges.map((badge) => (
          <li key={badge.id} className="rounded-2xl border border-line bg-ink/40 p-3">
            <img
              src={getThemeAsset(uiTheme, badge.file)}
              alt=""
              className={badge.unlocked ? "mx-auto h-16 w-16 object-contain" : "mx-auto h-16 w-16 object-contain opacity-40 grayscale"}
            />
            <p className="mt-2 text-center text-sm font-semibold">{badge.label}</p>
            <p className="mt-1 text-center text-xs leading-5 text-fog">{badge.unlocked ? "Unlocked" : badge.progress}</p>
            <p className="mt-1 text-center text-[11px] leading-4 text-fog">{badge.hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
