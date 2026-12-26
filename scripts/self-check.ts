import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { assetTreatment, yearById } from "../lib/ato-rules";
import { backupFilename, backupToState, backupYearWithExpenses, mergeBackups, validateBackup } from "../lib/backup";
import { laundryAmount, laundryBasis } from "../lib/laundry";
import { strToU8, unzipSync, zipSync } from "fflate";
import { PDF_PRINT } from "../lib/pdfPrintTheme";
import { backupFromZipBytes, backupToZipBytes } from "../lib/backupZip";
import { calculateClaims } from "../lib/calculations";
import { calendarCells, financialYearIdFor, isUsualWorkDay, isWeekend, monthsOf, visibleFinancialYears } from "../lib/dates";
import { holidayForDay, holidayOn } from "../lib/holidays";
import { deductionCents, portionCents, toCents } from "../lib/money";
import { atoQuestionForAsset, atoQuestionForCategory } from "../lib/atoMyTaxMap";
import { buildSummary } from "../lib/summary";
import { buildCsvReport, buildYearReport } from "../lib/report";
import { buildTaxTrackWorkbook } from "../lib/reportWorkbook";
import { latestPublishedVersion, parseChangelog, readChangelog } from "../lib/changelog";
import { parseUiTheme } from "../lib/display";
import { getThemeAsset, headerLogo, stackedLogo } from "../lib/themeAssets";
import { summariseRentals } from "../lib/rentals";
import { depreciationSchedule, summariseGear } from "../lib/depreciation";
import { summariseCar, summariseLogbook } from "../lib/car";
import { attachedReceiptCount, auditReadiness, evaluateBadges, expenseFromTripPreset, mileageForCar, monthWfhHours, nextCheckpoint, wfhClaimDollars, wfhWeekStreak, weekStart } from "../lib/achievements";
import { createUserVaultBundle, decryptJson, encryptJson, normalizeRecoveryKey, rewrapVaultForNewPassword, unlockVaultWithPassword, unlockVaultWithRecoveryKey } from "../lib/crypto/vaultCrypto";
import * as XLSX from "xlsx";
import { MARKETING_SCREENS, marketingFacts } from "../lib/marketingSample";
import { isAdminEmail } from "../lib/adminAccess";
import { accountNameFromMetadata, cleanAccountName, namePromptAnswered } from "../lib/accountName";
import type { DepreciatingAsset, Expense, YearData } from "../lib/types";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

const wfhCents = deductionCents(8430, 70);
assert(wfhCents === 59010, `843 hours should be 59010 cents, got ${wfhCents}`);
assert(Math.floor(wfhCents / 100) === 590, "ATO example should disregard cents to $590");
assert(deductionCents(76, 70) === 532, "7.6 hours should be $5.32");
assert(Math.floor(deductionCents(76, 70) / 100) === 5, "7.6 hours should enter as $5");

assert(assetTreatment({ category: "tools", amount: 300, isEquipment: false }) === "immediate", "$300 is an immediate write-off");
assert(assetTreatment({ category: "tools", amount: 300.01, isEquipment: false }) === "depreciating", "$300.01 is depreciating");
assert(assetTreatment({ category: "tools", amount: 400, isEquipment: false }) === "depreciating", "partial work use does not change the $300 test");
assert(portionCents(250, 80) === 20000, "80% of $250 is $200");
assert(assetTreatment({ category: "self-education", amount: 1800, isEquipment: false }) === "not-an-asset", "course fees are not assets");
assert(assetTreatment({ category: "self-education", amount: 1800, isEquipment: true }) === "depreciating", "marked equipment over $300 depreciates");

assert(holidayOn("2026-05-04")?.name === "Labour Day" && holidayOn("2026-05-04")?.scope === "qld", "2026 Labour Day");
assert(holidayOn("2026-08-12") === undefined, "2026 Ekka is not a statewide Queensland holiday");
assert(holidayOn("2026-10-05")?.name === "King's Birthday", "2026 King's Birthday");
assert(holidayOn("2025-10-06")?.scope === "qld", "2025 King's Birthday");
assert(holidayOn("2027-10-04")?.name === "King's Birthday", "2027 King's Birthday");
assert(holidayOn("2025-05-05")?.name === "Labour Day", "2025 Labour Day");
assert(holidayOn("2027-05-03")?.name === "Labour Day", "2027 Labour Day");
assert(holidayOn("2025-08-13") === undefined && holidayOn("2027-08-11") === undefined, "Ekka stays off the statewide list");
assert(holidayOn("2026-11-03", "VIC") === undefined, "Melbourne Cup is not a statewide Victorian holiday");
assert(holidayForDay("2026-08-10", "QLD", { localHolidays: ["2026-08-10"] })?.local === true, "a marked local show day is a holiday");
assert(holidayForDay("2026-05-04", "QLD", { dismissedHolidays: ["2026-05-04"] }) === undefined, "a dismissed statewide holiday is an ordinary day");
assert(holidayOn("2026-01-26")?.scope === "national", "2026 Australia Day");
assert(holidayOn("2025-01-27")?.name === "Australia Day", "2025 Australia Day observed Monday");
assert(holidayOn("2026-04-25")?.name === "Anzac Day", "2026 Anzac Day stays on Saturday");
assert(holidayOn("2027-04-26")?.name === "Anzac Day", "2027 Anzac Day observed Monday");
assert(holidayOn("2027-04-25") === undefined, "25 April 2027 is not the observed holiday");
assert(holidayOn("2028-01-01")?.scope === "national" && holidayOn("2028-01-03")?.scope === "qld", "2028 New Year Saturday gets a Monday holiday");
assert(holidayOn("2028-04-16")?.name === "Easter Sunday", "2028 Easter Sunday");
assert(holidayOn("2028-04-14")?.name === "Good Friday", "2028 Good Friday");
assert(holidayOn("2028-04-25")?.name === "Anzac Day", "2028 Anzac Day stays on Tuesday");
assert(holidayOn("2028-05-01")?.name === "Labour Day", "2028 Labour Day is the first Monday in May");
assert(visibleFinancialYears(new Date(2026, 10, 11)).every((year) => year.id !== "2027-28"), "2027-28 is hidden before it starts");
assert(visibleFinancialYears(new Date(2027, 6, 1)).some((year) => year.id === "2027-28"), "2027-28 appears on 1 July 2027");
assert(financialYearIdFor(new Date(2026, 10, 11)) === "2026-27", "November 2026 is the 2026-27 income year");
assert(financialYearIdFor(new Date(2027, 6, 1)) === "2027-28", "1 July 2027 is the 2027-28 income year");
assert(holidayOn("2026-12-24")?.partDay === true, "Christmas Eve is part-day");
assert(holidayOn("2026-12-28")?.scope === "qld", "2026 additional Boxing Day");
assert(holidayOn("2026-06-08", "NSW")?.name === "King's Birthday" && holidayOn("2026-06-08") === undefined, "the June King's Birthday is New South Wales, not Queensland");
assert(holidayOn("2026-03-09", "VIC")?.name === "Labour Day", "Victoria has its own Labour Day");
assert(isWeekend("2026-04-25") === true, "Anzac Day 2026 is a Saturday");
assert(isWeekend("2026-04-24") === false, "24 April 2026 is a Friday");
assert(isUsualWorkDay("2026-04-24", [1, 2, 3, 4, 5]), "Friday is a usual Monday to Friday");
assert(!isUsualWorkDay("2026-04-25", [1, 2, 3, 4, 5]), "Saturday sits outside Monday to Friday");
assert(isUsualWorkDay("2026-04-25", [2, 3, 4, 5, 6]), "Saturday is a usual day in a Tuesday to Saturday week");

const july = calendarCells(2025, 6);
assert(july[0] === null && july[1]?.day === 1, "1 July 2025 is a Tuesday");
const months = monthsOf("2025-07-01", "2026-06-30");
assert(months.length === 12 && months[0].month === 6 && months[11].month === 5, "financial year has 12 months");
assert(backupFilename(new Date(2026, 10, 11, 17, 42)) === "DeductaRoo-Backup-2026-11-11-1742.json", "backup filename");

