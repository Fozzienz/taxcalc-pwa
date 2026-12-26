import { yearById } from "@/lib/ato-rules";
import { auditReadiness } from "@/lib/achievements";
import { calculateClaims } from "@/lib/calculations";
import type { DayLog, DepreciatingAsset, Expense, TripPreset, YearData } from "@/lib/types";

export const MARKETING_YEAR = yearById("2026-27");

export const MARKETING_LOGS: Record<string, DayLog> = {
  "2026-12-01": { date: "2026-12-01", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false },
  "2026-12-02": { date: "2026-12-02", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false },
  "2026-12-03": { date: "2026-12-03", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false },
  "2026-12-04": { date: "2026-12-04", mode: "office", hours: 0, notes: "", receiptMarker: false },
};

function marketingTrip(id: string, date: string, description: string, kilometres: number): Expense {
  return {
    id,
    date,
    amount: Math.round(kilometres * MARKETING_YEAR.carCentsPerKm) / 100,
    category: "car",
    description,
    merchant: "",
    paymentMethod: "card",
    notes: "",
    dgrConfirmed: false,
    isEquipment: false,
    workUsePercent: 100,
    kilometres,
    vehicle: "",
    receiptId: null,
  };
}

export const MARKETING_EXPENSES: Expense[] = [
  marketingTrip("trip-regional", "2026-08-12", "Regional office", 286),
  marketingTrip("trip-client", "2026-09-03", "Client visit", 214),
  marketingTrip("trip-supplier", "2026-10-16", "Supplier run", 178),
  marketingTrip("trip-training", "2026-11-06", "Training day", 248),
  marketingTrip("trip-depot", "2026-11-21", "Depot run", 250),
  marketingTrip("trip-site", "2026-12-04", "Site visit", 24),
  {
    id: "chair",
    date: "2026-12-07",
    amount: 180,
    category: "tools",
    description: "Desk chair",
    merchant: "Officeworks",
    paymentMethod: "card",
    notes: "",
    dgrConfirmed: false,
    isEquipment: false,
    workUsePercent: 100,
    kilometres: null,
    vehicle: "",
    receiptId: null,
  },
];

export const MARKETING_ASSETS: DepreciatingAsset[] = [
  {
    id: "monitor",
    description: "Office monitor",
    purchased: "2026-12-01",
    cost: 649,
    effectiveLifeYears: 4,
    workUsePercent: 100,
    method: "prime-cost",
    notes: "",
  },
];

export const MARKETING_PRESETS: TripPreset[] = [{ id: "site", label: "Site visit", kilometres: 24, vehicle: "", purpose: "work" }];

export const MARKETING_YEAR_DATA: YearData = {
  dayLogs: MARKETING_LOGS,
  expenses: MARKETING_EXPENSES,
  wfhMethod: "fixed",
  carMethod: "cents",
};

/** Sample figures from the same claim math as the summary. A fixed date keeps prerender off the clock. */
export function marketingFacts() {
  const figures = calculateClaims({
    centsPerHour: MARKETING_YEAR.wfhCentsPerHour,
    carCentsPerKm: MARKETING_YEAR.carCentsPerKm,
    dayLogs: Object.values(MARKETING_LOGS),
    expenses: MARKETING_EXPENSES,
    wfhMethod: "fixed",
    carMethod: "cents",
    asOf: MARKETING_YEAR.end,
  });
  const audit = auditReadiness({ year: MARKETING_YEAR, data: MARKETING_YEAR_DATA, assets: MARKETING_ASSETS, asOf: MARKETING_YEAR.end });
  return {
    yearLabel: MARKETING_YEAR.label,
    wfhHours: figures.wfhHours,
    wfhDollars: figures.wfhDollars,
    chairDollars: 180,
    carKilometres: figures.carKilometres,
    carDollars: figures.car.wholeDollars,
    carRate: MARKETING_YEAR.carCentsPerKm,
    auditPercent: audit.percent,
    auditNeeded: audit.needed,
  };
}

export const MARKETING_SCREENS = [
  {
    id: "summary",
    title: "Summary",
    detail: "The figures to type into myTax, in whole dollars, for the selected income year.",
  },
  {
    id: "hours",
    title: "Working from home",
    detail: "Hours on the calendar, the fixed-rate or actual-costs switch, the weekly streak, and a monthly goal that stays off until you set one.",
  },
  {
    id: "expenses",
    title: "Expenses",
    detail: "Receipts and the claim for each category. Add expense starts with Category. Car trips are on Car.",
  },
  {
    id: "car",
    title: "Car kilometres",
    detail: "The car method, the track, work kilometres, the claim, Add trip, and a saved quick trip.",
  },
  {
    id: "assets",
    title: "Assets",
    detail: "Gear over $300, this year's decline in value, and the years still to come.",
  },
] as const;

export type MarketingScreenId = (typeof MARKETING_SCREENS)[number]["id"];

export function isMarketingScreen(value: string | undefined): value is MarketingScreenId {
  return MARKETING_SCREENS.some((screen) => screen.id === value);
}
