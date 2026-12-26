import { DEFAULT_WFH_HOURS, FINANCIAL_YEARS, isYearId, yearById, type FinancialYear } from "@/lib/ato-rules";
import { isAustralianState, uniqueIsoDates, type AustralianState } from "@/lib/holidays";
import { DEFAULT_WORK_DAYS, financialYearIdFor, isRealIsoDate, isValidHours, isWithin, normalWorkDays } from "@/lib/dates";
import type {
  AppState,
  CarCostKind,
  CarLogbook,
  CarMethod,
  DayLog,
  DepreciatingAsset,
  DepreciationMethod,
  Expense,
  ExpenseCategory,
  PaymentMethod,
  RentalCategory,
  RentalExpense,
  RentalProperty,
  TripPreset,
  TripPurpose,
  WfhMethod,
  WorkMode,
  YearData,
  YearId,
} from "@/lib/types";
import { CATEGORIES, RENTAL_CATEGORIES } from "@/lib/types";
import { createId } from "@/lib/id";
import { isReceiptFile } from "@/lib/receiptImage";
import { laundryAmount, type LaundryRecord } from "@/lib/laundry";

export const BACKUP_NOTE =
  "Private DeductaRoo backup. This file is a copy you keep. The app encrypts records on the device before they are stored.";

export const BACKUP_FILE_LIMIT = 40_000_000;

export interface BackupExpense extends Expense {
  receiptImage?: string;
  /** Path inside a zip. The app does not store this on the device. */
  receiptFile?: string;
}

export interface BackupAsset extends DepreciatingAsset {
  receiptImage?: string;
  /** Path inside a zip. The app does not store this on the device. */
  receiptFile?: string;
}

export interface BackupYear {
  dayLogs: DayLog[];
  expenses: BackupExpense[];
  rentalExpenses: RentalExpense[];
  wfhMethod?: WfhMethod;
  carMethod?: CarMethod;
  logbook?: CarLogbook;
  wfhMonthlyGoalHours?: number;
  backupDownloadedOn?: string;
}

/** Keeps the year's methods and logbook when receipt files are attached or stored. */
export function backupYearWithExpenses(year: BackupYear, expenses: BackupExpense[]): BackupYear {
  return {
    ...year,
    expenses,
    rentalExpenses: year.rentalExpenses ?? [],
  };
}

export interface BackupFile {
  app: "taxtrack";
  version: 1;
  exportedAt?: string;
  note?: string;
  activeYear: YearId;
  settings: {
    defaultWfhHours: number;
    rentalProperties: boolean;
    workDays: number[];
    holidayState?: AustralianState;
    holidayPromptSeen: boolean;
    localHolidays: string[];
    dismissedHolidays: string[];
    gamificationEnabled: boolean;
    tripPresets?: TripPreset[];
    rentalsPromptSeen: boolean;
  };
  properties: RentalProperty[];
  assets: BackupAsset[];
  years: Record<YearId, BackupYear>;
}

export type ValidationResult = { ok: true; data: BackupFile } | { ok: false; errors: string[] };

const CATEGORY_IDS = new Set<ExpenseCategory>(CATEGORIES.map((item) => item.id));
const RENTAL_IDS = new Set<RentalCategory>(RENTAL_CATEGORIES.map((item) => item.id));
const MODES = new Set<WorkMode>(["wfh", "office", "leave", "rdo", "not-working"]);
const PAYMENTS = new Set<PaymentMethod>(["card", "cash", "other"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function push(errors: string[], message: string) {
  if (errors.length < 12) errors.push(message);
  else if (errors.length === 12) errors.push("Further problems were hidden. Fix these and check the file again.");
}

function readLaundry(value: unknown, amount: number, label: string, errors: string[]): LaundryRecord | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) {
    push(errors, `${label} has a laundry count DeductaRoo cannot read.`);
    return null;
  }
  const workLoads = value.workLoads;
  const mixedLoads = value.mixedLoads;
  if (typeof workLoads !== "number" || !Number.isInteger(workLoads) || workLoads < 0 || workLoads > 99) {
    push(errors, `${label} needs a whole number of work-only loads, from 0 to 99.`);
    return null;
  }
  if (typeof mixedLoads !== "number" || !Number.isInteger(mixedLoads) || mixedLoads < 0 || mixedLoads > 99) {
    push(errors, `${label} needs a whole number of mixed loads, from 0 to 99.`);
    return null;
  }
  if (workLoads + mixedLoads < 1) {
    push(errors, `${label} needs at least one laundry load.`);
    return null;
  }
  let weeks: number | undefined;
  if (value.weeks !== undefined && value.weeks !== null) {
    if (typeof value.weeks !== "number" || !Number.isInteger(value.weeks) || value.weeks < 1 || value.weeks > 53) {
      push(errors, `${label} needs the laundry weeks as a whole number from 1 to 53.`);
      return null;
    }
    weeks = value.weeks;
  }
  const laundry = { workLoads, mixedLoads, ...(weeks ? { weeks } : {}) };
  if (laundryAmount(laundry) !== amount) {
    push(errors, `${label} laundry amount does not match the loads.`);
    return null;
  }
  return laundry;
}

function emptyBackupYear(): BackupYear {
  return { dayLogs: [], expenses: [], rentalExpenses: [] };
}

export function createEmptyState(today = new Date()): AppState {
  const years = {} as Record<YearId, YearData>;
  for (const year of FINANCIAL_YEARS) years[year.id] = { dayLogs: {}, expenses: [], rentalExpenses: [] };
  return {
    version: 1,
    activeYear: financialYearIdFor(today),
    settings: { defaultWfhHours: DEFAULT_WFH_HOURS, rentalProperties: false, workDays: [...DEFAULT_WORK_DAYS], holidayPromptSeen: false, localHolidays: [], dismissedHolidays: [], gamificationEnabled: true, rentalsPromptSeen: false },
    properties: [],
    assets: [],
    years,
  };
}

