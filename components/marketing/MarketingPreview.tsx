"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { AssetManager } from "@/components/AssetManager";
import { CalendarView } from "@/components/CalendarView";
import { CarManager } from "@/components/CarManager";
import { Dashboard } from "@/components/Dashboard";
import { ExpenseManager } from "@/components/ExpenseManager";
import { MarketingPreviewShell, previewTab } from "@/components/marketing/MarketingPreviewShell";
import { auditReadiness } from "@/lib/achievements";
import type { UiTheme } from "@/lib/display";
import {
  MARKETING_ASSETS,
  MARKETING_EXPENSES,
  MARKETING_LOGS,
  MARKETING_PRESETS,
  MARKETING_YEAR,
  MARKETING_YEAR_DATA,
  type MarketingScreenId,
} from "@/lib/marketingSample";
import { buildSummary } from "@/lib/summary";
import type { CarLogbook, CarMethod, DayLog, DepreciatingAsset, Expense, TripPreset, WfhMethod } from "@/lib/types";

const noop = () => undefined;

function useClientReady() {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}

export function MarketingPreview({ screen, theme, changelogVersion }: { screen: MarketingScreenId; theme: UiTheme; changelogVersion: string | null }) {
  const ready = useClientReady();
  const [expenses, setExpenses] = useState<Expense[]>(MARKETING_EXPENSES);
  const [assets, setAssets] = useState<DepreciatingAsset[]>(MARKETING_ASSETS);
  const [presets, setPresets] = useState<TripPreset[]>(MARKETING_PRESETS);
  const [carMethod, setCarMethod] = useState<CarMethod>("cents");
  const [wfhMethod, setWfhMethod] = useState<WfhMethod>("fixed");
  const [logbook, setLogbook] = useState<CarLogbook | undefined>(undefined);
  const [logs, setLogs] = useState<Record<string, DayLog>>(MARKETING_LOGS);
  const [localHolidays, setLocalHolidays] = useState<string[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", true);
    document.documentElement.style.colorScheme = "dark";
    if (theme === "retro" || theme === "outback") document.documentElement.setAttribute("data-theme", theme);
    else document.documentElement.removeAttribute("data-theme");
  }, [theme]);

  const yearData = useMemo(
    () => ({ ...MARKETING_YEAR_DATA, dayLogs: logs, expenses, carMethod, wfhMethod, logbook }),
    [logs, expenses, carMethod, wfhMethod, logbook],
  );
  const summary = useMemo(() => {
    if (!ready) return null;
    return buildSummary(MARKETING_YEAR, yearData, { assets });
  }, [ready, yearData, assets]);
  const audit = useMemo(() => auditReadiness({ year: MARKETING_YEAR, data: yearData, assets, asOf: MARKETING_YEAR.end }), [yearData, assets]);

  if (!ready || !summary) {
    return <div className="min-h-full bg-ink" />;
  }

  return (
    <MarketingPreviewShell tab={previewTab(screen)} changelogVersion={changelogVersion}>
      {screen === "summary" ? (
        <Dashboard
          year={MARKETING_YEAR}
          summary={summary}
          logs={Object.values(MARKETING_LOGS)}
          expenses={expenses}
          achievementsEnabled
          auditPercent={audit.percent}
          auditDetail={audit.needed === 0 ? "No claim here needs a receipt." : `${audit.percent}% of claims that need a receipt have one.`}
          onOpenDay={noop}
          onEditExpense={noop}
          onBrowse={noop}
        />
      ) : null}
      {screen === "hours" ? (
        <CalendarView
          year={MARKETING_YEAR}
          logs={logs}
          streakLogs={Object.values(logs)}
          expenses={expenses}
          wfhMethod={wfhMethod}
          carMethod={carMethod}
          logbook={logbook}
          workDays={[1, 2, 3, 4, 5]}
          holidayState="QLD"
          localHolidays={localHolidays}
          dismissedHolidays={[]}
          achievementsEnabled
          monthlyGoalHours={undefined}
          defaultHours={7.6}
          onMonthlyGoal={noop}
          onWfhMethod={setWfhMethod}
          onOpenDay={noop}
          onSaveDay={(log) => setLogs((current) => ({ ...current, [log.date]: log }))}
          onClearDay={(date) => {
            setLogs((current) => {
              const next = { ...current };
              delete next[date];
              return next;
            });
            setLocalHolidays((current) => current.filter((item) => item !== date));
          }}
          onMarkLocalHoliday={(date) => {
            setLocalHolidays((current) => (current.includes(date) ? current : [...current, date]));
            setLogs((current) => {
              const next = { ...current };
              delete next[date];
              return next;
            });
          }}
          onClearLocalHoliday={(date) => setLocalHolidays((current) => current.filter((item) => item !== date))}
        />
      ) : null}
      {screen === "expenses" ? (
        <ExpenseManager
          year={MARKETING_YEAR}
          wfhMethod={wfhMethod}
          carMethod={carMethod}
          logbook={logbook}
          expenses={expenses}
          assets={assets}
          draftDate={null}
          editingId={null}
          achievementsEnabled
          onSave={(expense) => setExpenses((current) => [...current.filter((item) => item.id !== expense.id), expense])}
          onDelete={(id) => setExpenses((current) => current.filter((item) => item.id !== id))}
        />
      ) : null}
      {screen === "car" ? (
        <CarManager
          year={MARKETING_YEAR}
          expenses={expenses}
          carMethod={carMethod}
          logbook={logbook}
          onCarMethod={setCarMethod}
          onLogbook={setLogbook}
          achievementsEnabled
          uiTheme={theme}
          tripPresets={presets}
          onTripPresets={setPresets}
          onSave={(expense) => setExpenses((current) => [...current.filter((item) => item.id !== expense.id), expense])}
          onDelete={(id) => setExpenses((current) => current.filter((item) => item.id !== id))}
          editingId={null}
        />
      ) : null}
      {screen === "assets" ? (
        <AssetManager
          year={MARKETING_YEAR}
          assets={assets}
          expenses={expenses}
          carMethod={carMethod}
          logbook={logbook}
          achievementsEnabled
          uiTheme={theme}
          onSave={(asset) => setAssets((current) => [...current.filter((item) => item.id !== asset.id), asset])}
          onDelete={(id) => setAssets((current) => current.filter((item) => item.id !== id))}
        />
      ) : null}
    </MarketingPreviewShell>
  );
}
