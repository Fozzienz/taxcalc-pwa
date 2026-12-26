"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, Paperclip } from "lucide-react";
import { monthWfhHours, wfhClaimDollars, wfhWeekStreak } from "@/lib/achievements";
import { calendarCells, formatLongDate, formatMonth, initialMonth, isUsualWorkDay, monthsOf, toIsoDate, WEEKDAYS } from "@/lib/dates";
import { holidayForDay, holidayStateLabel, type AustralianState } from "@/lib/holidays";
import { formatCents, formatHours, formatWholeDollars } from "@/lib/money";
import { modeById, type CarLogbook, type CarMethod, type DayLog, type Expense, type WfhMethod } from "@/lib/types";
import type { FinancialYear } from "@/lib/ato-rules";
import { CalendarMobile } from "@/components/CalendarMobile";
import { buttonClass, cx, Field, Modal, Panel, TextBox } from "@/components/ui";

export function CalendarView({
  year,
  logs,
  streakLogs,
  expenses,
  wfhMethod,
  carMethod,
  logbook,
  workDays,
  holidayState,
  localHolidays = [],
  dismissedHolidays = [],
  achievementsEnabled,
  monthlyGoalHours,
  defaultHours,
  onMonthlyGoal,
  onWfhMethod,
  onOpenDay,
  onSaveDay,
  onClearDay,
  onMarkLocalHoliday,
  onClearLocalHoliday,
}: {
  year: FinancialYear;
  logs: Record<string, DayLog>;
  streakLogs: readonly DayLog[];
  expenses: Expense[];
  wfhMethod: WfhMethod;
  carMethod: CarMethod;
  logbook: CarLogbook | undefined;
  workDays: readonly number[];
  holidayState: AustralianState;
  localHolidays?: readonly string[];
  dismissedHolidays?: readonly string[];
  achievementsEnabled: boolean;
  monthlyGoalHours: number | undefined;
  defaultHours: number;
  onMonthlyGoal: (hours: number | null) => void;
  onWfhMethod: (method: WfhMethod) => void;
  onOpenDay: (date: string) => void;
  onSaveDay: (log: DayLog) => void;
  onClearDay: (date: string) => void;
  onMarkLocalHoliday?: (date: string) => void;
  onClearLocalHoliday?: (date: string) => void;
}) {
  const months = monthsOf(year.start, year.end);
  const [seenYear, setSeenYear] = useState(year.id);
  const [cursor, setCursor] = useState(() => initialMonth(year, Object.keys(logs)));
  const [goalDraft, setGoalDraft] = useState(monthlyGoalHours == null ? "" : String(monthlyGoalHours));
  const [goalError, setGoalError] = useState<string | null>(null);
  const [wfhHelp, setWfhHelp] = useState(false);
  const [selectedDay, setSelectedDay] = useState(() => {
    const today = toIsoDate(new Date());
    return today >= year.start && today <= year.end ? today : year.start;
  });
  if (seenYear !== year.id) {
    setSeenYear(year.id);
    setCursor(initialMonth(year, Object.keys(logs)));
    setGoalDraft(monthlyGoalHours == null ? "" : String(monthlyGoalHours));
    setGoalError(null);
    const today = toIsoDate(new Date());
    setSelectedDay(today >= year.start && today <= year.end ? today : year.start);
  }

  const index = months.findIndex((item) => item.year === cursor.year && item.month === cursor.month);
  const safeIndex = index >= 0 ? index : 0;
  const current = months[safeIndex];
  const cells = calendarCells(current.year, current.month);
  const prefix = `${current.year}-${String(current.month + 1).padStart(2, "0")}`;
  const monthLogs = Object.values(logs).filter((log) => log.date.startsWith(prefix));
  const wfhTenths = monthLogs.reduce((total, log) => (log.mode === "wfh" ? total + Math.round(log.hours * 10) : total), 0);
  const expensesByDate = new Map<string, number>();
  for (const expense of expenses) {
    if (!expense.date.startsWith(prefix)) continue;
    expensesByDate.set(expense.date, (expensesByDate.get(expense.date) ?? 0) + 1);
  }
  const holidayMarks = { localHolidays, dismissedHolidays };
  const holidayCount = cells.filter((cell) => cell && holidayForDay(cell.iso, holidayState, holidayMarks)).length;
  const stateName = holidayStateLabel(holidayState);
  const today = toIsoDate(new Date());
  const asOf = today < year.start ? year.start : today > year.end ? year.end : today;
  const streak = wfhWeekStreak({
    logs: streakLogs,
    asOf,
    workDays,
    holidayState,
    localHolidays,
    dismissedHolidays,
    earliest: year.start > "2025-07-01" ? "2025-07-01" : year.start,
  });
  const claim = wfhClaimDollars({
    year,
    dayLogs: Object.values(logs),
    expenses,
    wfhMethod,
    carMethod,
    logbook,
  });
  const monthHours = monthWfhHours(Object.values(logs), current.year, current.month);
  const monthWfhDays = monthLogs.filter((log) => log.mode === "wfh" && log.hours > 0).length;
  const goalPercent = monthlyGoalHours ? Math.max(0, Math.min(100, (monthHours / monthlyGoalHours) * 100)) : 0;
  const selectedInMonth = selectedDay.startsWith(prefix) ? selectedDay : `${prefix}-01`;

  function saveGoal() {
    const text = goalDraft.trim();
    if (!text) {
      onMonthlyGoal(null);
      setGoalError(null);
      return;
    }
    const hours = Number(text);
    if (!Number.isFinite(hours) || hours < 0.1 || hours > 200 || Math.abs(hours * 10 - Math.round(hours * 10)) > 1e-6) {
      setGoalError("Use hours from 0.1 to 200, in tenths.");
      return;
    }
    onMonthlyGoal(Math.round(hours * 10) / 10);
    setGoalError(null);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Hours diary</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-fog">
            {wfhMethod === "actual"
              ? "Log the hours you actually worked. They are the record for this year. The claim comes from the work share of your bills."
              : "Log the hours you actually worked. The fixed-rate claim uses these working-from-home days, not an estimate."}
          </p>
        </div>
        <p className="font-mono text-sm text-emerald-700 dark:text-emerald-300">
          {formatHours(wfhTenths / 10)} h from home this month
        </p>
      </div>

      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-sm font-semibold">Working from home</p>
              <button type="button" className="focus-ring rounded-full p-1 text-fog hover:text-paper" aria-label="How the working from home methods work" onClick={() => setWfhHelp(true)}>
                <CircleHelp size={16} />
              </button>
            </div>
            <p className="mt-1 max-w-xl text-xs leading-5 text-fog">
              {wfhMethod === "actual"
                ? "Hours stay as a record. Claim the work share of energy, phone, internet, and stationery on Expenses, instead of 70 cents an hour."
                : "Hours on this calendar use the 70 cent rate. Energy, phone, internet, and stationery stay out of the claim."}
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-line bg-ink p-1 sm:w-72 sm:shrink-0" role="group" aria-label="Working from home method">
            {(
              [
                ["fixed", "Fixed rate"],
                ["actual", "Actual costs"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={wfhMethod === value}
                className={wfhMethod === value ? "focus-ring w-full rounded-md bg-mint px-3 py-2 text-center text-sm font-semibold text-ink" : "focus-ring w-full rounded-md px-3 py-2 text-center text-sm font-semibold text-fog"}
                onClick={() => onWfhMethod(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </Panel>

      <Panel>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-fog">Hours this year</p>
            <p className="mt-1 font-mono text-2xl font-semibold">{formatHours(claim.hours)}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-fog">{wfhMethod === "actual" ? "Running-cost claim" : "Fixed-rate claim"}</p>
            <p className="mt-1 font-mono text-2xl font-semibold">{formatWholeDollars(claim.dollars)}</p>
          </div>
          {achievementsEnabled ? (
            <div>
              <p className="text-xs uppercase tracking-wide text-fog">Weekly streak</p>
              <p className="mt-1 font-mono text-2xl font-semibold">{streak}</p>
              <p className="mt-1 text-xs leading-5 text-fog">
                {streak === 1 ? "1 week with working from home." : `${streak} weeks with working from home.`} This week does not break it. Leave and public holidays are skipped.
              </p>
            </div>
          ) : (
            <div>
              <p className="text-xs uppercase tracking-wide text-fog">This month</p>
              <p className="mt-1 font-mono text-2xl font-semibold">{formatHours(monthHours)} h</p>
            </div>
          )}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:max-w-xs sm:flex-1">
              <Field label="Monthly hours goal" hint="Off until you set it.">
                <TextBox inputMode="decimal" placeholder="Off" value={goalDraft} onChange={(event) => setGoalDraft(event.target.value)} onClear={() => { setGoalDraft(""); onMonthlyGoal(null); setGoalError(null); }} />
              </Field>
            </div>
            <button type="button" className={buttonClass.ghost} onClick={saveGoal}>
              Save goal
            </button>
          </div>
          {goalError ? <p className="mt-2 text-sm text-rose">{goalError}</p> : null}
          {monthlyGoalHours ? (
            <div className="mt-3">
              <div className="dr-track h-2 overflow-hidden rounded-full bg-ink">
                <div className="dr-bar h-full rounded-full bg-mint" style={{ width: `${goalPercent}%` }} />
              </div>
              <p className="mt-2 text-xs text-fog">
                {formatHours(monthHours)} of {formatHours(monthlyGoalHours)} hours this month
              </p>
            </div>
          ) : (
            <p className="mt-2 text-xs text-fog">{formatHours(monthHours)} hours logged this month. The goal stays off until you set one.</p>
          )}
        </div>
      </Panel>

      <CalendarMobile
        yearLabel={year.label}
        current={current}
        cells={cells}
        logs={logs}
        workDays={workDays}
        holidayState={holidayState}
        localHolidays={localHolidays}
        dismissedHolidays={dismissedHolidays}
        stateName={stateName}
        holidayCount={holidayCount}
        monthHours={monthHours}
        monthWfhDays={monthWfhDays}
        wfhMethod={wfhMethod}
        centsPerHour={year.wfhCentsPerHour}
        defaultHours={defaultHours}
        selected={selectedInMonth}
        canPrev={safeIndex > 0}
        canNext={safeIndex < months.length - 1}
        onPrev={() => setCursor(months[safeIndex - 1])}
        onNext={() => setCursor(months[safeIndex + 1])}
        onSelect={setSelectedDay}
        onOpenDay={onOpenDay}
        onSaveDay={onSaveDay}
        onClearDay={onClearDay}
        onMarkLocalHoliday={onMarkLocalHoliday}
        onClearLocalHoliday={onClearLocalHoliday}
        dayAria={(iso) => {
          const holiday = holidayForDay(iso, holidayState, holidayMarks);
          const offDay = !isUsualWorkDay(iso, workDays);
          const log = logs[iso];
          const assumedOffice = !log && !offDay && !holiday;
          return dayLabel(iso, log, expensesByDate.get(iso) ?? 0, assumedOffice, offDay, holiday, stateName);
        }}
      />

      <Panel className="hidden md:block">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className={cx(buttonClass.ghost, "min-h-10 px-3")}
              aria-label="Previous month"
              disabled={safeIndex === 0}
              onClick={() => setCursor(months[safeIndex - 1])}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              className={cx(buttonClass.ghost, "min-h-10 px-3")}
              aria-label="Next month"
              disabled={safeIndex === months.length - 1}
              onClick={() => setCursor(months[safeIndex + 1])}
            >
              <ChevronRight size={16} />
            </button>
            <label className="sr-only" htmlFor="month-jump">
              Jump to month
            </label>
            <select
              id="month-jump"
              className="month-select min-h-10 min-w-0 flex-1 rounded-full border border-line bg-ink px-3 text-sm"
              value={`${current.year}-${current.month}`}
              onChange={(event) => {
                const [yearText, monthText] = event.target.value.split("-");
                setCursor({ year: Number(yearText), month: Number(monthText) });
              }}
            >
              {months.map((item) => (
                <option key={`${item.year}-${item.month}`} value={`${item.year}-${item.month}`}>
                  {formatMonth(item.year, item.month)}
                </option>
              ))}
            </select>
          </div>
          <p className="text-sm text-fog">
            {holidayCount === 1 ? "1 public holiday" : `${holidayCount} public holidays`}
          </p>
        </div>

        <ul className="mt-4 flex flex-wrap gap-2 text-[11px] text-fog">
          <Legend swatch="bg-black/30 border border-line" label="Usual day off" />
          <Legend swatch="bg-rose/20 border border-rose/50" label="National holiday" />
          <Legend swatch="bg-gold/20 border border-gold/50" label={`${stateName} holiday`} />
          <Legend swatch="bg-mint/20 border border-mint/50" label="Work from home" />
          <Legend swatch="bg-sky/20 border border-sky/40" label="Office" />
          <Legend swatch="bg-rose/10 border border-rose/30" label="Leave" />
          <Legend swatch="bg-gold/10 border border-gold/30" label="RDO" />
          <Legend swatch="bg-paper/10 border border-line" label="Not working" />
        </ul>
        <p className="mt-3 text-xs leading-5 text-fog">
          A usual work day with nothing logged is an office day. It does not add hours. Days outside your usual week are shaded. Open any day to log what you actually did. Mark Not working for time between jobs. Public holidays for {stateName} stay empty. A local show day is marked by you. The state is set in the menu.
        </p>

        <div className="mt-4 grid grid-cols-7 gap-1">
          {WEEKDAYS.map((day, index) => {
            const weekday = index === 6 ? 0 : index + 1;
            return (
              <div key={day} className={cx("px-1 py-1 text-center text-[11px] uppercase tracking-wide", workDays.includes(weekday) ? "text-paper/80" : "text-fog")}>
                {day}
              </div>
            );
          })}
          {cells.map((cell, index) => {
            if (!cell) return <div key={`empty-${index}`} />;
            const holiday = holidayForDay(cell.iso, holidayState, holidayMarks);
            const offDay = !isUsualWorkDay(cell.iso, workDays);
            const log = logs[cell.iso];
            const assumedOffice = !log && !offDay && !holiday;
            const expenseCount = expensesByDate.get(cell.iso) ?? 0;
            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => onOpenDay(cell.iso)}
                aria-label={dayLabel(cell.iso, log, expenseCount, assumedOffice, offDay, holiday, stateName)}
                className={cx(
                  "focus-ring flex h-[4.5rem] flex-col rounded-xl border p-1 text-left sm:h-28 sm:p-2",
                  holiday
                    ? holiday.scope === "national"
                      ? "border-rose/40 bg-rose/10"
                      : "border-gold/40 bg-gold/10"
                    : offDay
                      ? "border-line bg-paper/5 text-fog"
                      : "border-line bg-panel",
                  cell.iso === todayIso() && "ring-1 ring-mint",
                )}
              >
                <span className="flex items-start justify-between gap-1">
                  <span className="font-mono text-xs sm:text-sm">{cell.day}</span>
                  {holiday ? (
                    <span className={cx("rounded px-1 text-[9px] font-semibold", holiday.scope === "national" ? "text-rose" : "text-gold")}>
                      {holiday.partDay ? "pm" : holiday.local ? "Local" : holiday.scope === "national" ? "AU" : holidayState}
                    </span>
                  ) : null}
                </span>
                {holiday ? <span className="mt-1 hidden truncate text-[10px] leading-4 text-fog sm:block">{holiday.name}</span> : null}
                <span className="mt-auto flex items-center justify-between gap-1">
                  {log ? (
                    <span className={cx("truncate text-[10px] font-medium sm:text-[11px]", modeTone(log.mode))}>
                      <span className="sm:hidden">{modeById(log.mode).short === "Office" ? "Off" : modeById(log.mode).short}</span>
                      <span className="hidden sm:inline">
                        {modeById(log.mode).short}
                        {log.mode === "wfh" ? ` ${formatHours(log.hours)}h` : ""}
                      </span>
                    </span>
                  ) : assumedOffice ? (
                    <span className="truncate text-[10px] font-medium text-fog sm:text-[11px]">
                      <span className="sm:hidden">Off</span>
                      <span className="hidden sm:inline">Office</span>
                    </span>
                  ) : (
                    <span />
                  )}
                  {expenseCount > 0 || log?.receiptMarker ? (
                    <Paperclip size={12} className={expenseCount > 0 ? "text-mint" : "text-gold"} />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </Panel>
      {wfhHelp ? (
        <Modal title="Working from home" onClose={() => setWfhHelp(false)}>
          <div className="space-y-4 text-sm leading-6">
            <p className="text-fog">Use one method for the income year. Do not claim 70 cents an hour and the same power, phone, internet, or stationery bills.</p>
            <div>
              <p className="font-semibold">Fixed rate</p>
              <p className="mt-1 text-fog">
                Log the hours you actually worked from home. DeductaRoo multiplies those hours by {formatCents(year.wfhCentsPerHour)}, then drops the cents. Ten hours is $7.
              </p>
              <p className="mt-2 text-fog">
                That rate already covers electricity and gas, phone, internet, and stationery. Keep at least one of those bills, and leave the bills out of Expenses. A desk, computer, or other asset is still claimed on its own, under Assets.
              </p>
            </div>
            <div>
              <p className="font-semibold">Actual costs</p>
              <p className="mt-1 text-fog">
                The hours on the calendar only show that you worked from home. They do not become dollars. Add each bill under Electricity and gas, Phone, Internet, or Stationery, and set the work share.
              </p>
              <p className="mt-2 text-fog">
                Example: a $420 power bill that was 15% for work becomes $63. Phone, internet, and stationery use the same step. A few weeks of your work calls and data is a common way to choose the phone and internet percentage. Keep each bill.
              </p>
            </div>
            <p className="text-fog">Rent, mortgage interest, and council rates on your own home stay out of both methods.</p>
            <a className="inline-flex text-sm font-semibold text-mint" href="/faq#working-from-home">
              Read more in Help
            </a>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  return (
    <li className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-1">
      <span className={cx("size-2.5 rounded-sm", swatch)} />
      {label}
    </li>
  );
}

function modeTone(mode: DayLog["mode"]): string {
  if (mode === "wfh") return "text-mint";
  if (mode === "office") return "text-sky";
  if (mode === "leave") return "text-rose";
  if (mode === "not-working") return "text-fog";
  return "text-gold";
}

function todayIso(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function dayLabel(iso: string, log: DayLog | undefined, expenseCount: number, assumedOffice: boolean, offDay: boolean, holiday: ReturnType<typeof holidayForDay>, stateName: string): string {
  const parts = [formatLongDate(iso)];
  if (holiday?.local) parts.push("Local public holiday");
  else if (holiday) parts.push(`${holiday.scope === "national" ? "National" : stateName} public holiday, ${holiday.name}`);
  else if (offDay) parts.push("Not a usual work day");
  if (log) {
    parts.push(log.mode === "wfh" ? `${modeById(log.mode).label}, ${formatHours(log.hours)} hours` : modeById(log.mode).label);
  } else if (assumedOffice) {
    parts.push("Treated as an office day");
  }
  if (log?.receiptMarker) parts.push("Receipt flagged");
  if (expenseCount > 0) parts.push(`${expenseCount} expense${expenseCount === 1 ? "" : "s"} logged`);
  return parts.join(". ");
}