export function stateToBackup(state: AppState, exportedAt?: string): BackupFile {
  const years = {} as BackupFile["years"];
  for (const year of FINANCIAL_YEARS) {
    const data = state.years[year.id] ?? { dayLogs: {}, expenses: [], rentalExpenses: [] };
    years[year.id] = {
      dayLogs: Object.values(data.dayLogs).sort((a, b) => a.date.localeCompare(b.date)),
      expenses: [...data.expenses].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
      rentalExpenses: [...(data.rentalExpenses ?? [])].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
      wfhMethod: data.wfhMethod === "actual" ? "actual" : "fixed",
      carMethod: data.carMethod === "logbook" ? "logbook" : "cents",
      ...(data.logbook ? { logbook: data.logbook } : {}),
      ...(typeof data.wfhMonthlyGoalHours === "number" ? { wfhMonthlyGoalHours: data.wfhMonthlyGoalHours } : {}),
      ...(data.backupDownloadedOn ? { backupDownloadedOn: data.backupDownloadedOn } : {}),
    };
  }
  return {
    app: "taxtrack",
    version: 1,
    ...(exportedAt ? { exportedAt } : {}),
    note: BACKUP_NOTE,
    activeYear: state.activeYear,
    settings: {
      defaultWfhHours: state.settings.defaultWfhHours,
      rentalProperties: state.settings.rentalProperties === true,
      workDays: normalWorkDays(state.settings.workDays) ?? [...DEFAULT_WORK_DAYS],
      holidayState: isAustralianState(state.settings.holidayState) ? state.settings.holidayState : "QLD",
      holidayPromptSeen: state.settings.holidayPromptSeen === true,
      localHolidays: uniqueIsoDates(state.settings.localHolidays ?? []),
      dismissedHolidays: uniqueIsoDates(state.settings.dismissedHolidays ?? []),
      gamificationEnabled: state.settings.gamificationEnabled !== false,
      rentalsPromptSeen: state.settings.rentalsPromptSeen !== false,
      ...(state.settings.tripPresets && state.settings.tripPresets.length > 0 ? { tripPresets: state.settings.tripPresets.map((preset) => ({ ...preset })) } : {}),
    },
    properties: [...(state.properties ?? [])].sort((a, b) => a.address.localeCompare(b.address) || a.id.localeCompare(b.id)),
    assets: [...(state.assets ?? [])].sort((a, b) => a.purchased.localeCompare(b.purchased) || a.description.localeCompare(b.description)),
    years,
  };
}

export function backupToState(file: BackupFile): AppState {
  const years = {} as Record<YearId, YearData>;
  for (const year of FINANCIAL_YEARS) {
    const source = file.years[year.id] ?? emptyBackupYear();
    const dayLogs: Record<string, DayLog> = {};
    for (const log of source.dayLogs) dayLogs[log.date] = log;
    years[year.id] = {
      dayLogs,
      expenses: source.expenses.map((expense) => ({
        id: expense.id,
        date: expense.date,
        amount: expense.amount,
        category: expense.category,
        description: expense.description,
        merchant: expense.merchant,
        paymentMethod: expense.paymentMethod,
        notes: expense.notes,
        dgrConfirmed: expense.dgrConfirmed,
        isEquipment: expense.isEquipment,
        workUsePercent: expense.workUsePercent,
        kilometres: expense.kilometres,
        vehicle: expense.vehicle,
        ...(expense.carRecord ? { carRecord: expense.carRecord } : {}),
        ...(expense.carCost ? { carCost: expense.carCost } : {}),
        ...(expense.tripFrom ? { tripFrom: expense.tripFrom } : {}),
        ...(expense.tripTo ? { tripTo: expense.tripTo } : {}),
        ...(expense.tripPurpose ? { tripPurpose: expense.tripPurpose } : {}),
        ...(expense.tripTimes && expense.tripTimes > 1 ? { tripTimes: expense.tripTimes } : {}),
        ...(typeof expense.workAmount === "number" ? { workAmount: expense.workAmount } : {}),
        ...(expense.taxAffair === "litigation" ? { taxAffair: expense.taxAffair } : {}),
        ...(expense.laundry ? { laundry: expense.laundry } : {}),
        receiptId: expense.receiptId,
      })),
      rentalExpenses: (source.rentalExpenses ?? []).map((expense) => ({ ...expense })),
      wfhMethod: source.wfhMethod === "actual" ? "actual" : "fixed",
      carMethod: source.carMethod === "logbook" ? "logbook" : "cents",
      ...(source.logbook ? { logbook: source.logbook } : {}),
      ...(typeof source.wfhMonthlyGoalHours === "number" ? { wfhMonthlyGoalHours: source.wfhMonthlyGoalHours } : {}),
      ...(source.backupDownloadedOn ? { backupDownloadedOn: source.backupDownloadedOn } : {}),
    };
  }
  return {
    version: 1,
    activeYear: file.activeYear,
    settings: {
      defaultWfhHours: file.settings.defaultWfhHours,
      rentalProperties: file.settings.rentalProperties === true,
      workDays: [...file.settings.workDays],
      holidayState: isAustralianState(file.settings.holidayState) ? file.settings.holidayState : "QLD",
      holidayPromptSeen: file.settings.holidayPromptSeen === true,
      localHolidays: [...(file.settings.localHolidays ?? [])],
      dismissedHolidays: [...(file.settings.dismissedHolidays ?? [])],
      gamificationEnabled: file.settings.gamificationEnabled !== false,
      rentalsPromptSeen: file.settings.rentalsPromptSeen !== false,
      ...(file.settings.tripPresets && file.settings.tripPresets.length > 0 ? { tripPresets: file.settings.tripPresets.map((preset) => ({ ...preset })) } : {}),
    },
    properties: file.properties.map((property) => ({ ...property })),
    assets: (file.assets ?? []).map((asset) => {
      const { receiptImage: _image, receiptFile: _file, ...rest } = asset;
      return { ...rest, receiptId: rest.receiptId ?? null };
    }),
    years,
  };
}