function expense(partial: Partial<Expense> & Pick<Expense, "id" | "amount" | "category">): Expense {
  return {
    date: "2025-08-01",
    description: partial.description ?? partial.id,
    merchant: "",
    paymentMethod: "card",
    notes: "",
    dgrConfirmed: false,
    isEquipment: false,
    workUsePercent: 100,
    kilometres: null,
    vehicle: "",
    receiptId: null,
    ...partial,
  };
}

const claims = calculateClaims({
  centsPerHour: 70,
  carCentsPerKm: 88,
  dayLogs: [{ date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false }],
  expenses: [
    expense({ id: "clothes-a", amount: 10.6, category: "clothing" }),
    expense({ id: "clothes-b", amount: 10.6, category: "clothing" }),
    expense({ id: "gift", amount: 2, category: "donations", dgrConfirmed: true }),
    expense({ id: "gift-held", amount: 20, category: "donations" }),
    expense({ id: "gift-small", amount: 1.5, category: "donations", dgrConfirmed: true }),
    expense({ id: "keyboard", amount: 250, category: "tools", workUsePercent: 80 }),
    expense({ id: "monitor", amount: 649, category: "tools", description: "Office monitor" }),
  ],
});
assert(claims.wfhCents === 532 && claims.wfhDollars === 5, "single standard day");
assert(claims.clothing.cents === 2120 && claims.clothing.wholeDollars === 21, "clothing cents are summed before the dollar floor");
assert(claims.donations.cents === 200, "only the confirmed $2 gift is claimable");
assert(claims.tools.cents === 20000, "80% of the $250 keyboard");
assert(claims.depreciating.length === 1 && claims.depreciating[0].description === "Office monitor", "monitor is depreciating");
assert(claims.heldDonations.length === 1 && claims.smallDonations.length === 1, "donation holds");
const actualHome = calculateClaims({
  centsPerHour: 70,
  carCentsPerKm: 88,
  wfhMethod: "actual",
  dayLogs: [{ date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false }],
  expenses: [expense({ id: "phone-bill", amount: 100, category: "phone", workUsePercent: 40 })],
});
assert(actualHome.wfhCents === 0 && actualHome.phone.cents === 4000 && actualHome.runningCents === 4000, "actual costs use the work share of the bill");
const actualHoursOnly = calculateClaims({
  centsPerHour: 70,
  carCentsPerKm: 88,
  wfhMethod: "actual",
  dayLogs: [{ date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false }],
  expenses: [],
});
assert(actualHoursOnly.wfhHours === 7.6 && actualHoursOnly.wfhCents === 0 && actualHoursOnly.runningCents === 0, "actual costs do not turn hours into dollars");
const gapDay = calculateClaims({
  centsPerHour: 70,
  carCentsPerKm: 88,
  dayLogs: [
    { date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false },
    { date: "2025-07-15", mode: "not-working", hours: 0, notes: "", receiptMarker: false },
  ],
  expenses: [],
});
assert(gapDay.wfhCents === 532 && gapDay.wfhDays === 1, "a day not working adds no hours");
const fixedHome = calculateClaims({
  centsPerHour: 70,
  carCentsPerKm: 88,
  dayLogs: [{ date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false }],
  expenses: [expense({ id: "phone-bill", amount: 100, category: "phone", workUsePercent: 40 })],
});
assert(fixedHome.wfhCents === 532 && fixedHome.phone.cents === 0 && fixedHome.runningHeld === 1, "the fixed rate leaves a phone bill out");

const year = yearById("2025-26");
const data: YearData = {
  dayLogs: {
    "2025-07-14": { date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false },
  },
  expenses: [expense({ id: "monitor", amount: 649, category: "tools", description: "Office monitor" }), expense({ id: "gift", amount: 20, category: "donations", dgrConfirmed: true })],
};
const summary = buildSummary(year, data);
assert(summary.totalDollars === 25, `total should be WFH $5 plus donation $20, got ${summary.totalDollars}`);
assert(summary.text.includes("TOTAL TO ENTER: $25"), "summary total text");
assert(summary.text.includes("Office monitor"), "asset stays visible");
assert(summary.text.includes("Cents disregarded"), "whole dollar note");
assert(!summary.text.includes("Enter: $649"), "full asset cost is not an enter amount");

const base = validateBackup({
  app: "daybook",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [
        { date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false },
        { date: "2025-07-16", mode: "office", hours: 0, notes: "local only", receiptMarker: false },
      ],
      expenses: [expense({ id: "exp-1", amount: 40, category: "subscriptions", description: "Software" })],
    },
  },
});
const incoming = validateBackup({
  app: "daybook",
  version: 1,
  exportedAt: "2026-11-11T07:42:00.000Z",
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [
        { date: "2025-07-14", mode: "office", hours: 0, notes: "updated", receiptMarker: true },
        { date: "2025-07-15", mode: "leave", hours: 0, notes: "", receiptMarker: false },
      ],
      expenses: [
        expense({ id: "exp-1", amount: 55, category: "subscriptions", description: "Software" }),
        expense({ id: "exp-2", amount: 12, category: "laundry", description: "Washes" }),
      ],
    },
  },
});
assert(base.ok && incoming.ok, "fixtures should validate");
if (base.ok && incoming.ok) {
  assert(base.data.app === "taxtrack", "older Daybook files are still read");
  const merged = mergeBackups(base.data, incoming.data);
  const days = new Map(merged.years["2025-26"].dayLogs.map((log) => [log.date, log]));
  assert(days.get("2025-07-14")?.mode === "office", "merge updates the same day");
  assert(days.get("2025-07-16")?.notes === "local only", "merge keeps local-only days");
  assert(days.has("2025-07-15"), "merge adds new days");
  const expenses = new Map(merged.years["2025-26"].expenses.map((item) => [item.id, item]));
  assert(expenses.get("exp-1")?.amount === 55 && expenses.has("exp-2"), "merge updates and adds expenses");
}

assert(!validateBackup({ hello: true }).ok, "random JSON is rejected");
assert(!validateBackup({ app: "daybook", version: 1, activeYear: "2025-26", settings: { defaultWfhHours: 7.6 }, years: { "2024-25": { dayLogs: [], expenses: [] } } }).ok, "unknown year is rejected");
const outside = validateBackup({
  app: "daybook",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [{ date: "2025-06-30", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false }],
      expenses: [],
    },
  },
});
assert(!outside.ok, "a day outside the income year is rejected");
assert(toCents(10.6) === 1060, "cents conversion");

