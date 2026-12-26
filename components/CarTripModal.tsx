"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { useSyncExternalStore } from "react";
import { ImagePlus } from "lucide-react";
import type { FinancialYear } from "@/lib/ato-rules";
import { CAR_COSTS, formatKilometres, isCarCost, isCarTrip, vehicleName } from "@/lib/car";
import { defaultEntryDate, isRealIsoDate, isWithin } from "@/lib/dates";
import { createId } from "@/lib/id";
import { formatCents } from "@/lib/money";
import { prepareReceipt, receiptKind, receiptLabel } from "@/lib/receiptImage";
import { putReceipt, readCachedReceipt, subscribeReceipts } from "@/lib/receiptStore";
import {
  PAYMENT_METHODS,
  type CarCostKind,
  type CarMethod,
  type Expense,
  type PaymentMethod,
  type TripPreset,
  type TripPurpose,
} from "@/lib/types";
import { ReceiptPreview } from "@/components/ReceiptPreview";
import { buttonClass, cx, Field, inputClass, Modal, TextBox } from "@/components/ui";

type Kind = "trip" | "cost";

interface TripForm {
  id: string;
  kind: Kind;
  date: string;
  description: string;
  kilometres: string;
  vehicle: string;
  tripFrom: string;
  tripTo: string;
  tripPurpose: TripPurpose;
  tripTimes: string;
  amount: string;
  carCost: CarCostKind;
  paymentMethod: PaymentMethod;
  merchant: string;
  notes: string;
  receiptId: string | null;
  pendingImage: string | null;
  removeReceipt: boolean;
}

function blankTrip(year: FinancialYear, kind: Kind, vehicle: string): TripForm {
  return {
    id: "",
    kind,
    date: defaultEntryDate(year),
    description: "",
    kilometres: "",
    vehicle,
    tripFrom: "",
    tripTo: "",
    tripPurpose: "work",
    tripTimes: "1",
    amount: "",
    carCost: "fuel",
    paymentMethod: "card",
    merchant: "",
    notes: "",
    receiptId: null,
    pendingImage: null,
    removeReceipt: false,
  };
}

function fromExpense(expense: Expense): TripForm {
  return {
    id: expense.id,
    kind: isCarCost(expense) ? "cost" : "trip",
    date: expense.date,
    description: expense.description,
    kilometres: expense.kilometres == null ? "" : String(expense.kilometres),
    vehicle: expense.vehicle ?? "",
    tripFrom: expense.tripFrom ?? "",
    tripTo: expense.tripTo ?? "",
    tripPurpose: expense.tripPurpose === "self-education" ? "self-education" : "work",
    tripTimes: String(expense.tripTimes ?? 1),
    amount: expense.amount ? expense.amount.toFixed(2) : "",
    carCost: expense.carCost ?? "fuel",
    paymentMethod: expense.paymentMethod,
    merchant: expense.merchant,
    notes: expense.notes,
    receiptId: expense.receiptId,
    pendingImage: null,
    removeReceipt: false,
  };
}

function useReceipt(id: string | null): string | null {
  return useSyncExternalStore(subscribeReceipts, () => readCachedReceipt(id), () => null);
}