export function backupFilename(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `DeductaRoo-Backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}.json`;
}

export function describeBackup(file: BackupFile): { days: number; expenses: number; exportedAt: string | null } {
  let days = 0;
  let expenses = 0;
  for (const year of FINANCIAL_YEARS) {
    days += file.years[year.id].dayLogs.length;
    expenses += file.years[year.id].expenses.length;
  }
  return { days, expenses, exportedAt: file.exportedAt ?? null };
}

export function mergeBackups(current: BackupFile, incoming: BackupFile): BackupFile {
  const years = {} as BackupFile["years"];
  for (const year of FINANCIAL_YEARS) {
    const days = new Map(current.years[year.id].dayLogs.map((log) => [log.date, log]));
    for (const log of incoming.years[year.id].dayLogs) days.set(log.date, log);
    const expenses = new Map(current.years[year.id].expenses.map((expense) => [expense.id, expense]));
    for (const expense of incoming.years[year.id].expenses) expenses.set(expense.id, expense);
    const rentalExpenses = new Map((current.years[year.id].rentalExpenses ?? []).map((expense) => [expense.id, expense]));
    for (const expense of incoming.years[year.id].rentalExpenses ?? []) rentalExpenses.set(expense.id, expense);
    years[year.id] = {
      dayLogs: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
      expenses: [...expenses.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
      rentalExpenses: [...rentalExpenses.values()].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
      wfhMethod: incoming.years[year.id].wfhMethod ?? current.years[year.id].wfhMethod ?? "fixed",
      carMethod: incoming.years[year.id].carMethod ?? current.years[year.id].carMethod ?? "cents",
      ...((incoming.years[year.id].logbook ?? current.years[year.id].logbook)
        ? { logbook: incoming.years[year.id].logbook ?? current.years[year.id].logbook }
        : {}),
      ...((incoming.years[year.id].wfhMonthlyGoalHours ?? current.years[year.id].wfhMonthlyGoalHours) != null
        ? { wfhMonthlyGoalHours: incoming.years[year.id].wfhMonthlyGoalHours ?? current.years[year.id].wfhMonthlyGoalHours }
        : {}),
      ...((incoming.years[year.id].backupDownloadedOn ?? current.years[year.id].backupDownloadedOn)
        ? { backupDownloadedOn: incoming.years[year.id].backupDownloadedOn ?? current.years[year.id].backupDownloadedOn }
        : {}),
    };
  }
  const properties = new Map((current.properties ?? []).map((property) => [property.id, property]));
  for (const property of incoming.properties ?? []) properties.set(property.id, property);
  const assets = new Map((current.assets ?? []).map((asset) => [asset.id, asset]));
  for (const asset of incoming.assets ?? []) assets.set(asset.id, asset);
  return {
    app: "taxtrack",
    version: 1,
    note: BACKUP_NOTE,
    activeYear: incoming.activeYear,
    settings: {
      defaultWfhHours: incoming.settings.defaultWfhHours,
      rentalProperties: incoming.settings.rentalProperties === true,
      workDays: [...incoming.settings.workDays],
      holidayState: isAustralianState(incoming.settings.holidayState) ? incoming.settings.holidayState : isAustralianState(current.settings.holidayState) ? current.settings.holidayState : "QLD",
      holidayPromptSeen: incoming.settings.holidayPromptSeen === true || current.settings.holidayPromptSeen === true,
      localHolidays: uniqueIsoDates([...(current.settings.localHolidays ?? []), ...(incoming.settings.localHolidays ?? [])]),
      dismissedHolidays: uniqueIsoDates([...(current.settings.dismissedHolidays ?? []), ...(incoming.settings.dismissedHolidays ?? [])]),
      gamificationEnabled: incoming.settings.gamificationEnabled !== false,
      rentalsPromptSeen: incoming.settings.rentalsPromptSeen !== false,
      ...((incoming.settings.tripPresets ?? current.settings.tripPresets)?.length
        ? { tripPresets: (incoming.settings.tripPresets ?? current.settings.tripPresets ?? []).map((preset) => ({ ...preset })) }
        : {}),
    },
    properties: [...properties.values()].sort((a, b) => a.address.localeCompare(b.address) || a.id.localeCompare(b.id)),
    assets: [...assets.values()].sort((a, b) => a.purchased.localeCompare(b.purchased) || a.description.localeCompare(b.description)),
    years,
  };
}

function validateMonthlyGoal(value: unknown, year: FinancialYear, errors: string[]): number | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0.1 || value > 200) {
    push(errors, `${year.label} monthly working-from-home goal must be from 0.1 to 200 hours.`);
    return undefined;
  }
  if (Math.abs(value * 10 - Math.round(value * 10)) > 1e-6) {
    push(errors, `${year.label} monthly working-from-home goal must be in tenths of an hour.`);
    return undefined;
  }
  return Math.round(value * 10) / 10;
}

