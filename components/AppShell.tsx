"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { DISCLAIMER } from "@/lib/ato-rules";
import { visibleFinancialYears, workDaysOrDefault } from "@/lib/dates";
import { isAustralianState } from "@/lib/holidays";
import { auditReadiness, BADGES, evaluateBadges } from "@/lib/achievements";
import { buildSummary } from "@/lib/summary";
import { useDisplay } from "@/hooks/useDisplay";
import { startAccountSync, stopAccountSync, useTaxStore } from "@/hooks/useTaxStore";
import type { YearId } from "@/lib/types";
import { AdminHeaderButton } from "@/components/AdminHeaderButton";
import { AchievementToast } from "@/components/AchievementToast";
import { AchievementsDrawer } from "@/components/AchievementsDrawer";
import { AccountModal } from "@/components/AccountModal";
import { DeleteAccountModal } from "@/components/DeleteAccountModal";
import { AuthScreen } from "@/components/AuthScreen";
import { AssetManager } from "@/components/AssetManager";
import { BackupModal } from "@/components/BackupModal";
import { BootSplash, useBootSplash } from "@/components/BootSplash";
import { BrandLogo } from "@/components/BrandLogo";
import { CalendarView } from "@/components/CalendarView";
import { Dashboard } from "@/components/Dashboard";
import { DayLogModal } from "@/components/DayLogModal";
import { DisplayApplier } from "@/components/DisplayApplier";
import { CarManager } from "@/components/CarManager";
import { ExpenseManager } from "@/components/ExpenseManager";
import { ChangelogBell } from "@/components/ChangelogBell";
import { LegalLinks } from "@/components/LegalLinks";
import { MenuButton, MenuDrawer } from "@/components/MenuDrawer";
import { RentalManager } from "@/components/RentalManager";
import { HolidayPrompt } from "@/components/HolidayPrompt";
import { NamePrompt } from "@/components/NamePrompt";
import { RentalsPrompt } from "@/components/RentalsPrompt";
import { cx } from "@/components/ui";
import { SECTIONS, type SectionId } from "@/lib/sections";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { signOutAccount } from "@/lib/account";
import { namePromptAnswered } from "@/lib/accountName";
import { getVaultKey, markPasswordRecovery, passwordRecoveryPending, recoveryHoldActive, setVaultKey, subscribeVault } from "@/lib/vaultSession";

type Tab = SectionId;
type Overlay = { type: "none" } | { type: "backup" } | { type: "menu" } | { type: "account" } | { type: "delete" } | { type: "achievements" } | { type: "day"; date: string };

const BASE_TABS: Tab[] = ["dashboard", "calendar", "expenses", "car", "assets"];