const photo = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [{ ...expense({ id: "shot", amount: 12, category: "other" }), receiptImage: "data:image/png;base64,aaaa" }],
    },
  },
});
assert(!photo.ok, "a PNG receipt is rejected");
const jpeg = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [{ ...expense({ id: "shot", amount: 12, category: "other" }), receiptImage: "data:image/jpeg;base64,abcd" }],
    },
  },
});
assert(jpeg.ok && jpeg.data.years["2025-26"].expenses[0]?.receiptImage === "data:image/jpeg;base64,abcd", "a compressed JPEG is kept");
if (jpeg.ok) {
  const zipped = backupToZipBytes(jpeg.data, { "DeductaRoo-Report-2025-26.xlsx": new Uint8Array([1, 2, 3]), "DeductaRoo-Report-2025-26.pdf": new Uint8Array([4, 5]) });
  const packed = unzipSync(zipped);
  assert(packed["DeductaRoo-Report-2025-26.xlsx"]?.length === 3 && packed["DeductaRoo-Report-2025-26.pdf"]?.length === 2, "a year zip carries the excel and pdf");
  const receiptName = Object.keys(packed).find((name) => name.startsWith("receipts/") && name.endsWith(".jpg"));
  assert(Boolean(receiptName?.includes("2025-08-01") && receiptName.includes("_shot_") && receiptName.includes("12.00")), "a receipt is named with the date, description, and amount");
  const saved = JSON.parse(new TextDecoder().decode(packed["deductaroo.json"] ?? new Uint8Array())) as {
    years: Record<string, { expenses: Array<{ receiptId?: string; receiptFile?: string }> }>;
  };
  assert(!packed["taxtrack.json"], "a new year zip names the records deductaroo.json");
  const readme = new TextDecoder().decode(packed["README.txt"] ?? new Uint8Array());
  assert(readme.includes("deductaroo.json"), "the zip readme names deductaroo.json");
  assert(readme.includes("not encrypted"), "the zip readme says the zip is not encrypted");
  assert(!/taxtrack/i.test(readme), "the zip readme does not name the old records file");
  assert(saved.years["2025-26"]?.expenses[0]?.receiptFile === receiptName, "the backup records the receipt path");
  const restored = validateBackup(backupFromZipBytes(zipped));
  assert(restored.ok && restored.data.years["2025-26"].expenses[0]?.receiptImage === "data:image/jpeg;base64,abcd", "a zip backup keeps the receipt file");
  const legacyFiles = { ...packed };
  const legacyId = saved.years["2025-26"]?.expenses[0]?.receiptId ?? "";
  delete legacyFiles[receiptName ?? ""];
  delete legacyFiles["deductaroo.json"];
  legacyFiles[`receipts/${legacyId}.jpg`] = packed[receiptName ?? ""] ?? new Uint8Array();
  const legacyJson = structuredClone(saved) as { years: Record<string, { expenses: Array<{ receiptFile?: string }> }> };
  delete legacyJson.years["2025-26"]?.expenses[0]?.receiptFile;
  legacyFiles["taxtrack.json"] = strToU8(JSON.stringify(legacyJson));
  const legacyRestored = validateBackup(backupFromZipBytes(zipSync(legacyFiles)));
  assert(legacyRestored.ok && legacyRestored.data.years["2025-26"].expenses[0]?.receiptImage === "data:image/jpeg;base64,abcd", "an older receipt filename still restores");
}
const pdf = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [{ ...expense({ id: "invoice", amount: 12, category: "other" }), receiptImage: "data:application/pdf;base64,JVBERg==" }],
    },
  },
});
assert(pdf.ok && pdf.data.years["2025-26"].expenses[0]?.receiptImage?.startsWith("data:application/pdf"), "a PDF invoice is kept");
const word = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2027-28",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2027-28": {
      dayLogs: [],
      expenses: [
        {
          ...expense({ id: "letter", amount: 12, category: "other", date: "2027-08-02" }),
          receiptImage: "data:application/vnd.openxmlformats-officedocument.wordprocessingml.document;base64,UEsDBA==",
        },
      ],
    },
  },
});
assert(word.ok, "a Word invoice in 2027-28 is kept");