function validateTripPresets(value: unknown, errors: string[]): TripPreset[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    push(errors, "Saved trips must be a list.");
    return [];
  }
  if (value.length > 20) push(errors, "There are too many saved trips.");
  const presets: TripPreset[] = [];
  const seen = new Set<string>();
  value.forEach((item, index) => {
    const label = `Saved trip ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} could not be read.`);
      return;
    }
    const id = readBoundedString(item.id, 80);
    const name = readBoundedString(item.label, 40);
    const vehicle = typeof item.vehicle === "string" ? item.vehicle.trim() : "";
    if (!id || seen.has(id)) {
      push(errors, `${label} needs its own id.`);
      return;
    }
    if (!name) {
      push(errors, `${label} needs a short name.`);
      return;
    }
    if (typeof item.kilometres !== "number" || !Number.isFinite(item.kilometres) || item.kilometres <= 0 || item.kilometres > 20_000) {
      push(errors, `${label} needs work kilometres greater than zero.`);
      return;
    }
    const hundredths = Math.round(item.kilometres * 100);
    if (Math.abs(item.kilometres * 100 - hundredths) > 0.001) {
      push(errors, `${label} kilometres must use two decimal places.`);
      return;
    }
    if (vehicle.length > 80) {
      push(errors, `${label} vehicle name is too long.`);
      return;
    }
    if (item.purpose !== "work" && item.purpose !== "self-education") {
      push(errors, `${label} needs work or self-education.`);
      return;
    }
    seen.add(id);
    presets.push({ id, label: name, kilometres: hundredths / 100, vehicle, purpose: item.purpose });
  });
  return presets;
}

function readBoundedString(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > max) return null;
  return trimmed;
}

function validateDays(value: unknown, year: FinancialYear, errors: string[]): DayLog[] {
  if (!Array.isArray(value)) {
    push(errors, `${year.label} day logs must be an array.`);
    return [];
  }
  if (value.length > 4000) push(errors, `${year.label} has too many day logs.`);
  const seen = new Set<string>();
  const logs: DayLog[] = [];
  value.forEach((item, index) => {
    const label = `${year.label} day ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} must be an object.`);
      return;
    }
    const date = item.date;
    if (typeof date !== "string" || !isRealIsoDate(date) || !isWithin(date, year.start, year.end)) {
      push(errors, `${label} needs a real date inside ${year.label}.`);
      return;
    }
    if (seen.has(date)) {
      push(errors, `${label} repeats ${date}.`);
      return;
    }
    seen.add(date);
    if (!MODES.has(item.mode as WorkMode)) {
      push(errors, `${label} has an unknown work mode.`);
      return;
    }
    const mode = item.mode as WorkMode;
    if (!isValidHours(item.hours) || (mode === "wfh" ? item.hours <= 0 : item.hours !== 0)) {
      push(errors, `${label} has hours DeductaRoo cannot use.`);
      return;
    }
    const notes = readBoundedString(item.notes, 500);
    if (notes === null) {
      push(errors, `${label} has a note that is missing or too long.`);
      return;
    }
    if (typeof item.receiptMarker !== "boolean") {
      push(errors, `${label} needs a true or false receipt marker.`);
      return;
    }
    logs.push({ date, mode, hours: item.hours, notes, receiptMarker: item.receiptMarker });
  });
  return logs;
}

