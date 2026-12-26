"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useSyncExternalStore } from "react";
import { ChevronDown, ImagePlus, Receipt } from "lucide-react";
import { assetTreatment, CATEGORY_HINTS, type FinancialYear } from "@/lib/ato-rules";
import { carClaims, logbookCostClaims, summariseLogbook } from "@/lib/car";
import { defaultEntryDate, formatMonth, isRealIsoDate, isWithin } from "@/lib/dates";
import { createId } from "@/lib/id";
import { prepareReceipt, receiptKind, receiptLabel } from "@/lib/receiptImage";
import { ReceiptPreview } from "@/components/ReceiptPreview";
import { ShieldPill } from "@/components/ShieldPill";
import { auditReadiness, expenseNeedsReceipt } from "@/lib/achievements";
import { expenseClaimCents } from "@/lib/calculations";
import { putReceipt, readCachedReceipt, subscribeReceipts } from "@/lib/receiptStore";
import { laundryAmount, laundryBasis, parseLoadCount, parseWeekCount, type LaundryRecord } from "@/lib/laundry";
import { formatCents, formatMoney, portionCents, toCents } from "@/lib/money";
import {
  canShareWork,
  CATEGORIES,
  categoryById,
  isRunningCost,
  PAYMENT_METHODS,
  type CarCostKind,
  type CarLogbook,
  type CarMethod,
  type DepreciatingAsset,
  type Expense,
  type ExpenseCategory,
  type PaymentMethod,
  type TaxAffair,
  type TripPurpose,
  type WfhMethod,
} from "@/lib/types";
import { buttonClass, cx, Field, inputClass, Modal, Panel, TextBox } from "@/components/ui";

interface FormState {
  id: string;
  date: string;
  amount: string;
  category: ExpenseCategory;
  description: string;
  merchant: string;
  paymentMethod: PaymentMethod;
  notes: string;
  dgrConfirmed: boolean;
  isEquipment: boolean;
  workUsePercent: string;
  shareMode: "all" | "percent" | "amount";
  workAmount: string;
  taxAffair: TaxAffair;
  kilometres: string;
  vehicle: string;
  carRecord: "trip" | "cost";
  carCost: CarCostKind;
  tripFrom: string;
  tripTo: string;
  tripPurpose: TripPurpose;
  tripTimes: string;
  laundryMode: "once" | "weekly";
  laundryWork: string;
  laundryMixed: string;
  laundryWeeks: string;
  receiptId: string | null;
  pendingImage: string | null;
  removeReceipt: boolean;
}

function blankForm(year: FinancialYear): FormState {
  return {
    id: "",
    date: defaultEntryDate(year),
    amount: "",
    category: "tools",
    description: "",
    merchant: "",
    paymentMethod: "card",
    notes: "",
    dgrConfirmed: false,
    isEquipment: false,
    workUsePercent: "100",
    shareMode: "all",
    workAmount: "",
    taxAffair: "other",
    kilometres: "",
    vehicle: "",
    carRecord: "trip",
    carCost: "fuel",
    tripFrom: "",
    tripTo: "",
    tripPurpose: "work",
    tripTimes: "1",
    laundryMode: "once",
    laundryWork: "",
    laundryMixed: "",
    laundryWeeks: "52",
    receiptId: null,
    pendingImage: null,
    removeReceipt: false,
  };
}