const reportYear = yearById("2025-26");
const reportData: YearData = {
  dayLogs: {
    "2025-07-14": { date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "Client work", receiptMarker: false },
    "2025-07-15": { date: "2025-07-15", mode: "office", hours: 8, notes: "", receiptMarker: false },
  },
  expenses: [
    expense({ id: "chair", amount: 80, category: "tools", description: "Desk chair", merchant: "Officeworks", date: "2025-08-02" }),
    expense({ id: "monitor", amount: 450, category: "tools", description: "Monitor", date: "2025-08-03" }),
  ],
};
const reportSummary = buildSummary(reportYear, reportData);
const csv = buildCsvReport(reportYear, reportData, new Date("2026-11-13T09:00:00+10:00"));
assert(csv.charCodeAt(0) === 0xfeff, "the spreadsheet starts with a UTF-8 BOM");
assert(csv.includes("=== DEDUCTAROO ==="), "the spreadsheet names DeductaRoo");
assert(csv.includes("=== WFH MONTHLY ===") && csv.includes("=== WFH DAILY LOG ==="), "the hours section uses a banner");
assert(csv.includes("14/07/2025,Work from home,7.6,Yes,Client work"), "the spreadsheet lists the working-from-home day");
assert(csv.includes("15/07/2025,Office,8,No"), "an office day is listed and does not count");
assert(csv.includes("02/08/2025,Desk chair,Officeworks,Tools / equipment,D5,Other work-related expenses,Card,80,100,80,Yes"), "a claimable expense keeps its amount");
assert(csv.includes('03/08/2025,Monitor,,Tools / equipment,D5,Other work-related expenses,Card,450,100,0,"No - depreciating asset, not in the total"'), "a depreciating asset is excluded");
assert(csv.includes(`Total to enter,,,,${reportSummary.totalDollars}`), "the spreadsheet total matches the on-screen total");
assert(csv.includes("=== MYTAX FIGURES BY ATO QUESTION ===") && csv.includes("D5,Other work-related expenses"), "the spreadsheet lists the ATO question totals");
assert(reportSummary.blocks.some((block) => block.id === "clothing" && !block.shown), "an empty clothing category stays off the summary");
assert(reportSummary.blocks.some((block) => block.id === "wfh" && block.shown), "working from home stays when hours are logged");
assert(!csv.includes("Laundry: $0.00"), "a zero laundry line stays out of the spreadsheet summary");
assert(csv.includes("Nothing entered for"), "the spreadsheet names the empty categories");
assert(reportSummary.totalDollars === 85, "7.6 hours and an $80 chair enter as $85");
const prepared = new Date("2026-11-13T09:00:00+10:00");
const workbook = XLSX.read(buildTaxTrackWorkbook(reportYear, reportData, prepared));
assert(workbook.SheetNames.join("|") === "Summary|WFH Monthly|WFH Daily Log|Expenses|Held out", "the workbook has the DeductaRoo sheets");
const summarySheet = XLSX.utils.sheet_to_csv(workbook.Sheets.Summary);
const expenseSheet = XLSX.utils.sheet_to_csv(workbook.Sheets.Expenses);
assert(summarySheet.includes("DeductaRoo") && summarySheet.includes(String(reportSummary.totalDollars)), "the workbook summary names DeductaRoo and matches the total");
assert(summarySheet.includes("ATO question") && summarySheet.includes("myTax section") && summarySheet.includes("D5"), "the workbook summary names the ATO question");
assert(expenseSheet.includes("ATO question") && expenseSheet.includes("D5"), "the workbook expenses name the ATO question");
assert(summarySheet.includes("Nothing entered"), "the workbook names the empty categories");
assert(!summarySheet.includes('"Clothing, laundry and dry-cleaning",0'), "the workbook summary leaves out a zero category");
assert(expenseSheet.includes("Desk chair") && expenseSheet.includes("Monitor"), "the workbook lists both expenses");
assert(!/badge|achievement|streak|Audit Shielded/i.test(`${csv}\n${summarySheet}\n${expenseSheet}`), "the reports leave badges and achievements out");
const workbookFiles = unzipSync(buildTaxTrackWorkbook(reportYear, reportData, prepared));
const workbookStyles = new TextDecoder().decode(workbookFiles["xl/styles.xml"] ?? new Uint8Array());
assert(!/rgb="FF(?!([0-9A-Fa-f]{2})\1\1)/.test(workbookStyles), "the workbook sets no colour");
for (const [name, value] of Object.entries(PDF_PRINT)) {
  assert(/^#[0-9a-f]{6}$/.test(value) && value[1] === value[3] && value[3] === value[5], `the PDF colour ${name} is greyscale`);
}
assert(pngIsGreyscale("public/deductaroo-logo-print.png") && pngIsGreyscale("public/deductaroo-mark.png"), "the print logos are greyscale");
assert(pngIsOpaque("public/apple-touch-icon.png"), "the Apple touch icon is opaque");
const marketing = marketingFacts();
assert(MARKETING_SCREENS.map((screen) => screen.id).join(",") === "summary,hours,expenses,car,assets", "the marketing pictures are the five real screens");
assert(marketing.wfhHours === 22.8, "the marketing sample keeps the three working-from-home days");
assert(marketing.wfhDollars === 15, "22.8 hours at 70 cents enter as $15");
assert(marketing.carKilometres === 1200 && marketing.carDollars === 1092, "1,200 kilometres at 91 cents enter as $1,092");
assert(readFileSync("app/manifest.ts", "utf8").includes('start_url: "/app"'), "the installed app opens the organiser");
const longReport: YearData = {
  dayLogs: reportData.dayLogs,
  expenses: Array.from({ length: 40 }, (_, index) =>
    expense({
      id: `row-${index}`,
      amount: 12,
      category: "other",
      description: `Stationery pack ${index + 1}`,
      date: "2025-09-01",
    }),
  ),
};
const longExpenses = XLSX.utils.sheet_to_csv(XLSX.read(buildTaxTrackWorkbook(reportYear, longReport, prepared)).Sheets.Expenses);
assert(longExpenses.includes("Stationery pack 1") && longExpenses.includes("Stationery pack 40"), "a long report keeps every expense row");

const rentalData: YearData = {
  dayLogs: {},
  expenses: [],
  rentalExpenses: [
    { id: "rates", propertyId: "home", date: "2025-08-01", amount: 1200.4, category: "council-rates", description: "Council rates", notes: "" },
    { id: "agent", propertyId: "home", date: "2025-09-01", amount: 80, category: "agent-fees", description: "Management", notes: "" },
    { id: "rent", propertyId: "home", date: "2025-08-15", amount: 500, category: "rent", description: "August rent", notes: "" },
  ],
};
const rentalProperties = [{ id: "home", address: "12 Example Street" }];
const hidden = buildSummary(reportYear, rentalData);
const shown = buildSummary(reportYear, rentalData, { rentals: true, properties: rentalProperties });
assert(hidden.totalDollars === 0, "rental expenses stay out of the total while the feature is off");
assert(shown.totalDollars === 1280, "rental expenses are whole dollars in the total while the feature is on");
assert(summariseRentals(rentalData.rentalExpenses ?? [], rentalProperties).cents === 128040, "rental cents are summed before the dollar floor");
assert(summariseRentals(rentalData.rentalExpenses ?? [], rentalProperties).incomeCents === 50000, "rent received stays out of the expense total");
const rentalCsv = buildCsvReport(reportYear, rentalData, prepared, { rentals: true, properties: rentalProperties });
assert(rentalCsv.includes("=== RENTAL PROPERTIES ===") && rentalCsv.includes("12 Example Street") && rentalCsv.includes("Council rates"), "the spreadsheet lists the rental property");
const rentalBook = XLSX.read(buildTaxTrackWorkbook(reportYear, rentalData, prepared, { rentals: true, properties: rentalProperties }));
assert(rentalBook.SheetNames.includes("Rentals"), "the workbook has a rentals sheet when the feature is on");
const kept = validateBackup({ app: "taxtrack", version: 1, activeYear: "2025-26", settings: { defaultWfhHours: 7.6 }, years: { "2025-26": { dayLogs: [], expenses: [] } } });
assert(kept.ok && kept.data.settings.rentalProperties === false && kept.data.properties.length === 0 && kept.data.settings.workDays.join(",") === "1,2,3,4,5", "an older backup without rentals still opens");
assert(kept.ok && kept.data.assets.length === 0, "an older backup without assets still opens");
assert(kept.ok && kept.data.settings.gamificationEnabled === true, "an older backup starts with achievements on");
assert(kept.ok && kept.data.settings.rentalsPromptSeen === true, "an older backup does not ask about rentals again");
assert(kept.ok && kept.data.settings.holidayPromptSeen === false, "an older backup still asks for the state");
assert(kept.ok && kept.data.settings.localHolidays.length === 0 && kept.data.settings.dismissedHolidays.length === 0, "an older backup starts with no local holiday marks");
assert(isAdminEmail("Fozzienz@hotmail.com") && !isAdminEmail("someone@example.com"), "only the admin email opens the admin list");
assert(cleanAccountName("  Ada  Lovelace  ") === "Ada Lovelace" && cleanAccountName("   ") === null, "a name is trimmed and empty names are refused");
assert(accountNameFromMetadata({ full_name: "Ada Lovelace" }) === "Ada Lovelace", "the admin list reads the saved name");
assert(!namePromptAnswered({}) && namePromptAnswered({ name_prompt_seen: true }) && namePromptAnswered({ full_name: "Ada" }), "the name question is asked until it is answered");
const laterCopy = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  laterFlag: true,
  settings: { defaultWfhHours: 7.6, laterSetting: "later", gamificationEnabled: false },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [expense({ id: "kept-expense", amount: 40, category: "subscriptions", description: "Software" })],
      laterYearField: 1,
    },
  },
});
assert(laterCopy.ok && laterCopy.data.settings.gamificationEnabled === false, "a later settings field does not stop the backup opening");
assert(laterCopy.ok && laterCopy.data.years["2025-26"].expenses[0]?.amount === 40, "losing an unknown setting leaves the tax records");
assert(laterCopy.ok && !("laterSetting" in laterCopy.data.settings), "an unknown setting is dropped");
const faq = readFileSync("app/(marketing)/faq/page.tsx", "utf8");
const privacy = readFileSync("components/PrivacyScreen.tsx", "utf8");
assert(faq.includes("it is not encrypted, so an accountant can open it"), "the FAQ says the zip is not encrypted");
assert(privacy.includes("A zip, Excel, or PDF you download is not encrypted"), "the privacy page says a downloaded report is not encrypted");
assert(!validateBackup({ app: "taxtrack", version: 1, activeYear: "2025-26", settings: { defaultWfhHours: 7.6, gamificationEnabled: "yes" }, years: { "2025-26": { dayLogs: [], expenses: [] } } }).ok, "an achievements switch that is not on or off is rejected");
assert(parseUiTheme(null) === "default" && parseUiTheme("retro") === "retro" && parseUiTheme("outback") === "outback" && parseUiTheme("neon") === "default", "the look defaults to Default");
assert(getThemeAsset("retro", "car.svg") === "/assets/retro/car.svg" && getThemeAsset("outback", "car.svg") === "/assets/outback/car.svg", "a themed file stays under that look");
assert(getThemeAsset("default", "road.jpg") === "/assets/default/road.jpg" && getThemeAsset("retro", "road.jpg") === "/assets/retro/road.jpg" && getThemeAsset("outback", "road.jpg") === "/assets/outback/road.jpg", "each look has its own road picture");
assert(headerLogo("default", true) === "/assets/default/logo-mark.svg" && headerLogo("retro", true) === "/assets/retro/logo-mark.svg" && headerLogo("outback", false) === "/assets/outback/logo-horizontal.svg", "the header logo follows the look");
assert(stackedLogo("retro") === "/assets/retro/logo.svg" && stackedLogo("outback") === "/assets/outback/logo.svg", "splash and sign-in use the stacked logo for the look");
assert(kept.ok && !kept.data.settings.tripPresets && kept.data.years["2025-26"].wfhMonthlyGoalHours == null, "an older backup starts with no saved trips and no monthly goal");
const presetFile = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: {
    defaultWfhHours: 7.6,
    tripPresets: [{ id: "home-office", label: "Home to the office", kilometres: 18.5, vehicle: "", purpose: "work" }],
  },
  years: { "2025-26": { dayLogs: [], expenses: [], wfhMonthlyGoalHours: 40 } },
});
assert(presetFile.ok && presetFile.data.settings.tripPresets?.[0]?.kilometres === 18.5 && presetFile.data.years["2025-26"].wfhMonthlyGoalHours === 40, "saved trips and a monthly goal round-trip");
assert(!validateBackup({ app: "taxtrack", version: 1, activeYear: "2025-26", settings: { defaultWfhHours: 7.6, tripPresets: [{ id: "bad", label: "", kilometres: 4, vehicle: "", purpose: "work" }] }, years: { "2025-26": { dayLogs: [], expenses: [] } } }).ok, "a saved trip without a name is rejected");
assert(weekStart("2026-07-01") === "2026-06-29", "a week starts on Monday, including the week that crosses 1 July");
const streakLogs = [
  { date: "2026-06-30", mode: "wfh" as const, hours: 7.6, notes: "", receiptMarker: false },
  { date: "2026-07-02", mode: "wfh" as const, hours: 7.6, notes: "", receiptMarker: false },
  { date: "2026-07-06", mode: "leave" as const, hours: 0, notes: "", receiptMarker: false },
  { date: "2026-07-07", mode: "leave" as const, hours: 0, notes: "", receiptMarker: false },
  { date: "2026-07-08", mode: "leave" as const, hours: 0, notes: "", receiptMarker: false },
  { date: "2026-07-09", mode: "leave" as const, hours: 0, notes: "", receiptMarker: false },
  { date: "2026-07-10", mode: "leave" as const, hours: 0, notes: "", receiptMarker: false },
  { date: "2026-07-14", mode: "wfh" as const, hours: 6, notes: "", receiptMarker: false },
];
assert(wfhWeekStreak({ logs: streakLogs, asOf: "2026-07-16", workDays: [1, 2, 3, 4, 5], holidayState: "QLD", earliest: "2025-07-01" }) === 2, "a leave week is skipped and the current week does not need a day yet");
assert(wfhWeekStreak({ logs: streakLogs, asOf: "2026-07-15", workDays: [1, 2, 3, 4, 5], holidayState: "QLD", earliest: "2025-07-01" }) === 2, "the streak reads both sides of 1 July");
assert(
  wfhWeekStreak({
    logs: streakLogs.filter((log) => log.date < "2026-07-06" || log.date > "2026-07-10"),
    asOf: "2026-07-16",
    workDays: [1, 2, 3, 4, 5],
    holidayState: "QLD",
    localHolidays: ["2026-07-06", "2026-07-07", "2026-07-08", "2026-07-09", "2026-07-10"],
    earliest: "2025-07-01",
  }) === 2,
  "a week of local holidays is skipped",
);
const actualClaim = wfhClaimDollars({
  year: yearById("2025-26"),
  dayLogs: [{ date: "2025-08-01", mode: "wfh", hours: 10, notes: "", receiptMarker: false }],
  expenses: [{ id: "power", date: "2025-08-02", amount: 420, category: "energy", description: "Power", merchant: "", paymentMethod: "card", notes: "", dgrConfirmed: false, isEquipment: false, workUsePercent: 15, kilometres: null, vehicle: "", receiptId: null }],
  wfhMethod: "actual",
});
assert(actualClaim.hours === 10 && actualClaim.dollars === 63, "an actual-costs year uses the claimed running costs");
const fixedClaim = wfhClaimDollars({
  year: yearById("2025-26"),
  dayLogs: [{ date: "2025-08-01", mode: "wfh", hours: 10, notes: "", receiptMarker: false }],
  expenses: [],
  wfhMethod: "fixed",
});
assert(fixedClaim.dollars === 7, "a fixed-rate year uses the hourly claim");
assert(monthWfhHours([{ date: "2025-08-01", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false }], 2025, 7) === 7.6, "monthly hours count only that month");
const mileageCars = [
  { id: "a", date: "2025-08-01", amount: 8.8, category: "car" as const, description: "Site", merchant: "", paymentMethod: "card" as const, notes: "", dgrConfirmed: false, isEquipment: false, workUsePercent: 100, kilometres: 10, vehicle: "Ute", receiptId: null },
  { id: "b", date: "2025-08-02", amount: 17.6, category: "car" as const, description: "Site", merchant: "", paymentMethod: "card" as const, notes: "", dgrConfirmed: false, isEquipment: false, workUsePercent: 100, kilometres: 20, vehicle: "Van", receiptId: null },
];
assert(mileageForCar(mileageCars, 88, "Ute").dollars === 8 && mileageForCar(mileageCars, 88, "Van").kilometres === 20, "the mileage card follows one car");
assert(Math.abs(mileageForCar([{ ...mileageCars[0], kilometres: 466.9, vehicle: "Car" }], 91, "Car").capPercent - 9.338) < 0.001, "466.9 km sits just before the 500 km mark on the 5,000 km track");
assert(nextCheckpoint(466.9)?.mark === 500 && nextCheckpoint(466.9)?.remaining === 33.1, "the next checkpoint is 500 km with 33.1 km to go");
assert(nextCheckpoint(500)?.mark === 1000 && nextCheckpoint(5000) === null, "a mark that is reached moves to the next one, and the cap is the last");
const quick = expenseFromTripPreset({ id: "p", label: "Home to the office", kilometres: 18.5, vehicle: "Ute", purpose: "work" }, "trip-1", "2025-08-04", yearById("2025-26"), "cents");
assert(quick.amount === 16.28 && quick.date === "2025-08-04" && quick.kilometres === 18.5, "a quick trip uses the year rate");

