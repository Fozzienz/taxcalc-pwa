import type { FinancialYear } from "@/lib/ato-rules";
import { CAR_KM_CAP, carClaims, formatKilometres, isCarTrip, logbookCostClaims, summariseCar, summariseLogbook, tripTimes, vehicleName } from "@/lib/car";
import { calculateClaims, expenseClaimCents } from "@/lib/calculations";
import { isUsualWorkDay, parseIsoDate, toIsoDate } from "@/lib/dates";
import { assetYearClaim } from "@/lib/depreciation";
import { holidayForDay, type AustralianState, type HolidayMarks } from "@/lib/holidays";
import { wholeDollarsFromCents } from "@/lib/money";
import { buildSummary } from "@/lib/summary";
import { isRunningCost, type CarLogbook, type CarMethod, type DayLog, type DepreciatingAsset, type Expense, type TripPreset, type WfhMethod, type YearData } from "@/lib/types";

export const MILEAGE_MARKS = [500, 1000, 2500, 3000, 5000] as const;
export const WFH_HOUR_MARKS = [50, 100, 250, 500] as const;

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

/** Monday of the week that contains this date. */
export function weekStart(iso: string): string {
  const weekday = parseIsoDate(iso).getDay();
  const back = weekday === 0 ? 6 : weekday - 1;
  return addDays(iso, -back);
}

export function monthWfhHours(logs: readonly DayLog[], year: number, month: number): number {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const tenths = logs.reduce((total, log) => {
    if (log.mode !== "wfh" || log.hours <= 0 || !log.date.startsWith(prefix)) return total;
    return total + Math.round(log.hours * 10);
  }, 0);
  return tenths / 10;
}

export function wfhClaimDollars(input: {
  year: FinancialYear;
  dayLogs: readonly DayLog[];
  expenses: readonly Expense[];
  wfhMethod: WfhMethod;
  carMethod?: CarMethod;
  logbook?: CarLogbook;
}): { hours: number; dollars: number } {
  const figures = calculateClaims({
    centsPerHour: input.year.wfhCentsPerHour,
    carCentsPerKm: input.year.carCentsPerKm,
    dayLogs: input.dayLogs,
    expenses: input.expenses,
    wfhMethod: input.wfhMethod,
    carMethod: input.carMethod,
    logbook: input.logbook,
  });
  const dollars = input.wfhMethod === "actual" ? wholeDollarsFromCents(figures.runningCents) : figures.wfhDollars;
  return { hours: figures.wfhHours, dollars };
}

function weekKind(
  start: string,
  logs: ReadonlyMap<string, DayLog>,
  asOf: string,
  workDays: readonly number[],
  holidayState: AustralianState,
  marks?: HolidayMarks,
): "wfh" | "skip" | "break" {
  let usualDays = 0;
  let quietDays = 0;
  for (let offset = 0; offset < 7; offset += 1) {
    const iso = addDays(start, offset);
    if (iso > asOf) continue;
    const log = logs.get(iso);
    if (log?.mode === "wfh" && log.hours > 0) return "wfh";
    if (!isUsualWorkDay(iso, workDays)) continue;
    usualDays += 1;
    if (holidayForDay(iso, holidayState, marks) || log?.mode === "leave" || log?.mode === "rdo" || log?.mode === "not-working") {
      quietDays += 1;
    }
  }
  if (usualDays === 0 || quietDays === usualDays) return "skip";
  return "break";
}

/**
 * Consecutive weeks with at least one working-from-home day.
 * The current week never breaks the streak. A week of only leave or public holidays is skipped.
 */