function validateExpenses(value: unknown, year: FinancialYear, errors: string[]): BackupExpense[] {
  if (!Array.isArray(value)) {
    push(errors, `${year.label} expenses must be an array.`);
    return [];
  }
  if (value.length > 4000) push(errors, `${year.label} has too many expenses.`);
  const seen = new Set<string>();
  const expenses: BackupExpense[] = [];
  value.forEach((item, index) => {
    const label = `${year.label} expense ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} must be an object.`);
      return;
    }
    const id = readBoundedString(item.id, 80);
    if (!id || !/^[\w.-]+$/.test(id)) {
      push(errors, `${label} needs a simple id.`);
      return;
    }
    if (seen.has(id)) {
      push(errors, `${label} repeats an id.`);
      return;
    }
    seen.add(id);
    const date = item.date;
    if (typeof date !== "string" || !isRealIsoDate(date) || !isWithin(date, year.start, year.end)) {
      push(errors, `${label} needs a real date inside ${year.label}.`);
      return;
    }
    if (typeof item.amount !== "number" || !Number.isFinite(item.amount) || item.amount <= 0 || item.amount > 1_000_000) {
      push(errors, `${label} needs an amount greater than zero.`);
      return;
    }
    const cents = Math.round(item.amount * 100);
    if (Math.abs(item.amount * 100 - cents) > 1e-6) {
      push(errors, `${label} has more than two decimal places.`);
      return;
    }
    if (!CATEGORY_IDS.has(item.category as ExpenseCategory)) {
      push(errors, `${label} has an unknown category.`);
      return;
    }
    const description = readBoundedString(item.description, 160);
    if (!description) {
      push(errors, `${label} needs a description.`);
      return;
    }
    const merchant = readBoundedString(item.merchant, 80);
    if (merchant === null) {
      push(errors, `${label} has a merchant name that is too long.`);
      return;
    }
    if (!PAYMENTS.has(item.paymentMethod as PaymentMethod)) {
      push(errors, `${label} has an unknown payment method.`);
      return;
    }
    const notes = readBoundedString(item.notes, 500);
    if (notes === null) {
      push(errors, `${label} has a note that is missing or too long.`);
      return;
    }
    if (typeof item.dgrConfirmed !== "boolean" || typeof item.isEquipment !== "boolean") {
      push(errors, `${label} has a confirmation field DeductaRoo cannot read.`);
      return;
    }
    const workUsePercent = item.workUsePercent;
    if (typeof workUsePercent !== "number" || !Number.isInteger(workUsePercent) || workUsePercent < 1 || workUsePercent > 100) {
      push(errors, `${label} needs a work-use percentage from 1 to 100.`);
      return;
    }
    let kilometres: number | null = null;
    if (item.kilometres !== undefined && item.kilometres !== null) {
      if (typeof item.kilometres !== "number" || !Number.isFinite(item.kilometres) || item.kilometres <= 0 || item.kilometres > 20_000) {
        push(errors, `${label} needs a kilometre figure greater than zero.`);
        return;
      }
      const hundredths = Math.round(item.kilometres * 100);
      if (Math.abs(item.kilometres * 100 - hundredths) > 1e-6) {
        push(errors, `${label} has more than two decimal places on the kilometres.`);
        return;
      }
      kilometres = hundredths / 100;
    }
    const carRecord = item.carRecord === undefined ? undefined : item.carRecord === "trip" || item.carRecord === "cost" ? item.carRecord : null;
    if (carRecord === null) {
      push(errors, `${label} has a car record DeductaRoo cannot read.`);
      return;
    }
    if (item.category === "car" && carRecord !== "cost" && kilometres === null) {
      push(errors, `${label} needs the work kilometres.`);
      return;
    }
    if (carRecord === "cost" && kilometres !== null) {
      push(errors, `${label} is a car cost, so it does not use kilometres.`);
      return;
    }
    const carCosts = new Set<CarCostKind>(["fuel", "registration", "insurance", "service", "other"]);
    const carCost = item.carCost === undefined ? undefined : carCosts.has(item.carCost as CarCostKind) ? (item.carCost as CarCostKind) : null;
    if (carCost === null || (carRecord === "cost" && carCost === undefined)) {
      push(errors, `${label} needs a car cost such as fuel or registration.`);
      return;
    }
    const tripFrom = item.tripFrom === undefined ? undefined : readBoundedString(item.tripFrom, 80);
    const tripTo = item.tripTo === undefined ? undefined : readBoundedString(item.tripTo, 80);
    if (tripFrom === null || tripTo === null) {
      push(errors, `${label} has a trip place that is too long.`);
      return;
    }
    const tripPurpose: TripPurpose | undefined =
      item.tripPurpose === undefined ? undefined : item.tripPurpose === "work" || item.tripPurpose === "self-education" ? item.tripPurpose : undefined;
    if (item.tripPurpose !== undefined && tripPurpose === undefined) {
      push(errors, `${label} needs a trip purpose of work or self-education.`);
      return;
    }
    let workAmount: number | undefined;
    if (item.workAmount !== undefined && item.workAmount !== null) {
      if (typeof item.workAmount !== "number" || !Number.isFinite(item.workAmount) || item.workAmount < 0 || item.workAmount > item.amount) {
        push(errors, `${label} needs a work amount that is not more than the bill.`);
        return;
      }
      const workCents = Math.round(item.workAmount * 100);
      if (Math.abs(item.workAmount * 100 - workCents) > 1e-6) {
        push(errors, `${label} has more than two decimal places on the work amount.`);
        return;
      }
      workAmount = workCents / 100;
    }
    const taxAffair = item.taxAffair === undefined || item.taxAffair === "other" ? undefined : item.taxAffair === "litigation" ? "litigation" : null;
    if (taxAffair === null) {
      push(errors, `${label} needs litigation or other costs for the tax fee.`);
      return;
    }
    const laundry = readLaundry(item.laundry, item.amount, label, errors);
    if (laundry === null) return;
    let tripTimes: number | undefined;
    if (item.tripTimes !== undefined) {
      if (typeof item.tripTimes !== "number" || !Number.isInteger(item.tripTimes) || item.tripTimes < 1 || item.tripTimes > 99) {
        push(errors, `${label} needs a trip count from 1 to 99.`);
        return;
      }
      tripTimes = item.tripTimes;
    }
    const vehicle = item.vehicle === undefined ? "" : readBoundedString(item.vehicle, 80);
    if (vehicle === null) {
      push(errors, `${label} has a vehicle name that is too long.`);
      return;
    }
    let receiptId: string | null = null;
    if (item.receiptId !== undefined && item.receiptId !== null) {
      if (typeof item.receiptId !== "string" || item.receiptId.length > 80 || !/^[\w.-]+$/.test(item.receiptId)) {
        push(errors, `${label} has a receipt id DeductaRoo cannot use.`);
        return;
      }
      receiptId = item.receiptId;
    }
    let receiptImage: string | undefined;
    if (item.receiptImage !== undefined && item.receiptImage !== null) {
      if (!isReceiptFile(item.receiptImage)) {
        push(errors, `${label} has a receipt file that is not a JPEG photo, PDF, or Word document.`);
        return;
      }
      receiptImage = item.receiptImage;
      receiptId = receiptId ?? createId();
    }
    expenses.push({
      id,
      date,
      amount: item.amount,
      category: item.category as ExpenseCategory,
      description,
      merchant,
      paymentMethod: item.paymentMethod as PaymentMethod,
      notes,
      dgrConfirmed: item.dgrConfirmed,
      isEquipment: item.isEquipment,
      workUsePercent,
      kilometres,
      vehicle,
      ...(carRecord ? { carRecord } : {}),
      ...(carCost ? { carCost } : {}),
      ...(tripFrom ? { tripFrom } : {}),
      ...(tripTo ? { tripTo } : {}),
      ...(tripPurpose ? { tripPurpose } : {}),
      ...(tripTimes && tripTimes > 1 ? { tripTimes } : {}),
      ...(workAmount !== undefined ? { workAmount } : {}),
      ...(taxAffair === "litigation" ? { taxAffair } : {}),
      ...(laundry ? { laundry } : {}),
      receiptId,
      ...(receiptImage ? { receiptImage } : {}),
    });
  });
  return expenses;
}

