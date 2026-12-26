"use client";

import { assetYearClaim, depreciationSchedule } from "@/lib/depreciation";
import { formatCents } from "@/lib/money";
import type { UiTheme } from "@/lib/display";
import type { DepreciatingAsset } from "@/lib/types";
import { cx } from "@/components/ui";

const VISIBLE_YEARS = 5;

function yearClaim(
  asset: DepreciatingAsset,
  start: string,
  claimCents: number,
  yearStart: string,
  car?: { applies: boolean; share: number | null },
): string {
  if (asset.logbookCar && start > yearStart) return "Logbook";
  if (asset.logbookCar && start === yearStart) return formatCents(assetYearClaim(asset, yearStart, car));
  return formatCents(claimCents);
}

export function DepreciationBar({
  asset,
  yearStart,
  car,
  achievementsEnabled,
  uiTheme = "default",
}: {
  asset: DepreciatingAsset;
  yearStart: string;
  car?: { applies: boolean; share: number | null };
  achievementsEnabled: boolean;
  uiTheme?: UiTheme;
}) {
  const schedule = depreciationSchedule(asset);
  if (schedule.length === 0) return null;

  const currentIndex = schedule.findIndex((row) => row.start === yearStart);
  const startIndex = currentIndex >= 0 ? Math.max(0, Math.min(currentIndex - 1, schedule.length - VISIBLE_YEARS)) : 0;
  const visible = schedule.slice(startIndex, startIndex + VISIBLE_YEARS);
  const earlier = startIndex;
  const more = Math.max(0, schedule.length - (startIndex + visible.length));
  const claimedCents = schedule.filter((row) => row.start <= yearStart).reduce((sum, row) => {
    if (asset.logbookCar && row.start === yearStart) return sum + assetYearClaim(asset, yearStart, car);
    return sum + row.claimCents;
  }, 0);
  const laterCents = schedule.filter((row) => row.start > yearStart).reduce((sum, row) => sum + row.claimCents, 0);
  const yearsDone = schedule.filter((row) => row.start <= yearStart).length;
  const totalCents = claimedCents + laterCents;
  const plainPercent = asset.logbookCar
    ? (schedule.length > 0 ? Math.max(0, Math.min(100, (yearsDone / schedule.length) * 100)) : 0)
    : totalCents > 0
      ? Math.max(0, Math.min(100, (claimedCents / totalCents) * 100))
      : 0;

  if (!achievementsEnabled) {
    return (
      <div className="mt-2">
        <div className="dr-track h-2 overflow-hidden rounded-full bg-ink">
          <div className="dr-bar h-full rounded-full bg-mint" style={{ width: `${plainPercent}%` }} />
        </div>
        <p className="mt-1 text-xs text-fog">
          {formatCents(claimedCents)} claimed
          {asset.logbookCar && schedule.some((row) => row.start > yearStart)
            ? " · later years set by the logbook"
            : laterCents > 0
              ? ` · ${formatCents(laterCents)} still to come`
              : " · written off"}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-2">
      <ol className="grid grid-cols-2 gap-1 sm:flex">
        {visible.map((row) => {
          const state = row.start < yearStart ? "Past" : row.start === yearStart ? "This year" : "Later";
          const claim = yearClaim(asset, row.start, row.claimCents, yearStart, car);
          return (
            <li
              key={row.start}
              aria-label={`${state}, ${row.label}, ${claim}`}
              className={cx(
                "min-w-0 rounded-lg border px-1.5 py-1.5 sm:flex-1",
                uiTheme === "outback" && achievementsEnabled
                  ? state === "This year"
                    ? "dr-dep-now"
                    : state === "Past"
                      ? "dr-dep-past"
                      : "dr-dep-later"
                  : state === "This year"
                    ? "border-mint bg-mint/15"
                    : state === "Past"
                      ? "border-line bg-paper/5"
                      : "border-sky/40 bg-sky/10",
              )}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-fog">{state}</p>
              <p className="text-[11px] text-paper">{row.label}</p>
              <p className="font-mono text-[11px] text-paper">{claim}</p>
            </li>
          );
        })}
      </ol>
      {earlier > 0 || more > 0 ? (
        <p className="mt-1 text-xs text-fog">
          {earlier > 0 ? `+ ${earlier} earlier` : ""}
          {earlier > 0 && more > 0 ? " · " : ""}
          {more > 0 ? `+ ${more} more years` : ""}
        </p>
      ) : null}
    </div>
  );
}