export function wfhWeekStreak(input: {
  logs: readonly DayLog[];
  asOf: string;
  workDays: readonly number[];
  holidayState: AustralianState;
  localHolidays?: readonly string[];
  dismissedHolidays?: readonly string[];
  earliest: string;
}): number {
  const logs = new Map(input.logs.map((log) => [log.date, log]));
  let cursor = weekStart(input.asOf);
  let streak = 0;
  let currentWeek = true;
  for (let guard = 0; guard < 120; guard += 1) {
    if (addDays(cursor, 6) < input.earliest) break;
    const kind = weekKind(cursor, logs, input.asOf, input.workDays, input.holidayState, {
      localHolidays: input.localHolidays,
      dismissedHolidays: input.dismissedHolidays,
    });
    if (kind === "wfh") streak += 1;
    else if (!currentWeek && kind === "break") break;
    currentWeek = false;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export function mileageForCar(expenses: readonly Expense[], centsPerKm: number, vehicle: string) {
  const summary = summariseCar(expenses, centsPerKm);
  const name = vehicleName(vehicle);
  const row = summary.vehicles.find((item) => item.vehicle === name);
  const kilometres = row?.kilometres ?? 0;
  const claimKilometres = row?.claimKilometres ?? 0;
  const cents = row?.cents ?? 0;
  return {
    vehicles: summary.vehicles,
    kilometres,
    claimKilometres,
    cents,
    dollars: wholeDollarsFromCents(cents),
    capPercent: Math.max(0, Math.min(100, (Math.min(kilometres, CAR_KM_CAP) / CAR_KM_CAP) * 100)),
  };
}

/** The first kilometre mark this car has not reached, or null once it is at the cap. */
export function nextCheckpoint(kilometres: number): { mark: number; remaining: number } | null {
  const mark = MILEAGE_MARKS.find((item) => kilometres < item);
  if (mark === undefined) return null;
  return { mark, remaining: Math.round((mark - kilometres) * 100) / 100 };
}

export function logbookProgress(expenses: readonly Expense[], logbook: CarLogbook | undefined, asOf: string) {
  const summary = summariseLogbook(expenses, logbook, asOf);
  const weeks = Math.max(0, Math.min(12, summary.weeks));
  return { ...summary, weekPercent: (weeks / 12) * 100 };
}

export function expenseFromTripPreset(
  preset: TripPreset,
  id: string,
  date: string,
  year: FinancialYear,
  carMethod: CarMethod,
): Expense {
  const hundredths = Math.round(preset.kilometres * 100);
  const amount = carMethod === "logbook" ? 0 : Math.round((hundredths * year.carCentsPerKm) / 100) / 100;
  return {
    id,
    date,
    amount,
    category: "car",
    description: preset.label,
    merchant: "",
    paymentMethod: "card",
    notes: "",
    dgrConfirmed: false,
    isEquipment: false,
    workUsePercent: 100,
    kilometres: hundredths / 100,
    vehicle: preset.vehicle.trim(),
    carRecord: "trip",
    tripPurpose: preset.purpose,
    receiptId: null,
  };
}

export type BadgeGroup = "core" | "pin";

export interface BadgeDefinition {
  id: string;
  group: BadgeGroup;
  label: string;
  file: string;
  hint: string;
}

export interface BadgeState extends BadgeDefinition {
  unlocked: boolean;
  progress: string;
}

export const BADGES: readonly BadgeDefinition[] = [
  { id: "audit-shielded", group: "core", label: "Audit Shielded", file: "badges/audit-shielded.svg", hint: "Every claimed item that needs a receipt has one." },
  { id: "vault-keeper", group: "core", label: "Vault Keeper", file: "badges/vault-keeper.svg", hint: "A zip of this income year has been downloaded." },
  { id: "shoebox-slayer", group: "core", label: "Shoebox Slayer", file: "badges/shoebox-slayer.svg", hint: "25 expenses have a receipt attached." },
  { id: "wfh-100-hrs", group: "core", label: "100 WFH Hrs", file: "badges/wfh-100-hrs.svg", hint: "100 hours worked from home this year." },
  { id: "claim-club-1k", group: "core", label: "$1K Claim Club", file: "badges/claim-club-1k.svg", hint: "The estimated claim for this year is $1,000 or more." },
  { id: "eofy-ready", group: "core", label: "EOFY Ready", file: "badges/eofy-ready.svg", hint: "Audit Shielded, and a zip of this year downloaded." },
  { id: "mileage-500-km", group: "pin", label: "500 KM", file: "badges/mileage-500-km.svg", hint: "500 work kilometres logged this year." },
  { id: "mileage-1000-km", group: "pin", label: "1,000 KM", file: "badges/mileage-1000-km.svg", hint: "1,000 work kilometres logged this year." },
  { id: "mileage-2500-km", group: "pin", label: "2,500 KM", file: "badges/mileage-2500-km.svg", hint: "2,500 work kilometres logged this year." },
  { id: "mileage-3000-km", group: "pin", label: "3,000 KM", file: "badges/mileage-3000-km.svg", hint: "3,000 work kilometres logged this year." },
  { id: "mileage-5000-km", group: "pin", label: "5,000 KM", file: "badges/mileage-5000-km.svg", hint: "5,000 work kilometres logged this year." },
  { id: "wfh-50-hrs", group: "pin", label: "50 WFH Hrs", file: "badges/wfh-50-hrs.svg", hint: "50 hours worked from home this year." },
  { id: "wfh-100-aud", group: "pin", label: "100 WFH Hrs", file: "badges/wfh-100-aud.svg", hint: "100 hours worked from home this year." },
  { id: "wfh-250-hrs", group: "pin", label: "250 WFH Hrs", file: "badges/wfh-250-hrs.svg", hint: "250 hours worked from home this year." },
  { id: "wfh-500-hrs", group: "pin", label: "500 WFH Hrs", file: "badges/wfh-500-hrs.svg", hint: "500 hours worked from home this year." },
  { id: "receipts-10", group: "pin", label: "10 Receipts", file: "badges/receipts-10.svg", hint: "10 expenses have a receipt attached." },
];

export function attachedReceiptCount(expenses: readonly Expense[]): number {
  return expenses.filter((expense) => Boolean(expense.receiptId)).length;
}

function yearCarClaims(
  expenses: readonly Expense[],
  year: FinancialYear,
  carMethod: CarMethod,
  logbook: CarLogbook | undefined,
  asOf: string,
): Map<string, number> {
  if (carMethod === "logbook") return logbookCostClaims(expenses, summariseLogbook(expenses, logbook, asOf));
  return carClaims(expenses, year.carCentsPerKm);
}

export function expenseNeedsReceipt(
  expense: Expense,
  claimCents: number,
  wfhMethod: WfhMethod,
  carMethod: CarMethod,
): boolean {
  if (claimCents <= 0) return false;
  if (expense.category === "unsure") return false;
  if (expense.laundry) return false;
  if (isRunningCost(expense.category) && wfhMethod !== "actual") return false;
  if (carMethod !== "logbook" && isCarTrip(expense)) return false;
  return true;
}

export function auditReadiness(input: {
  year: FinancialYear;
  data: YearData;
  assets: readonly DepreciatingAsset[];
  asOf?: string;
}): { needed: number; shielded: number; percent: number } {
  const wfhMethod: WfhMethod = input.data.wfhMethod === "actual" ? "actual" : "fixed";
  const carMethod: CarMethod = input.data.carMethod === "logbook" ? "logbook" : "cents";
  const asOf = input.asOf ?? input.year.end;
  const claims = yearCarClaims(input.data.expenses, input.year, carMethod, input.data.logbook, asOf);
  const book = carMethod === "logbook" ? summariseLogbook(input.data.expenses, input.data.logbook, asOf) : null;
  let needed = 0;
  let shielded = 0;
  for (const expense of input.data.expenses) {
    const claim = expenseClaimCents(expense, claims, wfhMethod);
    if (!expenseNeedsReceipt(expense, claim, wfhMethod, carMethod)) continue;
    needed += 1;
    if (expense.receiptId) shielded += 1;
  }
  for (const asset of input.assets) {
    const claim = assetYearClaim(asset, input.year.start, { applies: carMethod === "logbook", share: book?.ready ? book.share : null });
    if (claim <= 0) continue;
    needed += 1;
    if (asset.receiptId) shielded += 1;
  }
  const percent = needed === 0 ? 100 : Math.round((shielded / needed) * 100);
  return { needed, shielded, percent };
}

export function yearMileageKm(expenses: readonly Expense[], year: FinancialYear, carMethod: CarMethod): number {
  if (carMethod !== "logbook") return summariseCar(expenses, year.carCentsPerKm).kilometres;
  const hundredths = expenses.reduce((total, expense) => {
    if (!isCarTrip(expense) || !(expense.kilometres && expense.kilometres > 0)) return total;
    return total + Math.round(expense.kilometres * 100) * tripTimes(expense);
  }, 0);
  return hundredths / 100;
}

function markProgress(current: number, goal: number, unit: string): string {
  const shown = unit === "km" ? formatKilometres(Math.min(current, goal)) : String(Math.min(Math.round(current * 10) / 10, goal));
  const target = unit === "km" ? formatKilometres(goal) : String(goal);
  return `${shown} / ${target} ${unit}`;
}

export function evaluateBadges(input: {
  year: FinancialYear;
  data: YearData;
  assets: readonly DepreciatingAsset[];
  asOf?: string;
}): BadgeState[] {
  const wfhMethod: WfhMethod = input.data.wfhMethod === "actual" ? "actual" : "fixed";
  const carMethod: CarMethod = input.data.carMethod === "logbook" ? "logbook" : "cents";
  const receipts = attachedReceiptCount(input.data.expenses);
  const audit = auditReadiness(input);
  const kilometres = yearMileageKm(input.data.expenses, input.year, carMethod);
  const claimDollars = buildSummary(input.year, input.data, { assets: input.assets }).totalDollars;
  const backup = Boolean(input.data.backupDownloadedOn);
  const hours = calculateClaims({
    centsPerHour: input.year.wfhCentsPerHour,
    carCentsPerKm: input.year.carCentsPerKm,
    dayLogs: Object.values(input.data.dayLogs),
    expenses: input.data.expenses,
    wfhMethod,
    carMethod,
    logbook: input.data.logbook,
  }).wfhHours;
  const expenseCount = input.data.expenses.length;
  const unlocked: Record<string, boolean> = {
    "audit-shielded": expenseCount >= 1 && audit.percent === 100,
    "vault-keeper": backup,
    "shoebox-slayer": receipts >= 25,
    "wfh-100-hrs": hours >= 100,
    "claim-club-1k": claimDollars >= 1000,
    "eofy-ready": expenseCount >= 1 && audit.percent === 100 && backup,
    "mileage-500-km": kilometres >= 500,
    "mileage-1000-km": kilometres >= 1000,
    "mileage-2500-km": kilometres >= 2500,
    "mileage-3000-km": kilometres >= 3000,
    "mileage-5000-km": kilometres >= 5000,
    "wfh-50-hrs": hours >= 50,
    "wfh-100-aud": hours >= 100,
    "wfh-250-hrs": hours >= 250,
    "wfh-500-hrs": hours >= 500,
    "receipts-10": receipts >= 10,
  };
  const progress: Record<string, string> = {
    "audit-shielded": audit.needed === 0 ? "Nothing waiting on a receipt" : `${audit.shielded} / ${audit.needed} with a receipt`,
    "vault-keeper": backup ? "Zip downloaded" : "No zip downloaded yet",
    "shoebox-slayer": `${Math.min(receipts, 25)} / 25 receipts`,
    "wfh-100-hrs": markProgress(hours, 100, "h"),
    "claim-club-1k": `$${Math.min(claimDollars, 1000).toLocaleString("en-AU")} / $1,000`,
    "eofy-ready": backup && audit.percent === 100 && expenseCount >= 1 ? "Ready" : "Receipts and a zip still to do",
    "mileage-500-km": markProgress(kilometres, 500, "km"),
    "mileage-1000-km": markProgress(kilometres, 1000, "km"),
    "mileage-2500-km": markProgress(kilometres, 2500, "km"),
    "mileage-3000-km": markProgress(kilometres, 3000, "km"),
    "mileage-5000-km": markProgress(kilometres, 5000, "km"),
    "wfh-50-hrs": markProgress(hours, 50, "h"),
    "wfh-100-aud": markProgress(hours, 100, "h"),
    "wfh-250-hrs": markProgress(hours, 250, "h"),
    "wfh-500-hrs": markProgress(hours, 500, "h"),
    "receipts-10": `${Math.min(receipts, 10)} / 10 receipts`,
  };
  return BADGES.map((badge) => ({
    ...badge,
    unlocked: unlocked[badge.id] === true,
    progress: progress[badge.id] ?? "",
  }));
}