function validateProperties(value: unknown, errors: string[]): RentalProperty[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    push(errors, "Rental properties must be a list.");
    return [];
  }
  const seen = new Set<string>();
  const properties: RentalProperty[] = [];
  value.forEach((item, index) => {
    const label = `Rental property ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} must be an object.`);
      return;
    }
    const id = readBoundedString(item.id, 80);
    if (!id || !/^[\w.-]+$/.test(id)) {
      push(errors, `${label} needs a simple id.`);
      return;
    }
    if (seen.has(id)) {
      push(errors, `${label} repeats an id.`);
      return;
    }
    seen.add(id);
    const address = readBoundedString(item.address, 160);
    if (!address) {
      push(errors, `${label} needs an address.`);
      return;
    }
    properties.push({ id, address });
  });
  return properties;
}

function validateRentalExpenses(value: unknown, year: FinancialYear, propertyIds: Set<string>, errors: string[]): RentalExpense[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    push(errors, `${year.label} rental expenses must be an array.`);
    return [];
  }
  const seen = new Set<string>();
  const expenses: RentalExpense[] = [];
  value.forEach((item, index) => {
    const label = `${year.label} rental expense ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} must be an object.`);
      return;
    }
    const id = readBoundedString(item.id, 80);
    if (!id || !/^[\w.-]+$/.test(id)) {
      push(errors, `${label} needs a simple id.`);
      return;
    }
    if (seen.has(id)) {
      push(errors, `${label} repeats an id.`);
      return;
    }
    seen.add(id);
    const propertyId = readBoundedString(item.propertyId, 80);
    if (!propertyId || !propertyIds.has(propertyId)) {
      push(errors, `${label} needs a property from this backup.`);
      return;
    }
    const date = item.date;
    if (typeof date !== "string" || !isRealIsoDate(date) || !isWithin(date, year.start, year.end)) {
      push(errors, `${label} needs a real date inside ${year.label}.`);
      return;
    }
    if (typeof item.amount !== "number" || !Number.isFinite(item.amount) || item.amount <= 0 || item.amount > 1_000_000) {
      push(errors, `${label} needs an amount greater than zero.`);
      return;
    }
    const cents = Math.round(item.amount * 100);
    if (Math.abs(item.amount * 100 - cents) > 1e-6) {
      push(errors, `${label} has more than two decimal places.`);
      return;
    }
    if (!RENTAL_IDS.has(item.category as RentalCategory)) {
      push(errors, `${label} has an unknown rental category.`);
      return;
    }
    const description = readBoundedString(item.description, 160);
    if (!description) {
      push(errors, `${label} needs a description.`);
      return;
    }
    const notes = readBoundedString(item.notes, 500);
    if (notes === null) {
      push(errors, `${label} has a note that is missing or too long.`);
      return;
    }
    expenses.push({
      id,
      propertyId,
      date,
      amount: item.amount,
      category: item.category as RentalCategory,
      description,
      notes,
    });
  });
  return expenses;
}

function validateAssets(value: unknown, errors: string[]): BackupAsset[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    push(errors, "Depreciating assets must be a list.");
    return [];
  }
  const seen = new Set<string>();
  const assets: DepreciatingAsset[] = [];
  value.forEach((item, index) => {
    const label = `Depreciating asset ${index + 1}`;
    if (!isRecord(item)) {
      push(errors, `${label} must be an object.`);
      return;
    }
    const id = readBoundedString(item.id, 80);
    if (!id || !/^[\w.-]+$/.test(id)) {
      push(errors, `${label} needs a simple id.`);
      return;
    }
    if (seen.has(id)) {
      push(errors, `${label} repeats an id.`);
      return;
    }
    seen.add(id);
    const description = readBoundedString(item.description, 160);
    if (!description) {
      push(errors, `${label} needs a description.`);
      return;
    }
    const purchased = item.purchased;
    if (typeof purchased !== "string" || !isRealIsoDate(purchased)) {
      push(errors, `${label} needs the day it was first used.`);
      return;
    }
    if (typeof item.cost !== "number" || !Number.isFinite(item.cost) || item.cost <= 0 || item.cost > 1_000_000) {
      push(errors, `${label} needs a purchase price greater than zero.`);
      return;
    }
    const cents = Math.round(item.cost * 100);
    if (Math.abs(item.cost * 100 - cents) > 1e-6) {
      push(errors, `${label} has more than two decimal places.`);
      return;
    }
    if (typeof item.effectiveLifeYears !== "number" || !Number.isFinite(item.effectiveLifeYears) || item.effectiveLifeYears < 1 || item.effectiveLifeYears > 40) {
      push(errors, `${label} needs an effective life from 1 to 40 years.`);
      return;
    }
    if (typeof item.workUsePercent !== "number" || !Number.isInteger(item.workUsePercent) || item.workUsePercent < 1 || item.workUsePercent > 100) {
      push(errors, `${label} needs a work-use percentage from 1 to 100.`);
      return;
    }
    if (item.method !== "prime-cost" && item.method !== "diminishing-value") {
      push(errors, `${label} needs prime cost or diminishing value.`);
      return;
    }
    const notes = readBoundedString(item.notes, 500);
    if (notes === null) {
      push(errors, `${label} has a note that is missing or too long.`);
      return;
    }
    const method: DepreciationMethod = item.method;
    if (item.logbookCar !== undefined && typeof item.logbookCar !== "boolean") {
      push(errors, `${label} has a car flag DeductaRoo cannot read.`);
      return;
    }
    if (item.selfEducation !== undefined && typeof item.selfEducation !== "boolean") {
      push(errors, `${label} has a self-education flag DeductaRoo cannot read.`);
      return;
    }
    let receiptId: string | null = null;
    if (item.receiptId !== undefined && item.receiptId !== null) {
      if (typeof item.receiptId !== "string" || item.receiptId.length > 80 || !/^[\w.-]+$/.test(item.receiptId)) {
        push(errors, `${label} has a receipt id DeductaRoo cannot use.`);
        return;
      }
      receiptId = item.receiptId;
    }
    let receiptImage: string | undefined;
    if (item.receiptImage !== undefined && item.receiptImage !== null) {
      if (!isReceiptFile(item.receiptImage)) {
        push(errors, `${label} has a receipt file that is not a JPEG photo, PDF, or Word document.`);
        return;
      }
      receiptImage = item.receiptImage;
      receiptId = receiptId ?? createId();
    }
    assets.push({
      id,
      description,
      purchased,
      cost: item.cost,
      effectiveLifeYears: item.effectiveLifeYears,
      workUsePercent: item.workUsePercent,
      method,
      notes,
      ...(item.logbookCar ? { logbookCar: true } : {}),
      ...(item.selfEducation && !item.logbookCar ? { selfEducation: true } : {}),
      ...(receiptId ? { receiptId } : {}),
      ...(receiptImage ? { receiptImage } : {}),
    });
  });
  return assets;
}