function fromExpense(expense: Expense): FormState {
  return {
    id: expense.id,
    date: expense.date,
    amount: expense.amount.toFixed(2),
    category: expense.category,
    description: expense.description,
    merchant: expense.merchant,
    paymentMethod: expense.paymentMethod,
    notes: expense.notes,
    dgrConfirmed: expense.dgrConfirmed,
    isEquipment: expense.isEquipment,
    workUsePercent: String(expense.workUsePercent),
    shareMode: typeof expense.workAmount === "number" ? "amount" : expense.workUsePercent < 100 ? "percent" : "all",
    workAmount: typeof expense.workAmount === "number" ? expense.workAmount.toFixed(2) : "",
    taxAffair: expense.taxAffair === "litigation" ? "litigation" : "other",
    kilometres: expense.kilometres == null ? "" : String(expense.kilometres),
    vehicle: expense.vehicle ?? "",
    carRecord: expense.carRecord === "cost" ? "cost" : "trip",
    carCost: expense.carCost ?? "fuel",
    tripFrom: expense.tripFrom ?? "",
    tripTo: expense.tripTo ?? "",
    tripPurpose: expense.tripPurpose === "self-education" ? "self-education" : "work",
    tripTimes: String(expense.tripTimes ?? 1),
    laundryMode: expense.laundry?.weeks ? "weekly" : "once",
    laundryWork: expense.laundry ? String(expense.laundry.workLoads || "") : "",
    laundryMixed: expense.laundry ? String(expense.laundry.mixedLoads || "") : "",
    laundryWeeks: expense.laundry?.weeks ? String(expense.laundry.weeks) : "52",
    receiptId: expense.receiptId,
    pendingImage: null,
    removeReceipt: false,
  };
}

function useReceipt(id: string | null): string | null {
  return useSyncExternalStore(subscribeReceipts, () => readCachedReceipt(id), () => null);
}

