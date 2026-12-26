import type { DepreciatingAsset, Expense, ExpenseCategory } from "@/lib/types";

/** ATO individual tax return question numbers used by DeductaRoo. D6–D8 are unused. */
export type AtoQuestion = "D1" | "D2" | "D3" | "D4" | "D5" | "D9" | "D10";

export interface AtoMyTaxEntry {
  question: AtoQuestion;
  /** Official myTax / return section title. */
  official: string;
  /** Short name for the Summary pill on a phone. */
  short: string;
}

export const ATO_QUESTIONS: readonly AtoMyTaxEntry[] = [
  { question: "D1", official: "Work-related car expenses", short: "Car expenses" },
  { question: "D2", official: "Work-related travel expenses", short: "Travel expenses" },
  { question: "D3", official: "Work-related clothing, laundry and dry-cleaning expenses", short: "Clothing and laundry" },
  { question: "D4", official: "Work-related self-education expenses", short: "Self-education" },
  { question: "D5", official: "Other work-related expenses", short: "Other work-related expenses" },
  { question: "D9", official: "Gifts or donations", short: "Gifts or donations" },
  { question: "D10", official: "Cost of managing tax affairs", short: "Tax affairs" },
] as const;

const BY_QUESTION = new Map(ATO_QUESTIONS.map((entry) => [entry.question, entry]));

const CATEGORY_QUESTION: Record<ExpenseCategory, AtoQuestion | null> = {
  clothing: "D3",
  laundry: "D3",
  donations: "D9",
  "self-education": "D4",
  tools: "D5",
  subscriptions: "D5",
  energy: "D5",
  phone: "D5",
  internet: "D5",
  stationery: "D5",
  travel: "D2",
  car: "D1",
  "tax-affairs": "D10",
  other: "D5",
  unsure: null,
};

export const RENTAL_SECTION = "Supplementary section";

export function atoEntry(question: AtoQuestion): AtoMyTaxEntry {
  const entry = BY_QUESTION.get(question);
  if (!entry) throw new Error(`Unknown ATO question ${question}`);
  return entry;
}

export function atoQuestionForCategory(category: ExpenseCategory): AtoQuestion | null {
  return CATEGORY_QUESTION[category];
}

/** Logbook car decline is a car expense. Self-education assets go in D4. Other work assets go in D5. */
export function atoQuestionForAsset(asset: Pick<DepreciatingAsset, "logbookCar" | "selfEducation">): AtoQuestion {
  if (asset.logbookCar) return "D1";
  if (asset.selfEducation) return "D4";
  return "D5";
}

export function atoQuestionForExpense(expense: Pick<Expense, "category">): AtoQuestion | null {
  return atoQuestionForCategory(expense.category);
}

export function atoPill(question: AtoQuestion): string {
  const entry = atoEntry(question);
  return `${entry.question} · ${entry.short}`;
}

export function atoOfficial(question: AtoQuestion): string {
  return atoEntry(question).official;
}

export function atoExportCells(question: AtoQuestion | null): { question: string; section: string } {
  if (!question) return { question: "", section: "Not in the total" };
  return { question, section: atoOfficial(question) };
}