function sampleAsset(overrides: Partial<DepreciatingAsset> = {}): DepreciatingAsset {
  return {
    id: "laptop",
    description: "Laptop",
    purchased: "2025-07-01",
    cost: 2000,
    effectiveLifeYears: 4,
    workUsePercent: 100,
    method: "prime-cost",
    notes: "",
    ...overrides,
  };
}
const prime = depreciationSchedule(sampleAsset());
assert(prime[0]?.claimCents === 50000 && prime[1]?.claimCents === 50000 && prime.length === 4, "prime cost writes off $2,000 as $500 a year");
const receiptYear = yearById("2025-26");
const claimedPhone = expense({ id: "phone", amount: 100, category: "phone", receiptId: "r1" });
const missingUniform = expense({ id: "shirt", amount: 80, category: "clothing" });
const kmTrip = expense({ id: "trip", amount: 8.8, category: "car", kilometres: 10, vehicle: "Car" });
const loadWash = expense({ id: "wash", amount: 1, category: "laundry", laundry: { workLoads: 1, mixedLoads: 0 } });
const unsure = expense({ id: "maybe", amount: 20, category: "unsure" });
assert(attachedReceiptCount([claimedPhone, missingUniform, kmTrip]) === 1, "receipt count means expenses with a receipt attached");
const fixedAudit = auditReadiness({
  year: receiptYear,
  data: { dayLogs: {}, expenses: [claimedPhone, missingUniform, kmTrip, loadWash, unsure], wfhMethod: "fixed", carMethod: "cents" },
  assets: [sampleAsset()],
});
assert(fixedAudit.needed === 2 && fixedAudit.shielded === 0 && fixedAudit.percent === 0, "fixed-rate audit readiness counts the uniform and the laptop, and leaves out the phone, the trip, laundry loads, and not sure yet");
const actualAudit = auditReadiness({
  year: receiptYear,
  data: { dayLogs: {}, expenses: [claimedPhone], wfhMethod: "actual", carMethod: "cents" },
  assets: [],
});
assert(actualAudit.needed === 1 && actualAudit.shielded === 1 && actualAudit.percent === 100, "an actual-costs phone bill with a receipt is audit ready");
const tenReceipts = Array.from({ length: 10 }, (_, index) => expense({ id: `r${index}`, amount: 12, category: "other", receiptId: `id-${index}` }));
const receiptBadges = evaluateBadges({ year: receiptYear, data: { dayLogs: {}, expenses: tenReceipts }, assets: [] });
assert(receiptBadges.find((badge) => badge.id === "receipts-10")?.unlocked === true, "10 attached receipts unlock the receipts pin");
assert(receiptBadges.find((badge) => badge.id === "shoebox-slayer")?.unlocked === false, "10 receipts do not unlock Shoebox Slayer");
function wfhYear(days: number, hours: number, extras: YearData["dayLogs"][string][] = []): YearData {
  const dayLogs: YearData["dayLogs"] = {};
  for (let index = 0; index < days; index += 1) {
    const date = `2025-08-${String(index + 1).padStart(2, "0")}`;
    dayLogs[date] = { date, mode: "wfh", hours, notes: "", receiptMarker: false };
  }
  for (const log of extras) dayLogs[log.date] = log;
  return { dayLogs, expenses: [], wfhMethod: "fixed", carMethod: "cents" };
}
const shortHours = evaluateBadges({ year: receiptYear, data: wfhYear(13, 7.6, [{ date: "2025-08-20", mode: "leave", hours: 7.6, notes: "", receiptMarker: false }]), assets: [] });
assert(calculateClaims({ centsPerHour: 70, carCentsPerKm: 88, dayLogs: Object.values(wfhYear(13, 7.6).dayLogs), expenses: [] }).wfhHours === 98.8, "13 days of 7.6 hours is 98.8 hours");
assert(shortHours.find((badge) => badge.id === "wfh-50-hrs")?.unlocked === true, "98.8 hours unlocks the 50 hour pin");
assert(shortHours.find((badge) => badge.id === "wfh-100-aud")?.unlocked === false, "98.8 hours does not unlock the 100 hour pin");
assert(shortHours.find((badge) => badge.id === "wfh-100-aud")?.progress === "98.8 / 100 h", "the 100 hour pin shows hours still to go");
assert(shortHours.find((badge) => badge.id === "wfh-100-aud")?.label === "100 WFH Hrs", "the old dollar pin is now an hours pin");
const fullHours = evaluateBadges({ year: receiptYear, data: wfhYear(14, 7.6), assets: [] });
assert(fullHours.find((badge) => badge.id === "wfh-100-aud")?.unlocked === true, "106.4 hours unlocks the 100 hour pin");
assert(fullHours.find((badge) => badge.id === "wfh-100-hrs")?.unlocked === true, "106.4 hours also unlocks the core 100 hour badge");
const actualHours = evaluateBadges({
  year: receiptYear,
  data: {
    ...wfhYear(14, 7.6),
    wfhMethod: "actual",
    expenses: [{ id: "power", date: "2025-08-02", amount: 420, category: "energy", description: "Power", merchant: "", paymentMethod: "card", notes: "", dgrConfirmed: false, isEquipment: false, workUsePercent: 50, kilometres: null, vehicle: "", receiptId: null }],
  },
  assets: [],
});
assert(actualHours.find((badge) => badge.id === "wfh-100-aud")?.unlocked === true, "an actual-costs year unlocks the 100 hour pin from hours");
const cheapActual = evaluateBadges({
  year: receiptYear,
  data: {
    dayLogs: { "2025-08-01": { date: "2025-08-01", mode: "wfh", hours: 10, notes: "", receiptMarker: false } },
    expenses: [{ id: "power", date: "2025-08-02", amount: 420, category: "energy", description: "Power", merchant: "", paymentMethod: "card", notes: "", dgrConfirmed: false, isEquipment: false, workUsePercent: 50, kilometres: null, vehicle: "", receiptId: null }],
    wfhMethod: "actual",
    carMethod: "cents",
  },
  assets: [],
});
assert(cheapActual.find((badge) => badge.id === "wfh-100-aud")?.unlocked === false, "a $210 running-cost claim does not unlock the 100 hour pin");
const keptReceipt = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  assets: [{ ...sampleAsset(), receiptId: "asset-file" }],
  years: { "2025-26": { dayLogs: [], expenses: [], backupDownloadedOn: "2026-06-30" } },
});
assert(keptReceipt.ok && keptReceipt.data.assets[0]?.receiptId === "asset-file" && keptReceipt.data.years["2025-26"].backupDownloadedOn === "2026-06-30", "an asset receipt and a backup date round-trip");
const gearTotals = summariseGear([sampleAsset()], "2025-07-01");
assert(gearTotals.gearCents === 200000 && gearTotals.activeCents === 50000 && gearTotals.futureCents === 150000 && !gearTotals.futureSetByLogbook, "gear totals use the purchase price, this year's claim, and later years");
const logbookGear = summariseGear([sampleAsset({ logbookCar: true })], "2025-07-01", { applies: true, share: 0.1 });
assert(logbookGear.activeCents === 5000 && logbookGear.futureCents === 0 && logbookGear.futureSetByLogbook, "a logbook car leaves later years to the logbook");
const diminishing = depreciationSchedule(sampleAsset({ method: "diminishing-value" }));
assert(diminishing[0]?.claimCents === 100000, "diminishing value is $1,000 in the first full year");
const partial = depreciationSchedule(sampleAsset({ method: "diminishing-value", purchased: "2026-01-01" }));
assert(partial[0]?.daysHeld === 181 && partial[0]?.claimCents === 49589, "1 January uses 181 days and $495.89");
assert(buildSummary(reportYear, { dayLogs: {}, expenses: [] }, { assets: [sampleAsset({ method: "diminishing-value", purchased: "2026-01-01" })] }).totalDollars === 495, "the partial-year claim drops the cents");
const immediateAsset = depreciationSchedule(sampleAsset({ cost: 300, purchased: "2025-08-01" }));
assert(immediateAsset.length === 1 && immediateAsset[0]?.claimCents === 30000, "$300 used mainly for work is an immediate deduction");
assert(depreciationSchedule(sampleAsset({ cost: 300.01 })).length > 1, "$300.01 is spread over the effective life");
assert(depreciationSchedule(sampleAsset({ cost: 200, workUsePercent: 50 })).length > 1, "50% work use does not qualify for the immediate deduction");
const half = depreciationSchedule(sampleAsset({ workUsePercent: 50 }));
assert(half[0]?.claimCents === 25000 && half[0]?.closingCents === 150000, "work use reduces the claim while the full decline reduces the value");
const declineSummary = buildSummary(reportYear, { dayLogs: {}, expenses: [] }, { assets: [sampleAsset()] });
assert(declineSummary.totalDollars === 500 && declineSummary.blocks.some((block) => block.id === "decline"), "a full-year prime-cost asset adds $500");
assert(declineSummary.atoRollup.some((row) => row.question === "D5" && row.dollars === 500), "a work asset's decline in value is D5");
assert(atoQuestionForCategory("car") === "D1" && atoQuestionForCategory("clothing") === "D3" && atoQuestionForCategory("donations") === "D9", "categories map to the ATO questions");
assert(atoQuestionForAsset({ logbookCar: true }) === "D1" && atoQuestionForAsset({ selfEducation: true }) === "D4" && atoQuestionForAsset({}) === "D5", "assets map to D1, D4, or D5");
const declineBook = XLSX.read(buildTaxTrackWorkbook(reportYear, { dayLogs: {}, expenses: [] }, prepared, { assets: [sampleAsset()] }));
assert(declineBook.SheetNames.includes("Assets & Depreciation"), "the workbook has a decline sheet when assets exist");
assert(!workbook.SheetNames.includes("Assets & Depreciation"), "the workbook omits the decline sheet when there are no assets");
const declineCsv = buildCsvReport(reportYear, { dayLogs: {}, expenses: [] }, prepared, { assets: [sampleAsset()] });
assert(declineCsv.includes("=== DECLINE IN VALUE ===") && declineCsv.includes("Laptop") && declineCsv.includes("D5"), "the spreadsheet lists the asset");