export function ExpenseManager({
  year,
  wfhMethod,
  carMethod,
  logbook,
  expenses,
  assets,
  draftDate,
  editingId,
  achievementsEnabled,
  onSave,
  onDelete,
  onDismiss,
}: {
  year: FinancialYear;
  wfhMethod: WfhMethod;
  carMethod: CarMethod;
  logbook: CarLogbook | undefined;
  expenses: Expense[];
  assets: readonly DepreciatingAsset[];
  draftDate: string | null;
  editingId: string | null;
  achievementsEnabled: boolean;
  onSave: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onDismiss?: () => void;
}) {
  const [seenYear, setSeenYear] = useState(year.id);
  const editingExpense = editingId ? expenses.find((item) => item.id === editingId) : undefined;
  const [form, setForm] = useState<FormState>(() => {
    if (editingExpense && editingExpense.category !== "car") return fromExpense(editingExpense);
    const next = blankForm(year);
    return draftDate ? { ...next, date: draftDate } : next;
  });
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openMonths, setOpenMonths] = useState<Set<string> | null>(null);
  const [editorOpen, setEditorOpen] = useState(() => Boolean((editingExpense && editingExpense.category !== "car") || draftDate));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);
  const [viewing, setViewing] = useState<{ src: string; title: string } | null>(null);
  const storedReceipt = useReceipt(form.removeReceipt ? null : form.receiptId);
  const receiptPreview = form.pendingImage ?? storedReceipt;

  if (seenYear !== year.id) {
    setSeenYear(year.id);
    setForm(blankForm(year));
    setEditorOpen(false);
    setError(null);
  }

  const amountValue = Number(form.amount);
  const equipment = form.category === "tools" || ((form.category === "self-education" || form.category === "other") && form.isEquipment);
  const preview =
    Number.isFinite(amountValue) && amountValue > 0
      ? assetTreatment({ category: form.category, amount: amountValue, isEquipment: form.category === "tools" || form.isEquipment })
      : "not-an-asset";
  const workUse = Number(form.workUsePercent);
  const laundryWorkCount = form.category === "laundry" ? parseLoadCount(form.laundryWork) : 0;
  const laundryMixedCount = form.category === "laundry" ? parseLoadCount(form.laundryMixed) : 0;
  const laundryWeekCount = form.laundryMode === "weekly" ? parseWeekCount(form.laundryWeeks) : 1;
  const laundryReady =
    form.category === "laundry" &&
    laundryWorkCount !== null &&
    laundryMixedCount !== null &&
    laundryWeekCount !== null &&
    laundryWorkCount + laundryMixedCount > 0;
  const laundryRecord: LaundryRecord | null = laundryReady
    ? {
        workLoads: laundryWorkCount ?? 0,
        mixedLoads: laundryMixedCount ?? 0,
        ...(form.laundryMode === "weekly" ? { weeks: laundryWeekCount ?? 1 } : {}),
      }
    : null;
  const laundryQuote = laundryRecord ? `${laundryBasis(laundryRecord)} · ${formatMoney(laundryAmount(laundryRecord))}` : "";

  function withLaundry(current: FormState, patch: Partial<FormState>): FormState {
    const next = { ...current, ...patch };
    if (next.category !== "laundry") return next;
    const work = parseLoadCount(next.laundryWork);
    const mixed = parseLoadCount(next.laundryMixed);
    const weeks = next.laundryMode === "weekly" ? parseWeekCount(next.laundryWeeks) : 1;
    if (work === null || mixed === null || weeks === null || work + mixed === 0) return next;
    const amount = laundryAmount({ workLoads: work, mixedLoads: mixed, ...(next.laundryMode === "weekly" ? { weeks } : {}) });
    return { ...next, amount: amount.toFixed(2) };
  }

  function updateCategory(category: ExpenseCategory) {
    setForm((current) => {
      const next: FormState = {
        ...current,
        category,
        dgrConfirmed: category === "donations" ? current.dgrConfirmed : false,
        isEquipment: category === "self-education" || category === "other" ? current.isEquipment : false,
        workUsePercent: canShareWork(category) ? current.workUsePercent : "100",
        shareMode: canShareWork(category) ? current.shareMode : "all",
        taxAffair: category === "tax-affairs" ? current.taxAffair : "other",
        kilometres: "",
        vehicle: "",
        ...(category === "laundry" && current.category !== "laundry" && !current.laundryWork && !current.laundryMixed
          ? { laundryMode: "weekly" as const, laundryWeeks: current.laundryWeeks || "52" }
          : {}),
      };
      return withLaundry(next, {});
    });
  }

  async function attachReceipt(file: File | undefined) {
    if (!file) return;
    setCompressing(true);
    setError(null);
    try {
      const pendingImage = await prepareReceipt(file);
      setForm((current) => ({ ...current, pendingImage, removeReceipt: false }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "That photo could not be prepared.");
    } finally {
      setCompressing(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!isRealIsoDate(form.date) || !isWithin(form.date, year.start, year.end)) {
      setError(`Choose a date inside the ${year.label} income year.`);
      return;
    }
    const description = form.description.trim();
    if (form.category === "car") {
      setError("Add car trips and running costs on Car.");
      return;
    }
    if (!description || description.length > 160) {
      setError("Add a short description.");
      return;
    }
    let amount = Number(form.amount);
    let laundry: LaundryRecord | undefined;
    if (form.category === "laundry") {
      const work = parseLoadCount(form.laundryWork);
      const mixed = parseLoadCount(form.laundryMixed);
      if (work === null || mixed === null) {
        setError("Enter laundry loads as a whole number, up to 99.");
        return;
      }
      if (work + mixed > 0) {
        if (form.laundryMode === "weekly") {
          const weeks = parseWeekCount(form.laundryWeeks);
          if (weeks === null) {
            setError("Enter the weeks as a whole number from 1 to 53.");
            return;
          }
          laundry = { workLoads: work, mixedLoads: mixed, weeks };
        } else {
          laundry = { workLoads: work, mixedLoads: mixed };
        }
        amount = laundryAmount(laundry);
      }
    }
    if (!Number.isFinite(amount) || amount <= 0 || amount > 1_000_000) {
      setError("Enter an amount greater than zero.");
      return;
    }
    const cents = Math.round(amount * 100);
    if (Math.abs(amount * 100 - cents) > 0.001) {
      setError("Use dollars and cents, such as 24.50.");
      return;
    }
    amount = cents / 100;
    let workUsePercent = 100;
    let workAmount: number | undefined;
    if (canShareWork(form.category) && form.shareMode === "percent") {
      const percent = Number(form.workUsePercent);
      if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
        setError("Work use must be a whole percentage from 1 to 100.");
        return;
      }
      workUsePercent = percent;
    }
    if (canShareWork(form.category) && form.shareMode === "amount") {
      const share = Number(form.workAmount);
      if (!Number.isFinite(share) || share < 0 || share > amount) {
        setError("Work dollars cannot be more than the bill.");
        return;
      }
      const shareCents = Math.round(share * 100);
      if (Math.abs(share * 100 - shareCents) > 0.001) {
        setError("Use dollars and cents for the work amount, such as 24.50.");
        return;
      }
      workAmount = shareCents / 100;
    }
    if (form.notes.trim().length > 500) {
      setError("Keep the note to 500 characters.");
      return;
    }
    let receiptId = form.removeReceipt ? null : form.receiptId;
    if (!form.removeReceipt && form.pendingImage) {
      receiptId = receiptId ?? createId();
      try {
        await putReceipt(receiptId, form.pendingImage);
      } catch {
        setError("This browser could not store the receipt file.");
        return;
      }
    }
    const editing = Boolean(form.id);
    onSave({
      id: form.id || createId(),
      date: form.date,
      amount,
      category: form.category,
      description,
      merchant: form.merchant.trim(),
      paymentMethod: form.paymentMethod,
      notes: form.notes.trim(),
      dgrConfirmed: form.category === "donations" ? form.dgrConfirmed : false,
      isEquipment: form.category === "self-education" || form.category === "other" ? form.isEquipment : false,
      workUsePercent,
      ...(workAmount !== undefined ? { workAmount } : {}),
      ...(form.category === "tax-affairs" && form.taxAffair === "litigation" ? { taxAffair: "litigation" as const } : {}),
      kilometres: null,
      vehicle: "",
      ...(laundry ? { laundry } : {}),
      receiptId,
    });
    setForm(blankForm(year));
    setError(null);
    setConfirmDelete(false);
    setEditorOpen(false);
    setOpenMonths((current) => new Set([...(current ?? []), form.date.slice(0, 7)]));
    setSavedNote(editing ? "Expense updated." : "Expense added.");
    onDismiss?.();
  }

  function openNew() {
    const next = blankForm(year);
    setForm(draftDate ? { ...next, date: draftDate } : next);
    setError(null);
    setConfirmDelete(false);
    setEditorOpen(true);
  }

  function openExpense(expense: Expense) {
    setForm(fromExpense(expense));
    setError(null);
    setConfirmDelete(false);
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setForm(blankForm(year));
    setError(null);
    setConfirmDelete(false);
    onDismiss?.();
  }

  const listed = expenses.filter((expense) => expense.category !== "car");
  const visible = listed
    .filter((expense) => {
      const haystack = `${expense.description} ${expense.merchant} ${expense.notes} ${categoryById(expense.category).label}`.toLowerCase();
      return haystack.includes(query.trim().toLowerCase());
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.description.localeCompare(b.description));
  const today = new Date().toISOString().slice(0, 10);
  const tripClaims =
    carMethod === "logbook" ? logbookCostClaims(expenses, summariseLogbook(expenses, logbook, today)) : carClaims(expenses, year.carCentsPerKm);
  const audit = auditReadiness({
    year,
    data: { dayLogs: {}, expenses, wfhMethod, carMethod, logbook },
    assets,
    asOf: today,
  });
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

  function toggleMonth(key: string) {
    setOpenMonths((current) => {
      const base = current ?? new Set(searching ? monthGroups.map(([id]) => id) : newestMonth ? [newestMonth] : []);
      const next = new Set(base);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const editorTitle = form.id ? form.description.trim() || "Edit expense" : "Add expense";

  return (
    <div className="space-y-4">
      <Panel>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <Receipt className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" size={18} aria-hidden />
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Receipts and expenses</h2>
              <p className="mt-1 text-sm leading-6 text-fog">
                Card payments and cash expenses for {year.label}. Work kilometres are on Car. A tool over $300 stays out of this total. Add it under Assets for the yearly decline in value.
              </p>
              {achievementsEnabled ? (
                <p className="mt-2 text-sm text-fog">
                  Audit readiness {audit.percent}% · {audit.shielded} of {audit.needed} claimed items that need a receipt have one.
                </p>
              ) : null}
            </div>
          </div>
          <button type="button" className={cx(buttonClass.primary, "shrink-0")} onClick={openNew}>
            Add expense
          </button>
        </div>
        {savedNote ? <p className="mt-3 text-sm text-mint">{savedNote}</p> : null}
      </Panel>
      {editorOpen ? (
      <Modal wide title={editorTitle} onClose={closeEditor}>
        <form onSubmit={save} autoComplete="off">
          <Field label="Category" hint={CATEGORY_HINTS[form.category]}>
            <select className={inputClass} value={form.category} onChange={(event) => updateCategory(event.target.value as ExpenseCategory)}>
              {CATEGORIES.filter((category) => category.id !== "car" && (wfhMethod === "actual" || !isRunningCost(category.id) || category.id === form.category)).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Description" required>
              <TextBox
                required
                maxLength={160}
                value={form.description}
                placeholder={form.category === "laundry" && form.laundryMode === "weekly" ? "Work laundry for the year" : form.category === "laundry" ? "One wash" : "Desk chair"}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>
            <Field label="Date" required>
              <input className={inputClass} type="date" required min={year.start} max={year.end} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </Field>
            <Field
              label="Amount (AUD)"
              required
              hint={
                laundryQuote
                  ? `${laundryQuote}. Clear the loads to type a different amount, such as dry cleaning.`
                  : form.category === "laundry"
                    ? "Leave the loads blank to type a dollar amount, such as dry cleaning."
                    : "Full cost for equipment. Work-related amount for other expenses."
              }
            >
              <TextBox inputMode="decimal" placeholder="0.00" readOnly={Boolean(laundryRecord)} value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
            </Field>
            {canShareWork(form.category) ? (
              <Field label="Work share" hint={equipment ? "The $300 test uses the full cost. The claim uses this share." : "Leave this on all of it when the expense is fully for work."}>
                <select className={inputClass} value={form.shareMode} onChange={(event) => setForm({ ...form, shareMode: event.target.value as FormState["shareMode"] })}>
                  <option value="all">All of it</option>
                  <option value="percent">A percentage</option>
                  <option value="amount">A dollar amount</option>
                </select>
              </Field>
            ) : null}
            {canShareWork(form.category) && form.shareMode === "percent" ? (
              <Field label="Work use %">
                <TextBox inputMode="numeric" value={form.workUsePercent} onChange={(event) => setForm({ ...form, workUsePercent: event.target.value })} />
              </Field>
            ) : null}
            {canShareWork(form.category) && form.shareMode === "amount" ? (
              <Field label="Work dollars" hint="The part of the bill that was for work.">
                <TextBox inputMode="decimal" placeholder="0.00" value={form.workAmount} onChange={(event) => setForm({ ...form, workAmount: event.target.value })} />
              </Field>
            ) : null}
            {form.category === "tax-affairs" ? (
              <Field label="Type" hint="ATO interest is left out. The ATO prefills that.">
                <select className={inputClass} value={form.taxAffair} onChange={(event) => setForm({ ...form, taxAffair: event.target.value as TaxAffair })}>
                  <option value="other">Other costs of managing tax affairs</option>
                  <option value="litigation">Litigation</option>
                </select>
              </Field>
            ) : null}
            <Field label="Paid by">
              <select className={inputClass} value={form.paymentMethod} onChange={(event) => setForm({ ...form, paymentMethod: event.target.value as PaymentMethod })}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.id} value={method.id}>
                    {method.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Merchant" hint="Optional.">
              <TextBox maxLength={80} value={form.merchant} onChange={(event) => setForm({ ...form, merchant: event.target.value })} />
            </Field>
          </div>
          {form.category === "laundry" ? (
            <div className="mt-3">
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-ink p-1" role="group" aria-label="Laundry entry">
                {(
                  [
                    ["weekly", "Each week"],
                    ["once", "This wash"],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={form.laundryMode === value}
                    className={form.laundryMode === value ? "focus-ring rounded-md bg-mint px-3 py-2 text-sm font-semibold text-ink" : "focus-ring rounded-md px-3 py-2 text-sm font-semibold text-fog"}
                    onClick={() => setForm((current) => withLaundry(current, { laundryMode: value, laundryWeeks: current.laundryWeeks || "52" }))}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs leading-5 text-fog">
                {form.laundryMode === "weekly"
                  ? "The usual week. Lower the weeks for leave, or a stretch with no laundry. For a different week, take it out of the weeks and add that wash on its own."
                  : "One wash on its own. Use this as well as a weekly pattern when a week does not fit."}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field label={form.laundryMode === "weekly" ? "Work-only loads a week" : "Work-only loads"} hint="$1 a load. Eligible work clothes only.">
                  <TextBox inputMode="numeric" value={form.laundryWork} onChange={(event) => setForm((current) => withLaundry(current, { laundryWork: event.target.value }))} />
                </Field>
                <Field label={form.laundryMode === "weekly" ? "Mixed loads a week" : "Mixed loads"} hint="50 cents a load. Private clothes in the same wash.">
                  <TextBox inputMode="numeric" value={form.laundryMixed} onChange={(event) => setForm((current) => withLaundry(current, { laundryMixed: event.target.value }))} />
                </Field>
                {form.laundryMode === "weekly" ? (
                  <Field label="Weeks" hint="A full year is 52. Use fewer for leave or time you were not working.">
                    <TextBox inputMode="numeric" value={form.laundryWeeks} onChange={(event) => setForm((current) => withLaundry(current, { laundryWeeks: event.target.value }))} />
                  </Field>
                ) : null}
              </div>
            </div>
          ) : null}
          <Field label="Note">
            <TextBox maxLength={500} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
          </Field>

          {form.category === "donations" ? (
            <label className="mt-3 flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 size-4 accent-[var(--mint)]" checked={form.dgrConfirmed} onChange={(event) => setForm({ ...form, dgrConfirmed: event.target.checked })} />
              <span>This organisation is a deductible gift recipient. Until you confirm, the gift stays out of the total.</span>
            </label>
          ) : null}

          {form.category === "self-education" || form.category === "other" ? (
            <label className="mt-3 flex items-start gap-3 text-sm">
              <input type="checkbox" className="mt-1 size-4 accent-[var(--mint)]" checked={form.isEquipment} onChange={(event) => setForm({ ...form, isEquipment: event.target.checked })} />
              <span>This is equipment, so the $300 test applies.</span>
            </label>
          ) : null}

          <div
            className={cx("mt-4 rounded-xl border p-3", dragOver ? "border-dashed border-mint" : "border-line")}
            onDragEnter={(event) => {
              event.preventDefault();
              dragDepth.current += 1;
              setDragOver(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              dragDepth.current -= 1;
              if (dragDepth.current <= 0) {
                dragDepth.current = 0;
                setDragOver(false);
              }
            }}
            onDrop={(event: DragEvent<HTMLDivElement>) => {
              event.preventDefault();
              dragDepth.current = 0;
              setDragOver(false);
              const file = event.dataTransfer.files?.[0];
              if (file) void attachReceipt(file);
            }}
          >
            <p className="text-sm font-medium">Receipt or invoice</p>
            <p className="mt-1 text-xs leading-5 text-fog">Drop a photo, PDF, or Word file. It is encrypted with your records before upload, and it travels with a backup.</p>
            {dragOver ? <p className="mt-2 text-sm text-mint">Drop the file to attach it</p> : null}
            {receiptPreview ? (
              <button type="button" className="mt-3 block text-left" onClick={() => setViewing({ src: receiptPreview, title: form.description.trim() || "Receipt" })}>
                <ReceiptBody src={receiptPreview} compact />
              </button>
            ) : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <label className={cx(buttonClass.ghost, "cursor-pointer", compressing && "opacity-50")}>
                <ImagePlus size={16} /> {compressing ? "Preparing file…" : receiptPreview ? "Replace file" : "Attach file"}
                <input
                  className="sr-only"
                  type="file"
                  accept="image/*,.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  disabled={compressing}
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    void attachReceipt(file);
                  }}
                />
              </label>
              {receiptPreview ? (
                <button type="button" className={buttonClass.ghost} onClick={() => setForm((current) => ({ ...current, pendingImage: null, removeReceipt: true }))}>
                  Remove file
                </button>
              ) : null}
            </div>
          </div>

          {preview === "immediate" && Number.isFinite(workUse) ? (
            <p className="mt-3 text-sm text-fog">$300 or under · immediate write-off of {formatMoney(portionCents(amountValue, workUse) / 100)}</p>
          ) : null}
          {preview === "depreciating" ? (
            <p className="mt-3 text-sm text-fog">Over $300 · the full price stays out of this total. Add it under Assets for the yearly claim.</p>
          ) : null}
          {form.category === "donations" && Number.isFinite(amountValue) && amountValue > 0 && amountValue < 2 ? (
            <p className="mt-3 text-sm text-fog">Under $2 · this gift stays out of the total.</p>
          ) : null}
          {error ? <p className="mt-3 text-sm text-rose">{error}</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {form.id ? (
              confirmDelete ? (
                <button
                  className={buttonClass.danger}
                  type="button"
                  onClick={() => {
                    onDelete(form.id);
                    closeEditor();
                  }}
                >
                  Confirm delete
                </button>
              ) : (
                <button className={buttonClass.danger} type="button" onClick={() => setConfirmDelete(true)}>
                  Delete
                </button>
              )
            ) : null}
            <button className={buttonClass.ghost} type="button" onClick={closeEditor}>
              Cancel
            </button>
            <button className={buttonClass.primary} type="submit" disabled={compressing}>
              Save
            </button>
          </div>
        </form>
      </Modal>
      ) : null}

      <div className="space-y-3">
        {listed.length > 0 ? (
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
            <p className="text-sm text-fog">
              {listed.length === 0 ? "No expenses yet." : "Nothing matches that search."}
            </p>
          </Panel>
        ) : (
          monthGroups.map(([key, items]) => {
            const [yearText, monthText] = key.split("-");
            const label = formatMonth(Number(yearText), Number(monthText) - 1);
            const cents = items.reduce((sum, expense) => sum + toCents(expense.amount), 0);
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
                      return (
                        <li key={expense.id} className="border-b border-line last:border-b-0">
                          <button type="button" className="w-full px-4 py-2.5 text-left" onClick={() => openExpense(expense)}>
                            <span className="flex items-center gap-2">
                              <p className="text-sm font-semibold">{expense.description}</p>
                              {achievementsEnabled && expenseNeedsReceipt(expense, expenseClaimCents(expense, tripClaims, wfhMethod), wfhMethod, carMethod) ? (
                                <ShieldPill shielded={Boolean(expense.receiptId)} />
                              ) : null}
                            </span>
                            <p className="mt-0.5 text-xs text-fog">
                              {`${expense.date.split("-").reverse().join("/")} · ${formatCents(toCents(expense.amount))} · ${categoryById(expense.category).label}${expense.laundry ? ` · ${laundryBasis(expense.laundry)}` : ""}${expense.category === "tax-affairs" && expense.taxAffair === "litigation" ? " · Litigation" : ""}${expense.merchant ? ` · ${expense.merchant}` : ""}${expense.laundry ? "" : ` · ${expenseStatus(expense)}`}`}
                            </p>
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
      {viewing ? <ReceiptPreview src={viewing.src} title={viewing.title} onClose={() => setViewing(null)} /> : null}
    </div>
  );
}

function ReceiptBody({ src, compact = false }: { src: string; compact?: boolean }) {
  const kind = receiptKind(src);
  const label = receiptLabel(src);
  if (kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={label} className={compact ? "h-16 rounded-md border border-line" : "max-h-[70vh] w-full rounded-lg border border-line object-contain"} />
    );
  }
  return <span className="inline-flex rounded-lg border border-line px-3 py-2 text-sm font-semibold text-amber-700 dark:text-amber-300">{label}</span>;
}

function expenseStatus(expense: Expense): string {
  if (expense.category === "unsure") return "Not in the total";
  const treatment = assetTreatment(expense);
  if (treatment === "depreciating") return "Not in the total";
  if (treatment === "immediate") return expense.workUsePercent === 100 ? "Immediate" : `Immediate · ${expense.workUsePercent}%`;
  if (expense.category === "donations" && toCents(expense.amount) < 200) return "Not deductible";
  if (expense.category === "donations" && !expense.dgrConfirmed) return "Confirm DGR";
  if (typeof expense.workAmount === "number") return `${formatCents(toCents(expense.workAmount))} work`;
  if (canShareWork(expense.category) && expense.workUsePercent < 100) return `${expense.workUsePercent}% work`;
  return PAYMENT_METHODS.find((method) => method.id === expense.paymentMethod)?.label ?? "";
}
