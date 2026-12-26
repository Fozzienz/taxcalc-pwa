"use client";

import { LogOut, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ChangelogBell } from "@/components/ChangelogBell";
import { MenuButton } from "@/components/MenuDrawer";
import { cx } from "@/components/ui";
import { MARKETING_YEAR } from "@/lib/marketingSample";
import { SECTIONS, type SectionId } from "@/lib/sections";

const TABS: SectionId[] = ["dashboard", "calendar", "expenses", "car", "assets"];

export function MarketingPreviewShell({ tab, changelogVersion, children }: { tab: SectionId; changelogVersion: string | null; children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-ink text-paper">
      <header className="border-b border-line/80 bg-ink/80">
        <div className="mx-auto flex min-h-[4.5rem] w-full max-w-6xl items-center gap-1.5 px-2 py-2 sm:gap-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <BrandLogo />
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <span className="year-select inline-flex min-h-10 items-center rounded-xl border border-line bg-panel px-2 text-sm shadow-sm sm:hidden">
              {MARKETING_YEAR.id.slice(2, 4)}–{MARKETING_YEAR.id.slice(5)}
            </span>
            <span className="hidden min-h-10 items-center rounded-xl border border-line bg-panel px-3 text-sm shadow-sm sm:inline-flex">{MARKETING_YEAR.label}</span>
            <ChangelogBell version={changelogVersion} />
            <MenuButton onClick={() => undefined} />
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-panel px-2 py-2 text-xs font-semibold text-fog shadow-sm sm:px-2.5">
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Log off</span>
            </span>
          </div>
        </div>
        <p className="mx-auto flex w-full max-w-6xl items-center gap-1.5 px-2 pb-2 text-xs text-fog sm:hidden">
          <ShieldCheck size={14} /> Independent of the ATO
        </p>
        <div className="mx-auto hidden w-full max-w-6xl items-center justify-between gap-3 px-6 pb-3 sm:flex">
          <nav className="flex gap-1 rounded-xl border border-line bg-panel/90 p-1 shadow-sm" aria-label="Sections">
            {TABS.map((id) => {
              const section = SECTIONS[id];
              const Icon = section.icon;
              const active = tab === id;
              return (
                <span
                  key={id}
                  className={cx(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold",
                    active ? section.active : section.idle,
                  )}
                >
                  <Icon size={15} className={active ? undefined : section.iconClass} aria-hidden />
                  {section.label}
                </span>
              );
            })}
          </nav>
          <p className="flex items-center gap-1.5 text-xs text-fog">
            <ShieldCheck size={14} /> Independent of the ATO
          </p>
        </div>
      </header>
      <main data-section={tab} className="mx-auto mt-6 w-full max-w-6xl flex-1 px-4 pb-28 sm:px-6 sm:pb-8">{children}</main>
      <nav className="taxtrack-tabbar pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-ink/90 sm:hidden" aria-label="Sections">
        <div className="mx-auto flex max-w-lg items-stretch justify-between gap-1 px-2">
          {TABS.map((id) => {
            const section = SECTIONS[id];
            const Icon = section.icon;
            const active = tab === id;
            return (
              <span
                key={id}
                className={cx("flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5", active ? section.active : "border-transparent text-fog")}
              >
                <Icon size={18} className={cx("shrink-0", active ? undefined : section.iconClass)} aria-hidden />
                <span>{section.label}</span>
              </span>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export function previewTab(screen: "summary" | "hours" | "expenses" | "car" | "assets"): SectionId {
  if (screen === "hours") return "calendar";
  if (screen === "expenses") return "expenses";
  if (screen === "car") return "car";
  if (screen === "assets") return "assets";
  return "dashboard";
}