const carTrip = (id: string, kilometres: number, vehicle = "", date = "2025-08-01") =>
  expense({ id, amount: 1, category: "car", kilometres, vehicle, date, description: id });
const carSummary = summariseCar([carTrip("short", 100)], 88);
assert(carSummary.cents === 8800 && carSummary.dollars === 88, "100 km at 88 cents is $88");
const johan = summariseCar([carTrip("johan", 2514)], 88);
assert(johan.cents === 221232 && johan.dollars === 2212, "2,514 km at 88 cents enters as $2,212");
const cappedKm = summariseCar([carTrip("long", 5085)], 88);
assert(cappedKm.claimKilometres === 5000 && cappedKm.cents === 440000, "kilometres above 5,000 do not increase the claim");
const twoCars = summariseCar([carTrip("ute", 3000, "Ute"), carTrip("hatch", 3000, "Hatch")], 88);
assert(twoCars.cents === 528000, "each car has its own 5,000 km cap");
assert(summariseCar([carTrip("now", 100)], yearById("2026-27").carCentsPerKm).cents === 9100, "2026–27 uses 91 cents a kilometre");
const carOnSummary = buildSummary(reportYear, { dayLogs: {}, expenses: [carTrip("short", 100)] });
assert(carOnSummary.totalDollars === 88 && carOnSummary.blocks.some((block) => block.id === "car"), "car kilometres are in the total");
const logbookReady = summariseLogbook(
  [
    expense({ id: "log-trip", amount: 0, category: "car", kilometres: 100, carRecord: "trip" }),
    expense({ id: "log-fuel", amount: 200, category: "car", carRecord: "cost", carCost: "fuel", description: "Fuel" }),
  ],
  { started: "2025-07-01", openingKilometres: 10000, closingKilometres: 11000 },
  "2025-10-01",
);
assert(logbookReady.ready && logbookReady.percent === 10 && logbookReady.claimCents === 2000 && logbookReady.dollars === 20, "a ready logbook claims 10% of the fuel");
const logbookWaiting = summariseLogbook(
  [expense({ id: "log-fuel-open", amount: 200, category: "car", carRecord: "cost", carCost: "fuel", description: "Fuel" })],
  { started: "2025-07-01", openingKilometres: 10000, closingKilometres: null },
  "2025-10-01",
);
assert(!logbookWaiting.ready && logbookWaiting.claimCents === 0, "a logbook without a closing odometer stays out");
const logbookOnSummary = buildSummary(reportYear, {
  dayLogs: {},
  expenses: [
    expense({ id: "log-trip", amount: 0, category: "car", kilometres: 100, carRecord: "trip" }),
    expense({ id: "log-fuel", amount: 200, category: "car", carRecord: "cost", carCost: "fuel", description: "Fuel" }),
  ],
  carMethod: "logbook",
  logbook: { started: "2025-07-01", openingKilometres: 10000, closingKilometres: 11000 },
});
assert(logbookOnSummary.totalDollars === 20 && logbookOnSummary.blocks.some((block) => block.id === "car" && block.kicker === "Logbook"), "the summary uses the logbook percentage");
const actualYear: YearData = {
  dayLogs: { "2025-07-14": { date: "2025-07-14", mode: "wfh", hours: 7.6, notes: "", receiptMarker: false } },
  expenses: [expense({ id: "phone-actual", amount: 100, category: "phone", workUsePercent: 40, description: "Phone" })],
  wfhMethod: "actual",
};
const actualSummary = buildSummary(reportYear, actualYear);
const actualReport = buildYearReport(reportYear, actualYear);
assert(actualSummary.totalDollars === 40 && actualReport.totalDollars === 40 && actualReport.wfhMethodLabel === "Actual costs", "an actual-costs report matches the summary");
const actualSheet = XLSX.utils.sheet_to_csv(XLSX.read(buildTaxTrackWorkbook(reportYear, actualYear, prepared)).Sheets.Summary);
assert(actualSheet.includes("Actual costs") && actualSheet.includes("40"), "the workbook keeps the actual-costs total");
const logbookYear: YearData = {
  dayLogs: {},
  expenses: [
    expense({ id: "log-trip", amount: 0, category: "car", kilometres: 100, carRecord: "trip" }),
    expense({ id: "log-fuel", amount: 200, category: "car", carRecord: "cost", carCost: "fuel", description: "Fuel" }),
  ],
  carMethod: "logbook",
  logbook: { started: "2025-07-01", openingKilometres: 10000, closingKilometres: 11000 },
};
const logbookReport = buildYearReport(reportYear, logbookYear);
assert(logbookReport.totalDollars === 20 && logbookReport.mileageRows[0]?.rateLabel === "Logbook", "a logbook report matches the summary");
const logbookSheet = XLSX.utils.sheet_to_csv(XLSX.read(buildTaxTrackWorkbook(reportYear, logbookYear, prepared)).Sheets.Summary);
assert(logbookSheet.includes("20"), "the workbook keeps the logbook total");
const keptYear = backupYearWithExpenses(
  {
    dayLogs: [],
    expenses: [],
    rentalExpenses: [],
    wfhMethod: "actual",
    carMethod: "logbook",
    logbook: { started: "2025-07-01", openingKilometres: 10000, closingKilometres: 11000 },
  },
  [],
);
assert(keptYear.wfhMethod === "actual" && keptYear.carMethod === "logbook" && keptYear.logbook?.closingKilometres === 11000, "attaching receipts keeps the year methods");
const methodZip = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [],
      wfhMethod: "actual",
      carMethod: "logbook",
      logbook: { started: "2025-07-01", openingKilometres: 10000, closingKilometres: 11000 },
    },
  },
});
assert(methodZip.ok, "a backup can carry the year methods");
if (methodZip.ok) {
  const restoredMethods = validateBackup(backupFromZipBytes(backupToZipBytes(methodZip.data)));
  assert(
    restoredMethods.ok &&
      restoredMethods.data.years["2025-26"].wfhMethod === "actual" &&
      restoredMethods.data.years["2025-26"].carMethod === "logbook" &&
      restoredMethods.data.years["2025-26"].logbook?.closingKilometres === 11000,
    "a year zip keeps the working-from-home method, car method, and logbook",
  );
}
const fuelOnCents = buildSummary(reportYear, {
  dayLogs: {},
  expenses: [expense({ id: "fuel-only", amount: 200, category: "car", carRecord: "cost", carCost: "fuel", description: "Fuel" })],
});
assert(fuelOnCents.totalDollars === 0 && fuelOnCents.exclusionRows.some((row) => row.includes("cents per kilometre")), "fuel stays out while cents per kilometre is selected");
const shared = buildSummary(reportYear, { dayLogs: {}, expenses: [expense({ id: "half-sub", amount: 100, category: "subscriptions", workUsePercent: 40 })] });
assert(shared.totalDollars === 40, "a private share uses the work percentage");
const sharedDollars = buildSummary(reportYear, { dayLogs: {}, expenses: [expense({ id: "part-sub", amount: 80, category: "subscriptions", workAmount: 25.5 })] });
assert(sharedDollars.totalDollars === 25, "a private share can be work dollars");
const away = buildSummary(reportYear, { dayLogs: {}, expenses: [expense({ id: "flight", amount: 80.4, category: "travel", description: "Flight" })] });
assert(away.totalDollars === 80 && away.blocks.some((block) => block.id === "travel"), "nights away are their own total");
const later = buildSummary(reportYear, { dayLogs: {}, expenses: [expense({ id: "later", amount: 40, category: "unsure", description: "Receipt" })] });
assert(later.totalDollars === 0 && later.exclusionRows.some((row) => row.startsWith("Not sure yet")), "an unlabelled receipt stays out of the total");
const logbookCar = buildSummary(
  reportYear,
  {
    dayLogs: {},
    expenses: [
      expense({ id: "log-trip-car", amount: 0, category: "car", kilometres: 100, carRecord: "trip" }),
      expense({ id: "log-fuel-car", amount: 200, category: "car", carRecord: "cost", carCost: "fuel", description: "Fuel" }),
    ],
    carMethod: "logbook",
    logbook: { started: "2025-07-01", openingKilometres: 10000, closingKilometres: 11000 },
  },
  { assets: [sampleAsset({ id: "car-asset", description: "Car", logbookCar: true })] },
);
assert(logbookCar.totalDollars === 70, "a logbook car uses the logbook percentage for decline in value");
assert(logbookCar.atoRollup.some((row) => row.question === "D1" && row.dollars === 70), "a logbook car's decline in value is added to D1");
assert(logbookCar.blocks.some((block) => block.id === "decline-car" && block.atoQuestion === "D1"), "the car decline block is labelled D1");
const studyAsset = buildSummary(reportYear, { dayLogs: {}, expenses: [] }, { assets: [sampleAsset({ selfEducation: true })] });
assert(studyAsset.totalDollars === 500 && studyAsset.atoRollup.some((row) => row.question === "D4" && row.dollars === 500), "a self-education asset's decline in value is D4");
assert(!studyAsset.blocks.some((block) => block.id === "decline"), "a self-education asset is not listed as D5 decline in value");
const centsCar = buildSummary(reportYear, { dayLogs: {}, expenses: [] }, { assets: [sampleAsset({ id: "car-asset", description: "Car", logbookCar: true })] });
assert(centsCar.totalDollars === 0, "a logbook car stays out while cents per kilometre is selected");
const keptStudy = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  assets: [{ ...sampleAsset(), selfEducation: true }],
  years: { "2025-26": { dayLogs: [], expenses: [] } },
});
assert(keptStudy.ok && keptStudy.data.assets[0]?.selfEducation === true, "a self-education asset flag round-trips");
const keptHolidays = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2026-27",
  settings: {
    defaultWfhHours: 7.6,
    holidayState: "QLD",
    holidayPromptSeen: true,
    localHolidays: ["2026-08-10"],
    dismissedHolidays: ["2026-05-04"],
  },
  years: { "2026-27": { dayLogs: [], expenses: [] } },
});
assert(
  keptHolidays.ok &&
    keptHolidays.data.settings.localHolidays.join(",") === "2026-08-10" &&
    keptHolidays.data.settings.dismissedHolidays.join(",") === "2026-05-04" &&
    backupToState(keptHolidays.data).settings.localHolidays?.[0] === "2026-08-10",
  "a local holiday mark and a dismissed statewide day round-trip",
);
const legacyExpense = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [
        {
          id: "pen",
          date: "2025-08-01",
          amount: 4,
          category: "other",
          description: "Pen",
          merchant: "",
          paymentMethod: "card",
          notes: "",
          dgrConfirmed: false,
          isEquipment: false,
          workUsePercent: 100,
          receiptId: null,
        },
      ],
    },
  },
});
assert(legacyExpense.ok && legacyExpense.data.years["2025-26"].expenses[0]?.kilometres === null, "an expense without kilometres still opens");
assert(laundryAmount({ workLoads: 2, mixedLoads: 0, weeks: 48 }) === 96, "two work-only loads a week for 48 weeks is $96");
assert(laundryAmount({ workLoads: 0, mixedLoads: 2, weeks: 52 }) === 52, "two mixed loads a week for 52 weeks is $52");
assert(laundryAmount({ workLoads: 1, mixedLoads: 1 }) === 1.5, "one of each load is $1.50");
assert(laundryBasis({ workLoads: 2, mixedLoads: 0, weeks: 48 }) === "2 work-only loads a week for 48 weeks", "laundry basis names the weeks");
const laundryFile = validateBackup({
  app: "taxtrack",
  version: 1,
  activeYear: "2025-26",
  settings: { defaultWfhHours: 7.6 },
  years: {
    "2025-26": {
      dayLogs: [],
      expenses: [
        {
          id: "wash",
          date: "2025-08-01",
          amount: 96,
          category: "laundry",
          description: "Work laundry",
          merchant: "",
          paymentMethod: "other",
          notes: "",
          dgrConfirmed: false,
          isEquipment: false,
          workUsePercent: 100,
          receiptId: null,
          laundry: { workLoads: 2, mixedLoads: 0, weeks: 48 },
        },
      ],
    },
  },
});
assert(laundryFile.ok, "a weekly laundry pattern is accepted");
if (laundryFile.ok) assert(backupToState(laundryFile.data).years["2025-26"].expenses[0]?.laundry?.weeks === 48, "a weekly laundry pattern reopens");