function validateLogbook(value: unknown, year: FinancialYear, errors: string[]): CarLogbook | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    push(errors, `${year.label} has a logbook DeductaRoo cannot read.`);
    return undefined;
  }
  const started = value.started;
  if (typeof started !== "string" || !isRealIsoDate(started) || !isWithin(started, year.start, year.end)) {
    push(errors, `${year.label} needs a logbook start date inside the income year.`);
    return undefined;
  }
  const opening = value.openingKilometres;
  if (typeof opening !== "number" || !Number.isInteger(opening) || opening < 0 || opening > 2_000_000) {
    push(errors, `${year.label} needs an opening odometer as a whole number.`);
    return undefined;
  }
  let closingKilometres: number | null = null;
  if (value.closingKilometres !== undefined && value.closingKilometres !== null) {
    const closing = value.closingKilometres;
    if (typeof closing !== "number" || !Number.isInteger(closing) || closing <= opening || closing > 2_000_000) {
      push(errors, `${year.label} needs a closing odometer higher than the opening reading.`);
      return undefined;
    }
    closingKilometres = closing;
  }
  return { started, openingKilometres: opening, closingKilometres };
}

function validateHolidayDates(value: unknown, label: string, errors: string[]): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) {
    push(errors, `The ${label} must be a list of dates.`);
    return [];
  }
  const dates: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !isRealIsoDate(item)) {
      push(errors, `A date in the ${label} could not be read.`);
      continue;
    }
    dates.push(item);
  }
  return uniqueIsoDates(dates);
}

