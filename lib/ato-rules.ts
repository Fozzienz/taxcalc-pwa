import type { ExpenseCategory, YearId } from "@/lib/types";
import { toCents } from "@/lib/money";

/**
 * Figures published for the 2025–26 income year.
 *
 * Working-from-home fixed rate: 70 cents per hour for 2024–25 and 2025–26.
 * From 1 July 2024 the ATO practical compliance guideline uses 70 cents.
 * The rate covers energy, phone, internet, stationery, and computer consumables.
 * Hours must be actual hours for the whole income year. Cents on the deduction
 * are disregarded, not rounded. The worked example 843 hours × 70c is $590.
 *
 * A depreciating asset costing $300 or less can be an immediate deduction when
 * it is used mainly for work. Above $300, or where a set costs more than $300,
 * claim decline in value rather than the full price.
 *
 * Laundry of eligible work clothes: $1 a work-only load, or 50 cents a mixed
 * load, is a common basis. Written evidence is required once laundry is over $150.
 * Gifts must be $2 or more to a deductible gift recipient.
 *
 * Sources: ATO fixed rate method, myTax 2026 other work-related expenses,
 * and the state and territory public holiday lists.
 */

export const WFH_CENTS_PER_HOUR = 70;
export const DEFAULT_WFH_HOURS = 7.6;
export const IMMEDIATE_ASSET_CENTS = 30_000;
export const LAUNDRY_WRITTEN_EVIDENCE_CENTS = 15_000;
export const DONATION_MINIMUM_CENTS = 200;
export const WORK_RELATED_EVIDENCE_CENTS = 30_000;

export interface FinancialYear {
  id: YearId;
  label: string;
  start: string;
  end: string;
  wfhCentsPerHour: number;
  /** ATO cents per kilometre for a car you own or lease. */
  carCentsPerKm: number;
  rateNote: string;
}

export const FINANCIAL_YEARS: readonly FinancialYear[] = [
  {
    id: "2025-26",
    label: "2025–26",
    start: "2025-07-01",
    end: "2026-06-30",
    wfhCentsPerHour: WFH_CENTS_PER_HOUR,
    carCentsPerKm: 88,
    rateNote:
      "The ATO fixed rate for the 2025–26 income year is 70 cents for each hour you actually worked from home. Car expenses use 88 cents a kilometre.",
  },
  {
    id: "2026-27",
    label: "2026–27",
    start: "2026-07-01",
    end: "2027-06-30",
    wfhCentsPerHour: WFH_CENTS_PER_HOUR,
    carCentsPerKm: 91,
    rateNote:
      "DeductaRoo uses 70 cents an hour, the fixed rate published from 1 July 2024 and confirmed for 2024–25 and 2025–26. Confirm the 2026–27 hourly rate before you lodge. Car expenses use 91 cents a kilometre.",
  },
  {
    id: "2027-28",
    label: "2027–28",
    start: "2027-07-01",
    end: "2028-06-30",
    wfhCentsPerHour: WFH_CENTS_PER_HOUR,
    carCentsPerKm: 91,
    rateNote:
      "DeductaRoo uses 70 cents an hour, and 91 cents a kilometre, until the ATO publishes the 2027–28 rates. Confirm both before you lodge.",
  },
] as const;

export const FIXED_RATE_INCLUDES = [
  "Electricity and gas",
  "Mobile and home phone",
  "Home and mobile internet",
  "Stationery and computer consumables",
] as const;

export const DISCLAIMER =
  "DeductaRoo keeps your records. It is not a registered tax agent, it does not give tax or financial advice, and it does not lodge a return. Figures are estimates from what you enter. Check the rates and the figures with the ATO or a registered tax agent before you lodge.";

export const RECORD_KEEPING =
  "Keep this report with the zip of your receipts for five years from the day you lodge. For a depreciating asset, keep the record for five years after your last decline-in-value claim for that asset. On the fixed rate, also keep one bill for electricity, phone, internet, and stationery. On actual costs, keep the bills.";

export const EXPORT_DISCLAIMER =
  "DeductaRoo is a record-keeping organiser, not a registered tax agent and not the ATO. It does not give tax or financial advice and it does not lodge a return. Totals are estimates from what you entered, using the rates stored in the app for this income year. Confirm the rates, your eligibility, and these figures with the ATO or a registered tax agent before you lodge. Keep this file with your records. If the password and the recovery key are both lost, encrypted records in DeductaRoo cannot be recovered.";

export const CATEGORY_HINTS: Record<ExpenseCategory, string> = {
  clothing:
    "Occupation-specific clothing, protective clothing, and compulsory uniforms. Ordinary clothes are not deductible. Enter the work-related cost.",
  laundry:
    "Eligible work clothes only. A common basis is $1 for a work-only load and 50 cents for a mixed load. Claims over $150 need written evidence.",
  donations:
    "Gifts of $2 or more to a deductible gift recipient. Confirm the DGR status before you rely on this figure.",
  "self-education":
    "Study that maintains or improves skills in your current work. HELP and HECS repayments are not deductible. Mark equipment if this is a laptop, desk, or similar asset.",
  tools:
    "The $300 test uses the full cost. At $300 or under, the work-related portion can be an immediate write-off. Over $300, claim decline in value rather than the full price. A set costing more than $300 works the same way.",
  subscriptions:
    "Work-related software, union, or professional subscriptions. Enter your work-related share. Leave out phone, internet, and stationery when this year uses the 70 cent rate.",
  energy: "The work share of electricity and gas used while working from home. Used when this income year is on actual costs.",
  phone: "The work share of mobile and home phone bills. A 4-week pattern is a common way to set the percentage.",
  internet: "The work share of home and mobile internet. A 4-week pattern is a common way to set the percentage.",
  stationery: "Paper, ink, and other computer consumables, for the work share only.",
  travel:
    "Flights, accommodation, and meals for nights away. This is not the drive to your usual workplace, and it is not a meal allowance.",
  car:
    "Work kilometres at this year's cents per kilometre rate, up to 5,000 km for each car. Fuel and decline in value are already in the rate. A logbook is the other choice, on Expenses.",
  "tax-affairs":
    "Tax agent fees, in the year you pay them. Choose litigation, or other costs of managing your tax affairs. ATO interest is left out.",
  other:
    "Other work expenses that do not fit the categories above. Mark equipment if the $300 asset test should apply.",
  unsure: "The date, amount, and receipt are kept. The amount stays out of the total until you choose a category.",
};

export type AssetTreatment = "not-an-asset" | "immediate" | "depreciating";

export function isYearId(value: unknown): value is YearId {
  return value === "2025-26" || value === "2026-27" || value === "2027-28";
}

export function yearById(id: YearId): FinancialYear {
  const year = FINANCIAL_YEARS.find((item) => item.id === id);
  if (!year) throw new Error(`Unknown income year ${id}`);
  return year;
}

export function assetTreatment(expense: {
  category: ExpenseCategory;
  amount: number;
  isEquipment: boolean;
}): AssetTreatment {
  const isAsset =
    expense.category === "tools" ||
    ((expense.category === "self-education" || expense.category === "other") && expense.isEquipment);
  if (!isAsset) return "not-an-asset";
  return toCents(expense.amount) > IMMEDIATE_ASSET_CENTS ? "depreciating" : "immediate";
}