const changelog = parseChangelog("## [Unreleased]\n\n### Added\n\n- 2026-11-13 — Rental properties\n");
assert(changelog.releases[0]?.version === "Unreleased" && changelog.releases[0].subsections[0]?.items[0]?.date === "2026-11-13", "the changelog keeps the date on each item");
const published = readChangelog().releases.filter((release) => release.version !== "Unreleased");
assert(published.some((release) => release.version === "0.7.0"), "the published changelog has the production version");
assert(latestPublishedVersion(published) === "0.11.0", "the bell follows the latest published changelog");
assert(
  published.every((release) => release.subsections.every((subsection) => subsection.items.every((item) => !item.date && item.text.length < 90))),
  "published changelog bullets are short and undated",
);

checkVault()
  .then(() => console.log("DeductaRoo checks passed"))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

function paeth(left: number, up: number, upLeft: number): number {
  const estimate = left + up - upLeft;
  const leftGap = Math.abs(estimate - left);
  const upGap = Math.abs(estimate - up);
  const cornerGap = Math.abs(estimate - upLeft);
  return leftGap <= upGap && leftGap <= cornerGap ? left : upGap <= cornerGap ? up : upLeft;
}

function readPng(path: string): { width: number; height: number; bpp: number; pixels: Buffer } {
  const buf = readFileSync(path);
  assert(buf.subarray(0, 8).toString("hex") === "89504e470d0a1a0a", `${path} is a PNG`);
  let offset = 8;
  let width = 0;
  let height = 0;
  let depth = 0;
  let color = 0;
  let interlace = 0;
  const parts: Buffer[] = [];
  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset);
    const type = buf.subarray(offset + 4, offset + 8).toString();
    const data = buf.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      depth = data[8] ?? 0;
      color = data[9] ?? 0;
      interlace = data[12] ?? 0;
    }
    if (type === "IDAT") parts.push(data);
    if (type === "IEND") break;
    offset += 12 + length;
  }
  assert(depth === 8 && interlace === 0, `${path} is an 8-bit PNG`);
  const bpp = color === 6 ? 4 : color === 2 ? 3 : color === 4 ? 2 : color === 0 ? 1 : 0;
  assert(bpp > 0, `${path} uses a readable colour type`);
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * bpp;
  const pixels = Buffer.alloc(height * stride);
  let source = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = raw[source] ?? 0;
    source += 1;
    for (let x = 0; x < stride; x += 1) {
      const left = x >= bpp ? (pixels[y * stride + x - bpp] ?? 0) : 0;
      const up = y > 0 ? (pixels[(y - 1) * stride + x] ?? 0) : 0;
      const upLeft = y > 0 && x >= bpp ? (pixels[(y - 1) * stride + x - bpp] ?? 0) : 0;
      let value = raw[source] ?? 0;
      source += 1;
      if (filter === 1) value = (value + left) & 255;
      else if (filter === 2) value = (value + up) & 255;
      else if (filter === 3) value = (value + Math.floor((left + up) / 2)) & 255;
      else if (filter === 4) value = (value + paeth(left, up, upLeft)) & 255;
      else assert(filter === 0, `${path} uses a readable PNG filter`);
      pixels[y * stride + x] = value;
    }
  }
  return { width, height, bpp, pixels };
}