export function validateBackup(value: unknown): ValidationResult {
  const errors: string[] = [];
  if (!isRecord(value)) return { ok: false, errors: ["The file must be a JSON object."] };
  if (value.app !== "taxtrack" && value.app !== "daybook") push(errors, "This is not a DeductaRoo backup. The app name does not match.");
  if (value.version !== 1) push(errors, "This backup version is not supported. DeductaRoo can read version 1 only.");
  if (value.exportedAt !== undefined && (typeof value.exportedAt !== "string" || value.exportedAt.length > 40)) {
    push(errors, "The export timestamp is not readable.");
  }

  let activeYear: YearId = "2025-26";
  if (isYearId(value.activeYear)) activeYear = value.activeYear;
  else push(errors, "The active income year must be 2025-26 or 2026-27.");

  let defaultWfhHours = DEFAULT_WFH_HOURS;
  if (
    isRecord(value.settings) &&
    isValidHours(value.settings.defaultWfhHours) &&
    value.settings.defaultWfhHours > 0
  ) {
    defaultWfhHours = value.settings.defaultWfhHours;
  } else {
    push(errors, "The standard day length must be from 0.1 to 24 hours, in tenths of an hour.");
  }

  let rentalProperties = false;
  let workDays: number[] = [...DEFAULT_WORK_DAYS];
  if (isRecord(value.settings) && value.settings.workDays !== undefined) {
    const parsed = normalWorkDays(value.settings.workDays);
    if (!parsed) push(errors, "Usual working days must be at least one day of the week, with no repeats.");
    else workDays = parsed;
  }
  if (isRecord(value.settings) && value.settings.rentalProperties !== undefined) {
    if (typeof value.settings.rentalProperties !== "boolean") push(errors, "The rental properties switch must be on or off.");
    else rentalProperties = value.settings.rentalProperties;
  }
  let holidayState: AustralianState = "QLD";
  if (isRecord(value.settings) && value.settings.holidayState !== undefined) {
    if (!isAustralianState(value.settings.holidayState)) push(errors, "Choose a state or territory for public holidays.");
    else holidayState = value.settings.holidayState;
  }
  let holidayPromptSeen = false;
  if (isRecord(value.settings) && value.settings.holidayPromptSeen !== undefined) {
    if (typeof value.settings.holidayPromptSeen !== "boolean") push(errors, "The state question must be answered or waiting.");
    else holidayPromptSeen = value.settings.holidayPromptSeen;
  }
  const localHolidays = validateHolidayDates(isRecord(value.settings) ? value.settings.localHolidays : undefined, "local public holidays", errors);
  const dismissedHolidays = validateHolidayDates(isRecord(value.settings) ? value.settings.dismissedHolidays : undefined, "holidays marked as not yours", errors);
  let gamificationEnabled = true;
  if (isRecord(value.settings) && value.settings.gamificationEnabled !== undefined) {
    if (typeof value.settings.gamificationEnabled !== "boolean") push(errors, "The achievements switch must be on or off.");
    else gamificationEnabled = value.settings.gamificationEnabled;
  }
  let rentalsPromptSeen = true;
  if (isRecord(value.settings) && value.settings.rentalsPromptSeen !== undefined) {
    if (typeof value.settings.rentalsPromptSeen !== "boolean") push(errors, "The rentals question must be answered or waiting.");
    else rentalsPromptSeen = value.settings.rentalsPromptSeen;
  }
  const tripPresets = validateTripPresets(isRecord(value.settings) ? value.settings.tripPresets : undefined, errors);

  const properties = validateProperties(value.properties, errors);
  const assets = validateAssets(value.assets, errors);
  const propertyIds = new Set(properties.map((property) => property.id));

  if (!isRecord(value.years)) {
    push(errors, "The file needs a years object with your income-year records.");
    return { ok: false, errors };
  }
  for (const key of Object.keys(value.years)) {
    if (!isYearId(key)) push(errors, `Unsupported income year "${key}". DeductaRoo reads 2025-26, 2026-27, and 2027-28.`);
  }

  const years = {} as BackupFile["years"];
  for (const year of FINANCIAL_YEARS) {
    const raw = value.years[year.id];
    if (raw === undefined) {
      years[year.id] = emptyBackupYear();
      continue;
    }
    if (!isRecord(raw)) {
      push(errors, `${year.label} must contain day logs and expenses.`);
      years[year.id] = emptyBackupYear();
      continue;
    }
    let wfhMethod: WfhMethod = "fixed";
    if (raw.wfhMethod !== undefined) {
      if (raw.wfhMethod !== "fixed" && raw.wfhMethod !== "actual") push(errors, `${year.label} needs fixed or actual for working from home.`);
      else wfhMethod = raw.wfhMethod;
    }
    let carMethod: CarMethod = "cents";
    if (raw.carMethod !== undefined) {
      if (raw.carMethod !== "cents" && raw.carMethod !== "logbook") push(errors, `${year.label} needs cents or logbook for the car.`);
      else carMethod = raw.carMethod;
    }
    const logbook = validateLogbook(raw.logbook, year, errors);
    const wfhMonthlyGoalHours = validateMonthlyGoal(raw.wfhMonthlyGoalHours, year, errors);
    let backupDownloadedOn: string | undefined;
    if (raw.backupDownloadedOn !== undefined && raw.backupDownloadedOn !== null) {
      if (typeof raw.backupDownloadedOn !== "string" || !isRealIsoDate(raw.backupDownloadedOn)) {
        push(errors, `${year.label} has a backup date DeductaRoo cannot read.`);
      } else backupDownloadedOn = raw.backupDownloadedOn;
    }
    years[year.id] = {
      dayLogs: validateDays(raw.dayLogs, year, errors),
      expenses: validateExpenses(raw.expenses, year, errors),
      rentalExpenses: validateRentalExpenses(raw.rentalExpenses, year, propertyIds, errors),
      wfhMethod,
      carMethod,
      ...(logbook ? { logbook } : {}),
      ...(wfhMonthlyGoalHours != null ? { wfhMonthlyGoalHours } : {}),
      ...(backupDownloadedOn ? { backupDownloadedOn } : {}),
    };
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      app: "taxtrack",
      version: 1,
      ...(typeof value.exportedAt === "string" ? { exportedAt: value.exportedAt } : {}),
      activeYear,
      settings: { defaultWfhHours, rentalProperties, workDays, holidayState, holidayPromptSeen, localHolidays, dismissedHolidays, gamificationEnabled, rentalsPromptSeen, ...(tripPresets.length > 0 ? { tripPresets } : {}) },
      properties,
      assets,
      years,
    },
  };
}

export function backupForYear(state: AppState, yearId: YearId): BackupFile {
  const file = stateToBackup(state, new Date().toISOString());
  file.activeYear = yearId;
  for (const year of FINANCIAL_YEARS) {
    if (year.id === yearId) continue;
    file.years[year.id] = { dayLogs: [], expenses: [], rentalExpenses: [] };
  }
  return file;
}

export async function downloadBackup(state: AppState, yearId: YearId = state.activeYear): Promise<string> {
  const { withReceiptImages } = await import("@/lib/receiptStore");
  const { backupToZipBytes } = await import("@/lib/backupZip");
  const { receiptExportPaths } = await import("@/lib/receiptFilename");
  const { buildTaxTrackPdfBlob } = await import("@/lib/generateTaxTrackReport");
  const { buildTaxTrackWorkbook } = await import("@/lib/reportWorkbook");
  const year = yearById(yearId);
  const source = state.years[yearId];
  const file = await withReceiptImages(backupForYear(state, yearId));
  const imaged = file.years[yearId].expenses;
  const options = {
    rentals: state.settings.rentalProperties === true,
    properties: state.properties ?? [],
    assets: file.assets ?? state.assets ?? [],
    receiptPaths: receiptExportPaths(imaged, file.assets ?? []),
  };
  const data = {
    ...source,
    expenses: imaged,
    rentalExpenses: options.rentals ? (source.rentalExpenses ?? []) : [],
  };
  const prepared = new Date();
  const [pdfBlob, workbook] = await Promise.all([
    buildTaxTrackPdfBlob(year, data, options),
    Promise.resolve(buildTaxTrackWorkbook(year, data, prepared, options)),
  ]);
  const pdfBytes = new Uint8Array(await pdfBlob.arrayBuffer());
  const excelBytes = new Uint8Array(workbook.byteLength);
  excelBytes.set(workbook);
  const filename = backupFilename(prepared).replace(/\.json$/, `-${yearId}.zip`);
  const zipped = backupToZipBytes(file, {
    [`DeductaRoo-Report-${yearId}.xlsx`]: excelBytes,
    [`DeductaRoo-Report-${yearId}.pdf`]: pdfBytes,
  });
  const bytes = new Uint8Array(zipped.byteLength);
  bytes.set(zipped);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return filename;
}