export function AppShell({ changelogVersion = null }: { changelogVersion?: string | null }) {
  const router = useRouter();
  const store = useTaxStore();
  const display = useDisplay();
  const [tab, setTab] = useState<Tab>("dashboard");
  const [overlay, setOverlay] = useState<Overlay>({ type: "none" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftDate, setDraftDate] = useState<string | null>(null);
  const [formToken, setFormToken] = useState(0);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [held, setHeld] = useState(false);
  const [toastBadges, setToastBadges] = useState<Array<{ id: string; label: string; file: string }> | null>(null);
  const [asOf, setAsOf] = useState<string | null>(null);
  const [syncReady, setSyncReady] = useState(false);
  const [namePromptDone, setNamePromptDone] = useState(true);
  const seenBadges = useRef<{ year: string; ids: Set<string> } | null>(null);
  useEffect(() => {
    setAsOf(new Date().toISOString().slice(0, 10));
  }, []);

  const summary = useMemo(() => {
    if (!store.ready) return null;
    return buildSummary(store.year, store.yearData, {
      rentals: store.state.settings.rentalProperties === true,
      properties: store.state.properties ?? [],
      assets: store.state.assets ?? [],
    });
  }, [store]);
  const rentalsOn = store.ready && store.state.settings.rentalProperties === true;
  const wfhMethod = store.ready && store.yearData.wfhMethod === "actual" ? "actual" : "fixed";
  const yearWfhDays = store.ready ? Object.values(store.yearData.dayLogs).filter((log) => log.mode === "wfh").length : 0;
  const workDays = workDaysOrDefault(store.ready ? store.state.settings.workDays : undefined);
  const holidayState = store.ready && isAustralianState(store.state.settings.holidayState) ? store.state.settings.holidayState : "QLD";
  const localHolidays = store.ready ? (store.state.settings.localHolidays ?? []) : [];
  const dismissedHolidays = store.ready ? (store.state.settings.dismissedHolidays ?? []) : [];
  const holidayPromptDone = store.ready && store.state.settings.holidayPromptSeen === true;
  const achievementsOn = store.ready && store.state.settings.gamificationEnabled !== false;
  const badges = useMemo(() => {
    if (!store.ready) return [];
    return evaluateBadges({ year: store.year, data: store.yearData, assets: store.state.assets ?? [], asOf: asOf ?? store.year.end });
  }, [store, asOf]);
  const audit = useMemo(() => {
    if (!store.ready) return { needed: 0, shielded: 0, percent: 100 };
    return auditReadiness({ year: store.year, data: store.yearData, assets: store.state.assets ?? [], asOf: asOf ?? store.year.end });
  }, [store, asOf]);
  const yearId = store.ready ? store.year.id : "";
  const unlockedKey = badges.filter((badge) => badge.unlocked).map((badge) => badge.id).join(",");
  useEffect(() => {
    if (!store.ready || !achievementsOn || !asOf) {
      seenBadges.current = null;
      setToastBadges(null);
      return;
    }
    const unlockedIds = unlockedKey ? unlockedKey.split(",") : [];
    if (!seenBadges.current || seenBadges.current.year !== yearId) {
      seenBadges.current = { year: yearId, ids: new Set(unlockedIds) };
      return;
    }
    const fresh = unlockedIds.flatMap((id) => {
      if (seenBadges.current?.ids.has(id)) return [];
      const badge = BADGES.find((item) => item.id === id);
      return badge ? [{ id: badge.id, label: badge.label, file: badge.file }] : [];
    });
    for (const id of unlockedIds) seenBadges.current.ids.add(id);
    if (fresh.length > 0) setToastBadges(fresh);
  }, [achievementsOn, asOf, store.ready, unlockedKey, yearId]);
  useEffect(() => {
    if (!rentalsOn && tab === "rentals") setTab("dashboard");
  }, [rentalsOn, tab]);
  const tabs: Tab[] = rentalsOn ? [...BASE_TABS, "rentals"] : BASE_TABS;

  useEffect(() => {
    const sync = () => {
      setUnlocked(getVaultKey() !== null);
      setHeld(recoveryHoldActive() || passwordRecoveryPending());
    };
    sync();
    return subscribeVault(sync);
  }, []);

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => {
      setSessionEmail(data.session?.user.email ?? null);
      setAuthReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      setSessionEmail(session?.user.email ?? null);
      if (event === "SIGNED_OUT") setVaultKey(null);
      if (event === "PASSWORD_RECOVERY") markPasswordRecovery();
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const entered = supabaseConfigured && authReady && Boolean(sessionEmail) && unlocked && !held;
  const recordsReady = Boolean(store.ready && summary);
  const splash = useBootSplash(recordsReady);
  useEffect(() => {
    if (!entered || !supabase) {
      stopAccountSync();
      return;
    }
    let cancel = false;
    void (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (cancel || error || !data.user) return;
      await startAccountSync(data.user.id);
      if (!cancel) {
        setNamePromptDone(namePromptAnswered(data.user.user_metadata));
        setSyncReady(true);
      }
    })();
    return () => {
      cancel = true;
      stopAccountSync();
    };
  }, [entered]);
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);
  if (splash !== "gone") {
    return (
      <>
        <DisplayApplier theme={display.theme} textScale={display.textScale} uiTheme={display.uiTheme} />
        <BootSplash leaving={splash === "leave"} />
      </>
    );
  }

  if (!store.ready || !entered || !summary) {
    return (
      <>
        <DisplayApplier theme={display.theme} textScale={display.textScale} uiTheme={display.uiTheme} />
        <AuthScreen />
      </>
    );
  }

  const logs = store.yearData.dayLogs;
  const expenses = store.yearData.expenses;

  function openTab(next: Tab) {
    setTab(next);
    setOverlay({ type: "none" });
  }

  return (
    <div className="flex min-h-full flex-col">
      <DisplayApplier theme={display.theme} textScale={display.textScale} uiTheme={display.uiTheme} />
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-mint focus:px-4 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-line/80 bg-ink/80 backdrop-blur-xl">
        <div className="mx-auto flex min-h-[4.5rem] w-full max-w-6xl items-center gap-1.5 px-2 py-2 sm:gap-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <h1 className="sr-only">DeductaRoo, Australian Tax Deduction Log</h1>
            <BrandLogo />
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <label className="sr-only" htmlFor="income-year">
              Income year
            </label>
            <select
              id="income-year"
              className="year-select min-h-10 w-auto rounded-xl border border-line bg-panel shadow-sm sm:hidden"
              value={store.year.id}
              onChange={(event) => store.setYear(event.target.value as YearId)}
            >
              {visibleFinancialYears().map((year) => (
                <option key={year.id} value={year.id}>
                  {year.id.slice(2, 4)}–{year.id.slice(5)}
                </option>
              ))}
            </select>
            <select
              className="hidden min-h-10 rounded-xl border border-line bg-panel px-3 text-sm shadow-sm sm:block"
              aria-label="Income year"
              value={store.year.id}
              onChange={(event) => store.setYear(event.target.value as YearId)}
            >
              {visibleFinancialYears().map((year) => (
                <option key={year.id} value={year.id}>
                  {year.label}
                </option>
              ))}
            </select>
            <AdminHeaderButton email={sessionEmail} />
            <ChangelogBell version={changelogVersion} />
            <MenuButton onClick={() => setOverlay({ type: "menu" })} />
            <button
              type="button"
              onClick={() => void signOutAccount().then(() => router.replace("/login"))}
              className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line bg-panel px-2 py-2 text-xs font-semibold text-fog shadow-sm transition hover:border-rose/40 hover:text-rose sm:px-2.5"
              aria-label="Log off"
            >
              <LogOut className="size-3.5" />
              <span className="hidden sm:inline">Log off</span>
            </button>
          </div>
        </div>
        <p className="mx-auto flex w-full max-w-6xl items-center gap-1.5 px-2 pb-2 text-xs text-fog sm:hidden">
          <ShieldCheck size={14} /> Independent of the ATO
        </p>
        <div className="mx-auto hidden w-full max-w-6xl items-center justify-between gap-3 px-6 pb-3 sm:flex">
          <nav className="flex gap-1 rounded-xl border border-line bg-panel/90 p-1 shadow-sm" aria-label="Sections">
            {tabs.map((id) => {
              const section = SECTIONS[id];
              const Icon = section.icon;
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={cx(
                    "focus-ring inline-flex min-h-10 items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition",
                    active ? section.active : section.idle,
                  )}
                  aria-current={active ? "page" : undefined}
                  onClick={() => openTab(id)}
                >
                  <Icon size={15} className={active ? undefined : section.iconClass} aria-hidden />
                  {section.label}
                </button>
              );
            })}
          </nav>
          <p className="flex items-center gap-1.5 text-xs text-fog">
            <ShieldCheck size={14} /> Independent of the ATO
          </p>
        </div>
      </header>

      {store.notice ? (
        <p className="mx-auto mt-4 w-full max-w-6xl px-4 sm:px-6">
          <span className="block rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-sm text-gold">
          {store.notice}{" "}
          <button type="button" className="underline" onClick={store.dismissNotice}>
            Dismiss
          </button>
          </span>
        </p>
      ) : null}

      <main id="content" data-section={tab} className="mx-auto mt-6 w-full max-w-6xl flex-1 px-4 sm:px-6">
        {tab === "dashboard" ? (
          <Dashboard
            year={store.year}
            summary={summary}
            logs={Object.values(logs)}
            expenses={expenses}
            achievementsEnabled={achievementsOn}
            auditPercent={audit.percent}
            auditDetail={audit.needed === 0 ? "Nothing claimed yet needs a receipt." : `${audit.shielded} of ${audit.needed} claimed items that need a receipt have one.`}
            onOpenDay={(date) => setOverlay({ type: "day", date })}
            onEditExpense={(id) => {
              const expense = expenses.find((item) => item.id === id);
              setDraftDate(null);
              setEditingId(id);
              setFormToken((token) => token + 1);
              openTab(expense?.category === "car" ? "car" : "expenses");
            }}
            onBrowse={openTab}
          />
        ) : null}
        {tab === "calendar" ? (
          <CalendarView
            year={store.year}
            logs={logs}
            streakLogs={Object.values(store.state.years).flatMap((item) => Object.values(item.dayLogs))}
            expenses={expenses}
            wfhMethod={wfhMethod}
            carMethod={store.yearData.carMethod === "logbook" ? "logbook" : "cents"}
            logbook={store.yearData.logbook}
            workDays={workDays}
            holidayState={holidayState}
            localHolidays={localHolidays}
            dismissedHolidays={dismissedHolidays}
            achievementsEnabled={store.state.settings.gamificationEnabled !== false}
            monthlyGoalHours={store.yearData.wfhMonthlyGoalHours}
            defaultHours={store.state.settings.defaultWfhHours}
            onMonthlyGoal={(hours) => store.setWfhMonthlyGoal(store.year.id, hours)}
            onWfhMethod={(method) => store.setWfhMethod(store.year.id, method)}
            onOpenDay={(date) => setOverlay({ type: "day", date })}
            onSaveDay={(log) => store.saveDay(store.year.id, log)}
            onClearDay={(date) => {
              store.clearDay(store.year.id, date);
              store.clearLocalHoliday(date);
            }}
            onMarkLocalHoliday={(date) => store.markLocalHoliday(date)}
            onClearLocalHoliday={(date) => store.clearLocalHoliday(date)}
          />
        ) : null}
        {tab === "expenses" ? (
          <ExpenseManager
            key={`${store.year.id}:${formToken}`}
            year={store.year}
            wfhMethod={wfhMethod}
            expenses={expenses}
            assets={store.state.assets ?? []}
            draftDate={draftDate}
            editingId={editingId}
            carMethod={store.yearData.carMethod === "logbook" ? "logbook" : "cents"}
            logbook={store.yearData.logbook}
            achievementsEnabled={store.state.settings.gamificationEnabled !== false}
            onSave={(expense) => store.saveExpense(store.year.id, expense)}
            onDelete={(id) => store.deleteExpense(store.year.id, id)}
            onDismiss={() => {
              setEditingId(null);
              setDraftDate(null);
            }}
          />
        ) : null}
        {tab === "car" ? (
          <CarManager
            key={`${store.year.id}:${formToken}`}
            year={store.year}
            expenses={expenses}
            carMethod={store.yearData.carMethod === "logbook" ? "logbook" : "cents"}
            logbook={store.yearData.logbook}
            onCarMethod={(method) => store.setCarMethod(store.year.id, method)}
            onLogbook={(logbook) => store.setCarLogbook(store.year.id, logbook)}
            achievementsEnabled={store.state.settings.gamificationEnabled !== false}
            uiTheme={display.uiTheme}
            tripPresets={store.state.settings.tripPresets ?? []}
            onTripPresets={store.setTripPresets}
            onSave={(expense) => store.saveExpense(store.year.id, expense)}
            onDelete={(id) => store.deleteExpense(store.year.id, id)}
            editingId={editingId}
            onDismiss={() => {
              setEditingId(null);
              setDraftDate(null);
            }}
          />
        ) : null}
        {tab === "assets" ? (
          <AssetManager
            year={store.year}
            assets={store.state.assets ?? []}
            expenses={expenses}
            carMethod={store.yearData.carMethod === "logbook" ? "logbook" : "cents"}
            logbook={store.yearData.logbook}
            achievementsEnabled={store.state.settings.gamificationEnabled !== false}
            uiTheme={display.uiTheme}
            onSave={store.saveAsset}
            onDelete={store.deleteAsset}
          />
        ) : null}
        {tab === "rentals" && rentalsOn ? (
          <RentalManager
            key={store.year.id}
            year={store.year}
            properties={store.state.properties ?? []}
            expenses={store.yearData.rentalExpenses ?? []}
            onAddProperty={store.addProperty}
            onRenameProperty={store.renameProperty}
            onRemoveProperty={store.removeProperty}
            onSave={(expense) => store.saveRentalExpense(store.year.id, expense)}
            onDelete={(id) => store.deleteRentalExpense(store.year.id, id)}
          />
        ) : null}
      </main>

      <footer className="mx-auto mt-10 w-full max-w-6xl px-4 pb-28 sm:px-6 lg:pb-12">
        <div className="rounded-2xl border border-line/80 bg-panel/70 px-4 py-3">
          <p className="text-xs leading-5 text-fog">{DISCLAIMER}</p>
          <LegalLinks className="mt-3" />
        </div>
      </footer>

      <nav className="taxtrack-tabbar pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-ink/90 backdrop-blur-xl sm:hidden" aria-label="Sections">
        <div className="mx-auto flex max-w-lg items-stretch justify-between gap-1 px-2">
          {tabs.map((id) => {
            const section = SECTIONS[id];
            const Icon = section.icon;
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                className={cx(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 transition",
                  active ? section.active : "border-transparent text-fog",
                )}
                aria-current={active ? "page" : undefined}
                onClick={() => openTab(id)}
              >
                <Icon size={18} className={cx("shrink-0", active ? undefined : section.iconClass)} aria-hidden />
                <span>{section.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {overlay.type === "menu" ? (
        <MenuDrawer
          theme={display.theme}
          textScale={display.textScale}
          uiTheme={display.uiTheme}
          onTheme={display.setTheme}
          onTextScale={display.setTextScale}
          onUiTheme={display.setUiTheme}
          onClose={() => setOverlay({ type: "none" })}
          onBackup={() => setOverlay({ type: "backup" })}
          onDeleteAccount={() => setOverlay({ type: "delete" })}
          rentalsEnabled={rentalsOn}
          onRentals={store.setRentalProperties}
          achievementsEnabled={store.state.settings.gamificationEnabled !== false}
          onAchievements={store.setGamificationEnabled}
          onOpenAchievements={() => setOverlay({ type: "achievements" })}
          standardHours={store.state.settings.defaultWfhHours}
          yearLabel={store.year.label}
          yearWfhDays={yearWfhDays}
          onStandardHours={(hours, scope) => store.setStandardHours(store.year.id, hours, scope)}
          workDays={workDays}
          onWorkDays={store.setWorkDays}
          holidayState={holidayState}
          onHolidayState={store.setHolidayState}
        />
      ) : null}
      {overlay.type === "account" ? (
        <AccountModal onClose={() => setOverlay({ type: "none" })} />
      ) : null}
      {overlay.type === "delete" ? <DeleteAccountModal onClose={() => setOverlay({ type: "none" })} /> : null}
      {overlay.type === "backup" ? (
        <BackupModal
          state={store.state}
          notice={store.notice}
          onClose={() => setOverlay({ type: "none" })}
          onReset={() => {
            store.reset();
            setOverlay({ type: "none" });
          }}
          onDismissNotice={store.dismissNotice}
          onDownloaded={(yearId) => store.markBackupDownloaded(yearId, new Date().toISOString().slice(0, 10))}
        />
      ) : null}
      {overlay.type === "achievements" && achievementsOn ? (
        <AchievementsDrawer badges={badges} uiTheme={display.uiTheme} yearLabel={store.year.label} onClose={() => setOverlay({ type: "none" })} />
      ) : null}
      {syncReady && !namePromptDone ? <NamePrompt onDone={() => setNamePromptDone(true)} /> : null}
      {syncReady && namePromptDone && !holidayPromptDone ? <HolidayPrompt onChoose={store.answerHolidayPrompt} /> : null}
      {syncReady && namePromptDone && holidayPromptDone && store.state.settings.rentalsPromptSeen === false ? <RentalsPrompt onChoose={store.answerRentalsPrompt} /> : null}
      {toastBadges && achievementsOn && namePromptDone && holidayPromptDone && store.state.settings.rentalsPromptSeen !== false ? <AchievementToast badges={toastBadges} uiTheme={display.uiTheme} onDone={() => setToastBadges(null)} /> : null}
      {overlay.type === "day" ? (
        <DayLogModal
          key={overlay.date}
          date={overlay.date}
          existing={logs[overlay.date]}
          expenses={expenses.filter((expense) => expense.date === overlay.date)}
          defaultHours={store.state.settings.defaultWfhHours}
          wfhMethod={wfhMethod}
          workDays={workDays}
          holidayState={holidayState}
          localHoliday={localHolidays.includes(overlay.date)}
          holidayDismissed={dismissedHolidays.includes(overlay.date)}
          onMarkLocalHoliday={() => {
            store.markLocalHoliday(overlay.date);
            setOverlay({ type: "none" });
          }}
          onClearLocalHoliday={() => {
            store.clearLocalHoliday(overlay.date);
            setOverlay({ type: "none" });
          }}
          onDismissHoliday={() => {
            store.dismissHoliday(overlay.date);
            setOverlay({ type: "none" });
          }}
          onRestoreHoliday={() => {
            store.restoreHoliday(overlay.date);
            setOverlay({ type: "none" });
          }}
          onClose={() => setOverlay({ type: "none" })}
          onSave={(log) => {
            store.saveDay(store.year.id, log);
            setOverlay({ type: "none" });
          }}
          onClear={() => {
            store.clearDay(store.year.id, overlay.date);
            setOverlay({ type: "none" });
          }}
          onAddExpense={() => {
            setEditingId(null);
            setDraftDate(overlay.date);
            setFormToken((token) => token + 1);
            setTab("expenses");
            setOverlay({ type: "none" });
          }}
        />
      ) : null}
    </div>
  );
}