export function CarTripModal({
  year,
  carMethod,
  expenses,
  presets,
  vehicle,
  editing,
  startKind = "trip",
  onSave,
  onDelete,
  onClose,
}: {
  year: FinancialYear;
  carMethod: CarMethod;
  expenses: readonly Expense[];
  presets: readonly TripPreset[];
  vehicle: string;
  editing: Expense | null;
  startKind?: Kind;
  onSave: (expense: Expense) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<TripForm>(() => (editing ? fromExpense(editing) : blankTrip(year, startKind, vehicle === "Car" ? "" : vehicle)));
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);
  const [viewing, setViewing] = useState<{ src: string; title: string } | null>(null);
  const storedReceipt = useReceipt(form.removeReceipt ? null : form.receiptId);
  const receiptPreview = form.pendingImage ?? storedReceipt;
  const logbookTrip = carMethod === "logbook" && form.kind === "trip";
  const previousTrips = [...expenses]
    .filter((expense) => isCarTrip(expense) && expense.id !== form.id && (expense.kilometres ?? 0) > 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((expense, index, list) => {
      const key = `${expense.tripFrom ?? ""}|${expense.tripTo ?? ""}|${expense.description}|${expense.kilometres}`;
      return list.findIndex((item) => `${item.tripFrom ?? ""}|${item.tripTo ?? ""}|${item.description}|${item.kilometres}` === key) === index;
    });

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
    if (!description || description.length > 160) {
      setError(form.kind === "trip" ? "Add where you went and why." : "Add a short description.");
      return;
    }
    if (form.notes.trim().length > 500) {
      setError("Keep the note to 500 characters.");
      return;
    }
    if (form.vehicle.trim().length > 80) {
      setError("Keep the vehicle name short.");
      return;
    }

    let amount = 0;
    let kilometres: number | null = null;
    let times = 1;
    if (form.kind === "trip") {
      const entered = Number(form.kilometres);
      if (!Number.isFinite(entered) || entered <= 0 || entered > 20_000) {
        setError("Enter the work kilometres for this trip.");
        return;
      }
      const hundredths = Math.round(entered * 100);
      if (Math.abs(entered * 100 - hundredths) > 0.001) {
        setError("Use kilometres to two decimal places, such as 18.5.");
        return;
      }
      if (carMethod === "logbook") {
        const count = Number(form.tripTimes || "1");
        if (!Number.isInteger(count) || count < 1 || count > 99) {
          setError("Times must be a whole number from 1 to 99.");
          return;
        }
        if (form.tripFrom.trim().length > 80 || form.tripTo.trim().length > 80) {
          setError("Keep the from and to short.");
          return;
        }
        times = count;
        kilometres = hundredths / 100;
        amount = 0;
      } else {
        const tripCents = Math.round((hundredths * year.carCentsPerKm) / 100);
        if (tripCents <= 0) {
          setError("That distance is too short to make a claim.");
          return;
        }
        kilometres = hundredths / 100;
        amount = tripCents / 100;
      }
    } else {
      amount = Number(form.amount);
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

    onSave({
      id: form.id || createId(),
      date: form.date,
      amount,
      category: "car",
      description,
      merchant: form.kind === "cost" ? form.merchant.trim() : "",
      paymentMethod: form.paymentMethod,
      notes: form.notes.trim(),
      dgrConfirmed: false,
      isEquipment: false,
      workUsePercent: 100,
      kilometres,
      vehicle: form.kind === "trip" ? form.vehicle.trim() : "",
      ...(form.kind === "trip"
        ? {
            carRecord: "trip" as const,
            tripPurpose: form.tripPurpose,
            ...(logbookTrip && form.tripFrom.trim() ? { tripFrom: form.tripFrom.trim() } : {}),
            ...(logbookTrip && form.tripTo.trim() ? { tripTo: form.tripTo.trim() } : {}),
            ...(logbookTrip && times > 1 ? { tripTimes: times } : {}),
          }
        : { carRecord: "cost" as const, carCost: form.carCost }),
      receiptId,
    });
    onClose();
  }

  const title = form.id ? form.description.trim() || (form.kind === "cost" ? "Edit running cost" : "Edit trip") : form.kind === "cost" ? "Add running cost" : "Add trip";

  return (
    <>
      <Modal wide title={title} onClose={onClose}>
        <form onSubmit={save} autoComplete="off">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={form.kind === "trip" ? "Purpose" : "Description"} required>
              <TextBox
                required
                maxLength={160}
                value={form.description}
                placeholder={form.kind === "cost" ? "Fuel, March" : "Client meeting, Brisbane"}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>
            <Field label="Date" required>
              <input className={inputClass} type="date" required min={year.start} max={year.end} value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </Field>
            {form.kind === "trip" ? (
              <Field label="Kilometres" required hint={carMethod === "logbook" ? "Work kilometres for this trip. A repeat uses Times." : `The ${year.label} rate is ${formatCents(year.carCentsPerKm)} a kilometre.`}>
                <TextBox inputMode="decimal" placeholder="0" value={form.kilometres} onChange={(event) => setForm({ ...form, kilometres: event.target.value })} />
              </Field>
            ) : (
              <Field label="Amount (AUD)" required>
                <TextBox inputMode="decimal" placeholder="0.00" value={form.amount} onChange={(event) => setForm({ ...form, amount: event.target.value })} />
              </Field>
            )}
            {form.kind === "cost" ? (
              <Field label="Cost">
                <select className={inputClass} value={form.carCost} onChange={(event) => setForm({ ...form, carCost: event.target.value as CarCostKind })}>
                  {CAR_COSTS.map((cost) => (
                    <option key={cost.id} value={cost.id}>
                      {cost.label}
                    </option>
                  ))}
                </select>
              </Field>
            ) : logbookTrip ? (
              <Field label="Times" hint="Use this when the same trip happened more than once.">
                <TextBox inputMode="numeric" value={form.tripTimes} onChange={(event) => setForm({ ...form, tripTimes: event.target.value })} />
              </Field>
            ) : (
              <Field label="Vehicle" hint="The 5,000 km cap is per car. Leave this blank if you use one car.">
                <TextBox maxLength={80} placeholder="Car" value={form.vehicle} onChange={(event) => setForm({ ...form, vehicle: event.target.value })} />
              </Field>
            )}
            {form.kind === "cost" ? (
              <>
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
              </>
            ) : null}
          </div>
          {logbookTrip ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="From">
                <TextBox maxLength={80} placeholder="Home" value={form.tripFrom} onChange={(event) => setForm({ ...form, tripFrom: event.target.value })} />
              </Field>
              <Field label="To">
                <TextBox maxLength={80} placeholder="Client" value={form.tripTo} onChange={(event) => setForm({ ...form, tripTo: event.target.value })} />
              </Field>
              <Field label="Why">
                <select className={inputClass} value={form.tripPurpose} onChange={(event) => setForm({ ...form, tripPurpose: event.target.value as TripPurpose })}>
                  <option value="work">Work</option>
                  <option value="self-education">Self-education</option>
                </select>
              </Field>
              <Field label="Vehicle" hint="Leave blank if you use one car.">
                <TextBox maxLength={80} placeholder="Car" value={form.vehicle} onChange={(event) => setForm({ ...form, vehicle: event.target.value })} />
              </Field>
            </div>
          ) : null}
          {form.kind === "trip" && presets.length > 0 ? (
            <div className="mt-3">
              <p className="text-sm font-semibold">Quick trips</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={cx(buttonClass.ghost, "min-h-10")}
                    onClick={() =>
                      setForm({
                        ...form,
                        description: preset.label,
                        kilometres: String(preset.kilometres),
                        vehicle: preset.vehicle,
                        tripPurpose: preset.purpose,
                        tripTimes: "1",
                      })
                    }
                  >
                    {preset.label} · {formatKilometres(preset.kilometres)} km
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          {form.kind === "trip" && previousTrips.length > 0 ? (
            <div className="mt-3">
              <Field label="Use a trip again">
                <select
                  className={inputClass}
                  value=""
                  onChange={(event) => {
                    const trip = previousTrips.find((item) => item.id === event.target.value);
                    if (!trip) return;
                    setForm({
                      ...form,
                      description: trip.description,
                      kilometres: trip.kilometres == null ? "" : String(trip.kilometres),
                      tripFrom: trip.tripFrom ?? "",
                      tripTo: trip.tripTo ?? "",
                      tripPurpose: trip.tripPurpose === "self-education" ? "self-education" : "work",
                      tripTimes: "1",
                      vehicle: trip.vehicle ?? "",
                    });
                  }}
                >
                  <option value="">Choose a saved trip</option>
                  {previousTrips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.tripFrom && trip.tripTo ? `${trip.tripFrom} to ${trip.tripTo}` : trip.description}
                      {trip.kilometres ? ` · ${trip.kilometres} km` : ""}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : null}
          <div className="mt-3">
            <Field label="Note">
              <TextBox maxLength={500} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} />
            </Field>
          </div>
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
                <ReceiptThumb src={receiptPreview} />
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
          {form.kind === "trip" && carMethod !== "logbook" && Number.isFinite(Number(form.kilometres)) && Number(form.kilometres) > 0 ? (
            <p className="mt-3 text-sm text-fog">{carPreview(form.kilometres, form.vehicle, expenses, form.id, year.carCentsPerKm)}</p>
          ) : null}
          {logbookTrip ? (
            <p className="mt-3 text-sm text-fog">
              {form.tripPurpose === "self-education" ? "A trip from home or work to the course and back can be claimable. A trip that continues on to work or home after the course is not. " : ""}
              This trip adds kilometres to the logbook. It does not add a dollar amount.
            </p>
          ) : null}
          {form.kind === "cost" ? <p className="mt-3 text-sm text-fog">This cost counts once the logbook is ready. The claim is the work-use percentage of the bill.</p> : null}
          {error ? <p className="mt-3 text-sm text-rose">{error}</p> : null}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {form.id ? (
              confirmDelete ? (
                <button
                  className={buttonClass.danger}
                  type="button"
                  onClick={() => {
                    onDelete(form.id);
                    onClose();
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
            <button className={buttonClass.ghost} type="button" onClick={onClose}>
              Cancel
            </button>
            <button className={buttonClass.primary} type="submit" disabled={compressing}>
              Save
            </button>
          </div>
        </form>
      </Modal>
      {viewing ? <ReceiptPreview src={viewing.src} title={viewing.title} onClose={() => setViewing(null)} /> : null}
    </>
  );
}

function ReceiptThumb({ src }: { src: string }) {
  const kind = receiptKind(src);
  const label = receiptLabel(src);
  if (kind === "image") {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={label} className="h-16 rounded-md border border-line" />
    );
  }
  return <span className="inline-flex rounded-lg border border-line px-3 py-2 text-sm font-semibold text-amber-700 dark:text-amber-300">{label}</span>;
}

function carPreview(kilometres: string, vehicle: string, expenses: readonly Expense[], editingId: string, centsPerKm: number): string {
  const entered = Number(kilometres);
  const hundredths = Math.round(entered * 100);
  const tripCents = Math.round((hundredths * centsPerKm) / 100);
  const name = vehicleName(vehicle);
  const logged = expenses
    .filter((expense) => expense.category === "car" && expense.id !== editingId && vehicleName(expense.vehicle) === name)
    .reduce((sum, expense) => sum + Math.round((expense.kilometres ?? 0) * 100), 0);
  const total = (logged + hundredths) / 100;
  const cap = total > 5000 ? " Only the first 5,000 km for this car count." : "";
  return `${formatKilometres(hundredths / 100)} km × ${formatCents(centsPerKm)} = ${formatCents(tripCents)}.${cap}`;
}
