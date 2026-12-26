"use client";

import { useState } from "react";
import { Car, ChevronDown, CircleHelp } from "lucide-react";
import type { FinancialYear } from "@/lib/ato-rules";
import { carClaims, carCostLabel, formatKilometres, isCarCost, logbookCostClaims, summariseLogbook, vehicleName } from "@/lib/car";
import { formatMonth, isRealIsoDate, isWithin } from "@/lib/dates";
import { expenseNeedsReceipt } from "@/lib/achievements";
import { expenseClaimCents } from "@/lib/calculations";
import { formatCents, toCents } from "@/lib/money";
import type { CarLogbook, CarMethod, Expense, TripPreset } from "@/lib/types";
import type { UiTheme } from "@/lib/display";
import { MileageHero } from "@/components/MileageHero";
import { ShieldPill } from "@/components/ShieldPill";
import { buttonClass, cx, Field, inputClass, Modal, Panel, TextBox } from "@/components/ui";

export function CarManager({
  year,
  expenses,
  carMethod,
  logbook,
  onCarMethod,
  onLogbook,
  achievementsEnabled,
  uiTheme,
  tripPresets,
  onTripPresets,
  onSave,
  onDelete,
  editingId,
  onDismiss,
}: {
  year: FinancialYear;
  expenses: Expense[];
  carMethod: CarMethod;
  logbook: CarLogbook | undefined;
  onCarMethod: (method: CarMethod) => void;
  onLogbook: (logbook: CarLogbook) => void;
  achievementsEnabled: boolean;
  uiTheme: UiTheme;
  tripPresets: readonly TripPreset[];
  onTripPresets: (presets: TripPreset[]) => void;
  onSave: (expense: Expense) => void;
  onDelete: (id: string) => void;
  editingId: string | null;
  onDismiss?: () => void;
}) {
  const editingExpense = editingId ? expenses.find((item) => item.id === editingId && item.category === "car") : undefined;
  const [carEdit, setCarEdit] = useState<Expense | null>(editingExpense ?? null);
  const [query, setQuery] = useState("");
  const [openMonths, setOpenMonths] = useState<Set<string> | null>(null);
  const [logbookStart, setLogbookStart] = useState(logbook?.started ?? "");
  const [logbookOpening, setLogbookOpening] = useState(logbook ? String(logbook.openingKilometres) : "");
  const [logbookClosing, setLogbookClosing] = useState(logbook?.closingKilometres == null ? "" : String(logbook.closingKilometres));
  const [logbookError, setLogbookError] = useState<string | null>(null);
  const [carHelp, setCarHelp] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  const tripClaims =
    carMethod === "logbook" ? logbookCostClaims(expenses, summariseLogbook(expenses, logbook, today)) : carClaims(expenses, year.carCentsPerKm);
  const logbookSummary = carMethod === "logbook" ? summariseLogbook(expenses, logbook, today) : null;
  const carRecords = expenses.filter((expense) => expense.category === "car");
  const visible = carRecords
    .filter((expense) => {
      const haystack = `${expense.description} ${expense.notes} ${expense.vehicle ?? ""} ${expense.tripFrom ?? ""} ${expense.tripTo ?? ""}`.toLowerCase();
      return haystack.includes(query.trim().toLowerCase());
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description));
  const searching = query.trim().length > 0;
  const months = new Map<string, Expense[]>();
  for (const expense of visible) {
    const key = expense.date.slice(0, 7);
    const list = months.get(key) ?? [];
    list.push(expense);
    months.set(key, list);
  }
  const monthGroups = [...months.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const newestMonth = monthGroups[0]?.[0] ?? "";

  function commitLogbook(next: { start?: string; opening?: string; closing?: string } = {}) {
    const start = (next.start ?? logbookStart).trim();
    const openText = (next.opening ?? logbookOpening).trim();
    const closeText = (next.closing ?? logbookClosing).trim();
    if (!start && !openText && !closeText) {
      setLogbookError(null);
      return;
    }
    if (!isRealIsoDate(start) || !isWithin(start, year.start, year.end)) {
      setLogbookError(`Choose a start date inside the ${year.label} income year.`);
      return;
    }
    const opening = Number(openText);
    if (!openText || !Number.isInteger(opening) || opening < 0 || opening > 2_000_000) {
      setLogbookError("Enter the opening odometer as a whole number.");
      return;
    }
    let closingKilometres: number | null = null;
    if (closeText) {
      const closing = Number(closeText);
      if (!Number.isInteger(closing) || closing <= opening || closing > 2_000_000) {
        setLogbookError("The closing odometer must be higher than the opening reading.");
        return;
      }
      closingKilometres = closing;
    }
    setLogbookError(null);
    onLogbook({ started: start, openingKilometres: opening, closingKilometres });
  }

  function toggleMonth(key: string) {
    setOpenMonths((current) => {
      const base = current ?? new Set(searching ? monthGroups.map(([id]) => id) : newestMonth ? [newestMonth] : []);
      const next = new Set(base);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <Car className="mt-0.5 shrink-0 text-cyan-700 dark:text-cyan-300" size={18} aria-hidden />
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-lg font-semibold tracking-tight">Car</h2>
                <button type="button" className="focus-ring rounded-full p-1 text-fog hover:text-paper" aria-label="How the car methods work" onClick={() => setCarHelp(true)}>
                  <CircleHelp size={16} />
                </button>
              </div>
              <p className="mt-1 max-w-xl text-sm leading-6 text-fog">
                {carMethod === "logbook"
                  ? "Record each work trip, then the fuel and other running costs. The claim is the work-use percentage, after 12 continuous weeks and a closing odometer."
                  : `Work kilometres use ${formatCents(year.carCentsPerKm)} a kilometre, up to 5,000 km for each car. The rate already covers fuel, registration, insurance, servicing, and decline in value.`}
              </p>
            </div>
          </div>
          <div className="grid w-full grid-cols-2 gap-1 rounded-lg border border-line bg-ink p-1 sm:w-72 sm:shrink-0" role="group" aria-label="Car method">
            {(
              [
                ["cents", "Cents per km"],
                ["logbook", "Logbook"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={carMethod === value}
                className={carMethod === value ? "focus-ring w-full rounded-md bg-mint px-3 py-2 text-center text-sm font-semibold text-ink" : "focus-ring w-full rounded-md px-3 py-2 text-center text-sm font-semibold text-fog"}
                onClick={() => onCarMethod(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {carMethod === "logbook" ? (
          <div className="mt-4 border-t border-line pt-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Logbook started">
                <input
                  className={inputClass}
                  type="date"
                  min={year.start}
                  max={year.end}
                  value={logbookStart}
                  onChange={(event) => setLogbookStart(event.target.value)}
                  onBlur={() => commitLogbook()}
                />
              </Field>
              <Field label="Opening odometer">
                <TextBox
                  inputMode="numeric"
                  placeholder="0"
                  value={logbookOpening}
                  onChange={(event) => setLogbookOpening(event.target.value)}
                  onBlur={() => commitLogbook()}
                  onClear={() => {
                    setLogbookOpening("");
                    commitLogbook({ opening: "" });
                  }}
                />
              </Field>
              <Field label="Closing odometer" hint="After 12 weeks.">
                <TextBox
                  inputMode="numeric"
                  placeholder="Later"
                  value={logbookClosing}
                  onChange={(event) => setLogbookClosing(event.target.value)}
                  onBlur={() => commitLogbook()}
                  onClear={() => {
                    setLogbookClosing("");
                    commitLogbook({ closing: "" });
                  }}
                />
              </Field>
            </div>
            {logbookError ? <p className="mt-2 text-sm text-rose">{logbookError}</p> : null}
            {logbookSummary ? <p className="mt-2 text-sm text-fog">{logbookSummary.note}</p> : null}
          </div>
        ) : null}
      </Panel>
      <MileageHero
        year={year}
        expenses={expenses}
        carMethod={carMethod}
        logbook={logbook}
        achievementsEnabled={achievementsEnabled}
        uiTheme={uiTheme}
        presets={tripPresets}
        onPresets={onTripPresets}
        onSave={onSave}
        onDelete={onDelete}
        editing={carEdit}
        onEditingDone={() => {
          setCarEdit(null);
          onDismiss?.();
        }}
      />
      <div className="space-y-3">
        {carRecords.length > 0 ? (
          <TextBox
            placeholder="Search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpenMonths(null);
            }}
          />
        ) : null}
        {visible.length === 0 ? (
          <Panel>
            <p className="text-sm text-fog">{carRecords.length === 0 ? "No car trips yet." : "Nothing matches that search."}</p>
          </Panel>
        ) : (
          monthGroups.map(([key, items]) => {
            const [yearText, monthText] = key.split("-");
            const label = formatMonth(Number(yearText), Number(monthText) - 1);
            const cents = items.reduce((sum, expense) => sum + (tripClaims.get(expense.id) ?? 0), 0);
            const open = openMonths ? openMonths.has(key) : searching || key === newestMonth;
            return (
              <section key={key} className="panel overflow-hidden rounded-2xl">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  aria-expanded={open}
                  onClick={() => toggleMonth(key)}
                >
                  <span className="text-sm font-semibold">{label}</span>
                  <span className="flex items-center gap-2 text-xs text-fog">
                    {items.length} · <span className="dr-figure">{formatCents(cents)}</span>
                    <ChevronDown size={16} className={cx("shrink-0 transition", open && "rotate-180")} aria-hidden />
                  </span>
                </button>
                {open ? (
                  <ul className="border-t border-line">
                    {items.map((expense) => {
                      const claimCents = tripClaims.get(expense.id) ?? 0;
                      return (
                        <li key={expense.id} className="border-b border-line last:border-b-0">
                          <button type="button" className="w-full px-4 py-2.5 text-left" onClick={() => setCarEdit(expense)}>
                            <span className="flex items-center gap-2">
                              <p className="text-sm font-semibold">{expense.description}</p>
                              {achievementsEnabled && expenseNeedsReceipt(expense, expenseClaimCents(expense, tripClaims, "fixed"), "fixed", carMethod) ? (
                                <ShieldPill shielded={Boolean(expense.receiptId)} />
                              ) : null}
                            </span>
                            <p className="mt-0.5 text-xs text-fog">{carLine(expense, claimCents, carMethod)}</p>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </section>
            );
          })
        )}
      </div>
      {carHelp ? (
        <Modal title="Car methods" onClose={() => setCarHelp(false)}>
          <div className="space-y-4 text-sm leading-6">
            <div>
              <p className="font-semibold">Cents per kilometre</p>
              <p className="mt-1 text-fog">
                Enter the work kilometres. DeductaRoo multiplies them by this year’s rate, {formatCents(year.carCentsPerKm)} a kilometre, and stops at 5,000 km for each car. That rate already covers fuel, registration, insurance, servicing, and the car’s decline in value. Do not add those receipts.
              </p>
            </div>
            <div>
              <p className="font-semibold">Logbook</p>
              <p className="mt-1 text-fog">
                Keep a log for 12 continuous weeks. Record the odometer at the start, each work trip, and the odometer at the end. Work use is the work kilometres divided by all the kilometres in those weeks.
              </p>
              <p className="mt-2 text-fog">
                Example: the odometer goes from 10,000 to 11,000. That is 1,000 km. The work trips add up to 600 km. Work use is 60%.
              </p>
              <p className="mt-2 text-fog">
                Then add the year’s car bills, such as fuel, registration, insurance, and servicing. The claim is 60% of those bills. A $200 fuel receipt becomes $120. The trips themselves do not add dollars.
              </p>
              <p className="mt-2 text-fog">
                Mark the car under Assets and decline in value uses the same 60%. The claim stays out until the 12 weeks and the closing odometer are both filled in.
              </p>
            </div>
            <a className="inline-flex text-sm font-semibold text-mint" href="/faq#car-kilometres">
              Read more in Help
            </a>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}

function carLine(expense: Expense, claimCents: number, method: CarMethod): string {
  const date = expense.date.split("-").reverse().join("/");
  if (isCarCost(expense)) {
    const status = method === "logbook" ? (claimCents > 0 ? formatCents(claimCents) : "Waiting on the logbook") : "In the rate";
    return `${date} · ${formatCents(toCents(expense.amount))} · ${carCostLabel(expense.carCost)} · ${status}`;
  }
  const times = expense.tripTimes && expense.tripTimes > 1 ? ` · ${expense.tripTimes} times` : "";
  const route = expense.tripFrom && expense.tripTo ? `${expense.tripFrom} to ${expense.tripTo} · ` : "";
  if (method === "logbook") return `${date} · ${route}${formatKilometres(expense.kilometres ?? 0)} km${times} · Logbook trip`;
  return `${date} · ${formatKilometres(expense.kilometres ?? 0)} km · ${vehicleName(expense.vehicle)} · ${claimCents <= 0 ? "Over 5,000 km" : formatCents(claimCents)}`;
}