function pngIsGreyscale(path: string): boolean {
  const image = readPng(path);
  for (let index = 0; index < image.pixels.length; index += image.bpp) {
    const red = image.pixels[index] ?? 0;
    const green = image.bpp === 1 || image.bpp === 2 ? red : (image.pixels[index + 1] ?? 0);
    const blue = image.bpp === 1 || image.bpp === 2 ? red : (image.pixels[index + 2] ?? 0);
    const alpha = image.bpp === 4 ? (image.pixels[index + 3] ?? 0) : image.bpp === 2 ? (image.pixels[index + 1] ?? 0) : 255;
    if (alpha > 20 && Math.max(red, green, blue) - Math.min(red, green, blue) > 8) return false;
  }
  return true;
}

function pngIsOpaque(path: string): boolean {
  const image = readPng(path);
  if (image.bpp !== 4 && image.bpp !== 2) return true;
  const alphaAt = image.bpp === 4 ? 3 : 1;
  for (let index = alphaAt; index < image.pixels.length; index += image.bpp) {
    if ((image.pixels[index] ?? 0) < 255) return false;
  }
  return true;
}

async function checkVault() {
  const bundle = await createUserVaultBundle("correct horse");
  assert(/^DEDUCTAROO(?:-[0-9A-F]{4}){6}$/.test(bundle.recoveryKey), "a new recovery key has the DeductaRoo shape");
  assert(normalizeRecoveryKey(" taxtrack-aaaa-bbbb-cccc-dddd-eeee-ffff ") === "TAXTRACK-AAAA-BBBB-CCCC-DDDD-EEEE-FFFF", "an older recovery key keeps its prefix");
  const encrypted = await encryptJson(bundle.vaultKey, { hours: 7.6 });
  assert(!encrypted.ciphertext.includes("7.6"), "synced text does not contain the hours");
  const passwordKey = await unlockVaultWithPassword("correct horse", bundle.encryptionSalt, bundle.passwordWrappedKey);
  const fromPassword = await decryptJson<{ hours: number }>(passwordKey, encrypted);
  assert(fromPassword.hours === 7.6, "the password unwraps the record");
  const rewrapped = await rewrapVaultForNewPassword(passwordKey, "new horse battery", bundle.encryptionSalt);
  const changedKey = await unlockVaultWithPassword("new horse battery", bundle.encryptionSalt, rewrapped);
  const fromChanged = await decryptJson<{ hours: number }>(changedKey, encrypted);
  assert(fromChanged.hours === 7.6, "a new password unwraps the same record");
  const recoveryKey = await unlockVaultWithRecoveryKey(bundle.recoveryKey, bundle.recoverySalt, bundle.recoveryWrappedKey);
  const fromRecovery = await decryptJson<{ hours: number }>(recoveryKey, encrypted);
  assert(fromRecovery.hours === 7.6, "the recovery key unwraps the record");
}
