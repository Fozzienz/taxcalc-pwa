import { assetTreatment, EXPORT_DISCLAIMER, RECORD_KEEPING, type FinancialYear } from "@/lib/ato-rules";
import { expenseClaimCents } from "@/lib/calculations";
import { carClaims, formatKilometres, isCarCost, isCarTrip, logbookCostClaims, summariseLogbook, tripTimes } from "@/lib/car";
import { laundryBasis } from "@/lib/laundry";
import { formatMonth, formatPeriod, formatTimestamp } from "@/lib/dates";
import { deductionCents, formatCents, formatHours, formatWholeDollars, toCents, wholeDollarsFromCents } from "@/lib/money";
import { assetYearClaim, depreciationForPeriod, depreciationMethodLabel } from "@/lib/depreciation";
import { atoExportCells, atoQuestionForAsset, atoQuestionForExpense, RENTAL_SECTION } from "@/lib/atoMyTaxMap";
import { buildSummary, nothingEnteredLine, type AtoRollupRow, type SummaryModel } from "@/lib/summary";
import { categoryById, isRunningCost, modeById, rentalCategoryById, type CarMethod, type DepreciatingAsset, type Expense, type RentalProperty, type WfhMethod, type YearData } from "@/lib/types";

export interface YearReport {
  filenameBase: string;
  yearLabel: string;
  period: string;
  prepared: string;
  summaryRows: Array<{ item: string; detail: string; enter: string; enterDollars: number; atoQuestion: string; myTaxSection: string }>;
  atoRollup: AtoRollupRow[];
  atoRollupNote: string;
  /** Categories with nothing to enter. The day log and the expense list stay complete. */
  emptyNote: string;
  totalEnter: string;
  totalDollars: number;
  hourRows: Array<{ date: string; mode: string; hours: number; counts: string; notes: string }>;
  monthRows: Array<{ month: string; days: number; hours: number; exactCents: number | null; exactLabel: string }>;
  hourNote: string;
  wfhHours: number;
  wfhDays: number;
  wfhMethodLabel: string;
  rateAud: number;
  expenseRows: Array<{
    date: string;
    description: string;
    merchant: string;
    category: string;
    atoQuestion: string;
    myTaxSection: string;
    payment: string;
    amountAud: number;
    workUse: number;
    claimAud: number;
    claimLabel: string;
    amountLabel: string;
    included: string;
    notes: string;
    receiptStatus: string;
    receiptPath: string;
  }>;
  mileageRows: Array<{
    date: string;
    purpose: string;
    vehicle: string;
    atoQuestion: string;
    myTaxSection: string;
    kilometres: number;
    rateLabel: string;
    claimAud: number;
    claimLabel: string;
    receiptStatus: string;
    receiptPath: string;
  }>;
  exclusions: string[];
  footnotes: string[];
  rentalRows: Array<{
    date: string;
    address: string;
    category: string;
    description: string;
    amountAud: number;
    amountLabel: string;
    notes: string;
    receiptStatus: string;
  }> | null;
  assetRows: Array<{
    description: string;
    atoQuestion: string;
    myTaxSection: string;
    purchased: string;
    costLabel: string;
    method: string;
    life: number | "";
    workUse: number;
    daysHeld: number;
    claimAud: number;
    claimLabel: string;
    receiptStatus: string;
    receiptPath?: string;
  }> | null;
}

function auDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${day}/${month}/${year}`;
}

function mileagePurpose(expense: Expense): string {
  const from = expense.tripFrom?.trim() ?? "";
  const to = expense.tripTo?.trim() ?? "";
  const route = from && to ? `${from} to ${to}` : from || to;
  const purpose = expense.description || expense.notes || "Work trip";
  return route ? `${route} · ${purpose}` : purpose;
}

function aud(cents: number): number {
  return Math.round(cents) / 100;
}

function inclusion(expense: Expense, claimCents: number, wfhMethod: WfhMethod, carMethod: CarMethod): string {
  if (isRunningCost(expense.category) && wfhMethod !== "actual") return "No - covered by the fixed rate";
  if (isCarCost(expense) && claimCents <= 0) {
    return carMethod === "logbook" ? "No - logbook needs 12 weeks and a closing odometer" : "No - covered by the cents per km rate";
  }
  if (isCarTrip(expense) && carMethod === "logbook") return "No - kilometres for the logbook, not a dollar claim";
  if (expense.category === "car" && claimCents <= 0) return "No - over 5,000 km for this car";
  if (assetTreatment(expense) === "depreciating") return "No - depreciating asset, not in the total";
  if (expense.category === "unsure") return "No - category not chosen";
  if (expense.category === "donations" && toCents(expense.amount) < 200) return "No - under $2";
  if (expense.category === "donations" && !expense.dgrConfirmed) return "No - DGR not confirmed";
  return "Yes";
}

function enterDollars(summary: SummaryModel, id: string): number {
  const figures = summary.figures;
  if (id === "wfh") return wholeDollarsFromCents(summary.wfhMethod === "actual" ? figures.runningCents : figures.wfhCents);
  if (id === "clothing") return wholeDollarsFromCents(figures.clothing.cents + figures.laundry.cents);
  if (id === "donations") return figures.donations.wholeDollars;
  if (id === "education") return figures.selfEducation.wholeDollars;
  if (id === "other") return wholeDollarsFromCents(figures.tools.cents + figures.subscriptions.cents + figures.other.cents);
  if (id === "car") return figures.car.wholeDollars;
  if (id === "travel") return figures.travel.wholeDollars;
  if (id === "tax") return figures.taxAffairs.wholeDollars;
  if (id === "decline" || id === "decline-car" || id === "decline-education") {
    const enter = summary.blocks.find((block) => block.id === id)?.rows.find((row) => row.label === "Enter")?.value ?? "";
    return Number(enter.replace(/[^0-9-]/g, "")) || 0;
  }
  if (id === "rentals") {
    const enter = summary.blocks.find((block) => block.id === "rentals")?.rows.find((row) => row.label === "Enter")?.value ?? "";
    return Number(enter.replace(/[^0-9-]/g, "")) || 0;
  }
  return 0;
}

function receiptCell(expense: Expense, wfhMethod: WfhMethod, paths: Record<string, string>): { receiptStatus: string; receiptPath: string } {
  const path = expense.receiptId ? paths[expense.receiptId] ?? "" : "";
  if (path) return { receiptStatus: "Attached", receiptPath: path };
  if (isRunningCost(expense.category) && wfhMethod !== "actual") return { receiptStatus: "Covered by the fixed rate", receiptPath: "" };
  return { receiptStatus: "Missing", receiptPath: "" };
}

function monthRowsFor(days: YearData["dayLogs"][string][], year: FinancialYear, wfhMethod: WfhMethod) {
  const buckets = new Map<string, { days: number; tenths: number }>();
  for (const log of days) {
    if (log.mode !== "wfh" || log.hours <= 0) continue;
    const key = log.date.slice(0, 7);
    const bucket = buckets.get(key) ?? { days: 0, tenths: 0 };
    bucket.days += 1;
    bucket.tenths += Math.round(log.hours * 10);
    buckets.set(key, bucket);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, bucket]) => {
      const [yearText, monthText] = key.split("-");
      const exactCents = wfhMethod === "actual" ? null : deductionCents(bucket.tenths, year.wfhCentsPerHour);
      return {
        month: formatMonth(Number(yearText), Number(monthText) - 1),
        days: bucket.days,
        hours: bucket.tenths / 10,
        exactCents,
        exactLabel: exactCents === null ? "" : formatCents(exactCents),
      };
    });
}

export function buildYearReport(
  year: FinancialYear,
  data: YearData,
  prepared = new Date(),
  options: { rentals?: boolean; properties?: readonly RentalProperty[]; assets?: readonly DepreciatingAsset[]; receiptPaths?: Record<string, string> } = {},
): YearReport {
  const summary = buildSummary(year, data, options);
  const wfhMethod: WfhMethod = summary.wfhMethod;
  const days = Object.values(data.dayLogs).sort((a, b) => a.date.localeCompare(b.date));
  const expenses = [...data.expenses].sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description));
  const carMethod: CarMethod = data.carMethod === "logbook" ? "logbook" : "cents";
  const tripClaims =
    carMethod === "logbook"
      ? logbookCostClaims(expenses, summariseLogbook(expenses, data.logbook, prepared.toISOString().slice(0, 10)))
      : carClaims(expenses, year.carCentsPerKm);
  const paths = options.receiptPaths ?? {};
  const workExpenses = expenses.filter((expense) => expense.category !== "car" || isCarCost(expense));
  const carExpenses = expenses.filter((expense) => isCarTrip(expense));

  return {
    filenameBase: `DeductaRoo-Report-${year.id}`,
    yearLabel: year.label,
    period: formatPeriod(year.start, year.end),
    prepared: formatTimestamp(prepared.toISOString()),
    summaryRows: summary.blocks.filter((block) => block.shown).map((block) => {
      const enter = block.rows.find((row) => row.label === "Enter");
      const detail = block.rows
        .filter((row) => row.label !== "Enter" && row.cents !== 0)
        .map((row) => `${row.label}: ${row.value}`)
        .join(". ");
      return {
        item: block.title,
        detail,
        enter: enter?.value ?? formatWholeDollars(0),
        enterDollars: enterDollars(summary, block.id),
        atoQuestion: block.atoQuestion,
        myTaxSection: block.myTaxSection || RENTAL_SECTION,
      };
    }),
    atoRollup: summary.atoRollup,
    atoRollupNote: summary.atoRollupNote,
    emptyNote: nothingEnteredLine(summary.blocks),
    totalEnter: formatWholeDollars(summary.totalDollars),
    totalDollars: summary.totalDollars,
    hourRows: days.map((log) => ({
      date: auDate(log.date),
      mode: modeById(log.mode).label,
      hours: Number.isFinite(log.hours) ? Math.round(log.hours * 10) / 10 : 0,
      counts: log.mode === "wfh" && log.hours > 0 ? "Yes" : "No",
      notes: log.notes,
    })),
    monthRows: monthRowsFor(days, year, wfhMethod),
    hourNote:
      wfhMethod === "actual"
        ? `${formatHours(summary.figures.wfhHours)} hours over ${summary.figures.wfhDays} ${summary.figures.wfhDays === 1 ? "day" : "days"} are the record. Enter ${formatWholeDollars(wholeDollarsFromCents(summary.figures.runningCents))} from the work share of the bills.`
        : `${formatHours(summary.figures.wfhHours)} hours over ${summary.figures.wfhDays} ${summary.figures.wfhDays === 1 ? "day" : "days"} count toward the fixed rate. Exact amount ${formatCents(summary.figures.wfhCents)}. Enter ${formatWholeDollars(summary.figures.wfhDollars)}.`,
    wfhHours: Math.round(summary.figures.wfhHours * 10) / 10,
    wfhDays: summary.figures.wfhDays,
    wfhMethodLabel: wfhMethod === "actual" ? "Actual costs" : "Fixed rate",
    rateAud: aud(year.wfhCentsPerHour),
    expenseRows: workExpenses.map((expense) => {
      const claim = expenseClaimCents(expense, tripClaims, wfhMethod);
      return {
        date: auDate(expense.date),
        description: expense.description,
        merchant: expense.merchant,
        category: categoryById(expense.category).label,
        atoQuestion: atoExportCells(atoQuestionForExpense(expense)).question,
        myTaxSection: atoExportCells(atoQuestionForExpense(expense)).section,
        payment: expense.paymentMethod === "card" ? "Card" : expense.paymentMethod === "cash" ? "Cash" : "Other",
        amountAud: aud(toCents(expense.amount)),
        workUse: expense.workUsePercent,
        claimAud: aud(claim),
        claimLabel: formatCents(claim),
        amountLabel: formatCents(toCents(expense.amount)),
        included: inclusion(expense, claim, wfhMethod, carMethod),
        notes: [expense.laundry ? laundryBasis(expense.laundry) : "", expense.notes].filter(Boolean).join(". "),
        ...receiptCell(expense, wfhMethod, paths),
      };
    }),
    mileageRows: carExpenses.map((expense) => {
      const claim = expenseClaimCents(expense, tripClaims, wfhMethod);
      return {
        date: auDate(expense.date),
        purpose: mileagePurpose(expense),
        vehicle: expense.vehicle,
        atoQuestion: "D1",
        myTaxSection: atoExportCells("D1").section,
        kilometres: (expense.kilometres ?? 0) * tripTimes(expense),
        rateLabel: carMethod === "logbook" ? "Logbook" : `${formatCents(year.carCentsPerKm)} per km`,
        claimAud: aud(claim),
        claimLabel: formatCents(claim),
        ...receiptCell(expense, wfhMethod, paths),
      };
    }),
    exclusions: summary.exclusionRows.length > 0 ? summary.exclusionRows : ["Nothing is held out of the estimate."],
    footnotes: [...summary.footnotes, RECORD_KEEPING, EXPORT_DISCLAIMER],
    rentalRows: options.rentals
      ? [...(data.rentalExpenses ?? [])]
          .sort((a, b) => a.date.localeCompare(b.date) || a.description.localeCompare(b.description))
          .map((expense) => ({
            date: auDate(expense.date),
            address: (options.properties ?? []).find((property) => property.id === expense.propertyId)?.address ?? "Unknown address",
            category: rentalCategoryById(expense.category).label,
            description: expense.description,
            amountAud: aud(toCents(expense.amount)),
            amountLabel: formatCents(toCents(expense.amount)),
            notes: expense.notes,
            receiptStatus: "No file",
          }))
      : null,
    assetRows:
      options.assets && options.assets.length > 0
        ? options.assets.map((asset) => {
            const row = depreciationForPeriod(asset, year.start);
            const book = data.carMethod === "logbook" ? summariseLogbook(data.expenses, data.logbook, prepared.toISOString().slice(0, 10)) : null;
            const claimCents = assetYearClaim(asset, year.start, { applies: data.carMethod === "logbook", share: book?.ready ? book.share : null });
            const immediate = depreciationMethodLabel(asset) === "Immediate deduction";
            const mapped = atoExportCells(atoQuestionForAsset(asset));
            return {
              description: asset.description,
              atoQuestion: mapped.question,
              myTaxSection: mapped.section,
              purchased: auDate(asset.purchased),
              method: asset.logbookCar ? "Logbook car" : depreciationMethodLabel(asset),
              life: immediate ? "" : asset.effectiveLifeYears,
              workUse: asset.logbookCar && book?.percent != null ? book.percent : asset.workUsePercent,
              daysHeld: row?.daysHeld ?? 0,
              claimAud: aud(claimCents),
              claimLabel: formatCents(claimCents),
              costLabel: formatCents(toCents(asset.cost)),
              receiptStatus: asset.receiptId && paths[asset.receiptId] ? "Attached" : asset.receiptId ? "Attached" : "Missing",
              ...(asset.receiptId && paths[asset.receiptId] ? { receiptPath: paths[asset.receiptId] } : {}),
            };
          })
        : null,
  };
}

function csvCell(value: string | number): string {
  const text = String(value);
  if (/[,"\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function csvLine(cells: readonly (string | number)[]): string {
  return cells.map(csvCell).join(",");
}

/** Comma-separated workbook companion, with the same section banners as the Excel file. */
export function buildCsvReport(
  year: FinancialYear,
  data: YearData,
  prepared = new Date(),
  options: { rentals?: boolean; properties?: readonly RentalProperty[]; assets?: readonly DepreciatingAsset[] } = {},
): string {
  const report = buildYearReport(year, data, prepared, options);
  const lines = [
    csvLine(["=== DEDUCTAROO ==="]),
    csvLine(["Product", "DeductaRoo"]),
    csvLine(["Income year", report.yearLabel]),
    csvLine(["Period", report.period]),
    csvLine(["Prepared", report.prepared]),
    csvLine([]),
    csvLine(["=== TOTALS ==="]),
    csvLine(["Item", "ATO question", "myTax section", "Detail", "Whole dollars to enter"]),
    ...report.summaryRows.map((row) => csvLine([row.item, row.atoQuestion, row.myTaxSection, row.detail, row.enterDollars])),
    ...(report.emptyNote ? [csvLine(["Nothing entered", "", "", report.emptyNote])] : []),
    csvLine(["Total to enter", "", "", "", report.totalDollars]),
    csvLine([]),
    csvLine(["=== MYTAX FIGURES BY ATO QUESTION ==="]),
    csvLine(["ATO question", "myTax section", "Whole dollars to enter", "How it adds up"]),
    ...(report.atoRollup.length > 0
      ? report.atoRollup.map((row) => csvLine([row.question, row.section, row.dollars, row.detail]))
      : [csvLine(["Nothing to enter"])]),
    ...(report.atoRollupNote ? [csvLine([report.atoRollupNote])] : []),
    csvLine([]),
    csvLine(["=== WFH MONTHLY ==="]),
    csvLine(["Month", "WFH days", "WFH hours", report.wfhMethodLabel === "Actual costs" ? "Claim" : "Exact amount"]),
    ...report.monthRows.map((row) => csvLine([row.month, row.days, row.hours, row.exactLabel || "See the bills"])),
    csvLine([]),
    csvLine(["=== WFH DAILY LOG ==="]),
    csvLine(["Date", "Mode", "Hours", report.wfhMethodLabel === "Actual costs" ? "Worked from home" : "Counts toward the fixed rate", "Notes"]),
    ...(report.hourRows.length > 0
      ? report.hourRows.map((row) => csvLine([row.date, row.mode, row.hours, row.counts, row.notes]))
      : [csvLine(["No days logged"])]),
    csvLine(["Hours that count", report.hourNote]),
    csvLine(["FY total claim (AUD)", report.summaryRows.find((row) => row.item === "Working from home")?.enterDollars ?? 0]),
    csvLine([]),
    csvLine(["=== EXPENSES ==="]),
    csvLine(["Date", "Description", "Merchant", "Category", "ATO question", "myTax section", "Payment", "Amount (AUD)", "Work use %", "Claim (AUD)", "In the total", "Receipt", "Notes"]),
    ...(report.expenseRows.length > 0
      ? report.expenseRows.map((row) =>
          csvLine([
            row.date,
            row.description,
            row.merchant,
            row.category,
            row.atoQuestion,
            row.myTaxSection,
            row.payment,
            row.amountAud,
            row.workUse,
            row.claimAud,
            row.included,
            row.receiptPath || row.receiptStatus,
            row.notes,
          ]),
        )
      : [csvLine(["No expenses logged"])]),
    csvLine([]),
    ...(report.mileageRows.length > 0
      ? [
          csvLine(["=== MILEAGE ==="]),
          csvLine(["Date", "Purpose", "Vehicle", "ATO question", "myTax section", "Kilometres", "Rate", "Claim (AUD)", "Receipt"]),
          ...report.mileageRows.map((row) => csvLine([row.date, row.purpose, row.vehicle, row.atoQuestion, row.myTaxSection, formatKilometres(row.kilometres), row.rateLabel, row.claimAud, row.receiptPath || row.receiptStatus])),
          csvLine([]),
        ]
      : []),
    csvLine([]),
    ...(report.assetRows
      ? [
          csvLine(["=== DECLINE IN VALUE ==="]),
          csvLine(["Description", "ATO question", "myTax section", "First used", "Method", "Effective life (years)", "Work use %", "Days held", "Claim (AUD)"]),
          ...report.assetRows.map((row) => csvLine([row.description, row.atoQuestion, row.myTaxSection, row.purchased, row.method, row.life, row.workUse, row.daysHeld, row.claimAud])),
          csvLine([]),
        ]
      : []),
    ...(report.rentalRows
      ? [
          csvLine(["=== RENTAL PROPERTIES ==="]),
          csvLine(["Date", "Address", "Category", "Description", "Amount (AUD)", "Notes"]),
          ...(report.rentalRows.length > 0
            ? report.rentalRows.map((row) => csvLine([row.date, row.address, row.category, row.description, row.amountAud, row.notes]))
            : [csvLine(["No rent or rental expenses logged"])]),
          csvLine([]),
        ]
      : []),
    csvLine(["=== NOT IN THE TOTAL ==="]),
    ...report.exclusions.map((line) => csvLine([line])),
    csvLine([]),
    csvLine(["=== NOTES ==="]),
    ...report.footnotes.map((line) => csvLine([line])),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}
