"use client";

import { useMemo, useState, type CSSProperties } from "react";
import type { FinancialYear } from "@/lib/ato-rules";
import { expenseFromTripPreset, logbookProgress, mileageForCar, MILEAGE_MARKS, nextCheckpoint } from "@/lib/achievements";
import { CAR_KM_CAP, formatKilometres, vehicleName } from "@/lib/car";
import { isWithin, toIsoDate } from "@/lib/dates";
import { getThemeAsset } from "@/lib/themeAssets";
import type { UiTheme } from "@/lib/display";
import { createId } from "@/lib/id";
import { formatCents, formatWholeDollars } from "@/lib/money";
import type { CarLogbook, CarMethod, Expense, TripPreset, TripPurpose } from "@/lib/types";
import { CarTripModal } from "@/components/CarTripModal";
import { TripCassette } from "@/components/TripCassette";
import { buttonClass, cx, Field, inputClass, Panel, TextBox } from "@/components/ui";
import { UndoToast } from "@/components/UndoToast";

export function MileageHero({
  year,
  expenses,
  carMethod,
  logbook,
  achievementsEnabled,
  uiTheme,
  presets,
  onPresets,
  onSave,
  onDelete,
  editing,
  onEditingDone,
}: {
  year: FinancialYear;
  expenses: Expense[];
  carMethod: CarMethod;
  logbook: CarLogbook | undefined;
  achievementsEnabled: boolean;
  uiTheme: UiTheme;
  presets: readonly TripPreset[];
  onPresets: (presets: TripPreset[]) => void;
  onSave: (expense: Expense) => void;
  onDelete: (id: string) => void;
  editing?: Expense | null;
  onEditingDone?: () => void;
}) {
  const today = toIsoDate(new Date());
  const summary = useMemo(() => mileageForCar(expenses, year.carCentsPerKm, ""), [expenses, year.carCentsPerKm]);
  const [car, setCar] = useState(summary.vehicles[0]?.vehicle ?? "Car");
  const selected = summary.vehicles.some((item) => item.vehicle === car) ? car : (summary.vehicles[0]?.vehicle ?? "Car");
  const mileage = mileageForCar(expenses, year.carCentsPerKm, selected);
  const book = carMethod === "logbook" ? logbookProgress(expenses, logbook, today) : null;
  const [undo, setUndo] = useState<{ id: string; label: string } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [label, setLabel] = useState("");
  const [kilometres, setKilometres] = useState("");
  const [vehicle, setVehicle] = useState("");
  const [purpose, setPurpose] = useState<TripPurpose>("work");
  const [tripOpen, setTripOpen] = useState<"trip" | "cost" | null>(null);
  const tripEditing = editing ?? null;

  function logPreset(preset: TripPreset) {
    if (!isWithin(today, year.start, year.end)) {
      setNote(`Today is outside the ${year.label} income year.`);
      return;
    }
    const id = createId();
    onSave(expenseFromTripPreset(preset, id, today, year, carMethod));
    setUndo({ id, label: preset.label });
    setNote(null);
  }

  function savePreset() {
    const name = label.trim();
    const entered = Number(kilometres);
    if (!name || name.length > 40) {
      setNote("Give the trip a short name.");
      return;
    }
    if (!Number.isFinite(entered) || entered <= 0 || entered > 20_000) {
      setNote("Enter the work kilometres for this trip.");
      return;
    }
    const hundredths = Math.round(entered * 100);
    if (Math.abs(entered * 100 - hundredths) > 0.001) {
      setNote("Use kilometres to two decimal places, such as 18.5.");
      return;
    }
    if (vehicle.trim().length > 80) {
      setNote("Keep the vehicle name short.");
      return;
    }
    onPresets([
      ...presets,
      { id: createId(), label: name, kilometres: hundredths / 100, vehicle: vehicle.trim(), purpose },
    ]);
    setLabel("");
    setKilometres("");
    setVehicle("");
    setPurpose("work");
    setSaving(false);
    setNote(null);
  }

  const retro = uiTheme === "retro";
  const checkpoint = nextCheckpoint(mileage.kilometres);
  const kilometresShown = book ? book.workKilometres : mileage.kilometres;
  const dollarsShown = book ? book.dollars : mileage.dollars;
  const barPercent = book ? (book.ready && book.percent != null ? Math.min(100, book.percent) : book.weekPercent) : mileage.capPercent;

  return (
    <Panel>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Car kilometres</h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-fog">
            {carMethod === "logbook"
              ? "Work kilometres and logbook progress for this year. The 5,000 km cap does not apply to a logbook."
              : `Work kilometres for one car. The claim uses ${formatCents(year.carCentsPerKm)} a kilometre, up to ${formatKilometres(CAR_KM_CAP)} km for each car.`}
          </p>
        </div>
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <button type="button" className={buttonClass.primary} onClick={() => setTripOpen("trip")}>
              Add trip
            </button>
            {carMethod === "logbook" ? (
              <button type="button" className={buttonClass.ghost} onClick={() => setTripOpen("cost")}>
                Add running cost
              </button>
            ) : null}
          </div>
          {carMethod !== "logbook" && mileage.vehicles.length > 1 ? (
            <label className="text-sm text-fog">
              Car
              <select className={cx(inputClass, "mt-1")} value={selected} onChange={(event) => setCar(event.target.value)}>
                {mileage.vehicles.map((item) => (
                  <option key={item.vehicle} value={item.vehicle}>
                    {item.vehicle}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-fog">Kilometres</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight">{formatKilometres(kilometresShown)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-fog">{carMethod === "logbook" ? "Logbook claim" : "Claim"}</p>
          <p className="mt-1 font-mono text-3xl font-semibold tracking-tight">{formatWholeDollars(dollarsShown)}</p>
        </div>
        <div>
          <p className="text-xs uppercase tracking-wide text-fog">{carMethod === "logbook" ? "Logbook" : "Rate"}</p>
          <p className="mt-1 text-sm leading-6 text-fog">
            {book ? book.note || `${book.weeks} of 12 weeks` : `${formatCents(year.carCentsPerKm)} a kilometre`}
          </p>
        </div>
      </div>

      {achievementsEnabled && carMethod !== "logbook" ? (
        <div className="dr-road mt-6 rounded-2xl border border-line bg-ink px-3 pb-3">
          <p className="dr-checkpoint relative mx-auto -mt-3 w-fit max-w-full rounded-full border border-mint/60 bg-panel px-3 py-1 text-center text-[10px] font-semibold uppercase leading-4 tracking-wide text-mint sm:text-xs">
            {checkpoint
              ? `Next checkpoint: ${formatKilometres(checkpoint.mark)} km · ${formatKilometres(checkpoint.remaining)} km to go`
              : `All checkpoints passed · ${formatKilometres(CAR_KM_CAP)} km cap`}
          </p>
          <div className="relative mt-2 h-16 sm:h-20">
            <div className="dr-track absolute inset-x-0 bottom-3 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="dr-bar h-full rounded-full bg-mint" style={{ width: `${mileage.capPercent}%` }} />
            </div>
            {MILEAGE_MARKS.map((mark) => {
              const passed = mileage.kilometres >= mark;
              return (
                <span
                  key={mark}
                  className={cx("dr-tick absolute bottom-0 h-2.5 w-0.5 rounded-full", passed ? "dr-tick-on bg-mint" : "bg-fog/50")}
                  style={{ left: `calc(${(mark / CAR_KM_CAP) * 100}% - ${mark === CAR_KM_CAP ? 2 : 1}px)` }}
                  title={`${formatKilometres(mark)} km${mark === 2500 ? ", halfway" : ""}${passed ? ", passed" : ""}`}
                />
              );
            })}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getThemeAsset(uiTheme, "car.svg")}
              alt=""
              className="absolute bottom-[1.05rem] left-[clamp(0px,calc(var(--car)-2rem),calc(100%-4rem))] h-auto w-16 transition-[left] duration-500 sm:left-[clamp(0px,calc(var(--car)-2.5rem),calc(100%-5rem))] sm:w-20"
              style={{ "--car": `${mileage.capPercent}%` } as CSSProperties}
            />
          </div>
          <div className="dr-figure relative mt-1 h-4 text-[10px] text-fog">
            <span className="absolute left-0">0 km</span>
            {MILEAGE_MARKS.filter((mark) => mark < CAR_KM_CAP).map((mark) => (
              <span
                key={mark}
                className={cx("absolute -translate-x-1/2 whitespace-nowrap", mark !== 2500 && "hidden sm:block")}
                style={{ left: `${(mark / CAR_KM_CAP) * 100}%` }}
              >
                {formatKilometres(mark)}
                {mark === 2500 ? <span className="sm:hidden"> km</span> : null}
              </span>
            ))}
            <span className="absolute right-0">{formatKilometres(CAR_KM_CAP)} km</span>
          </div>
        </div>
      ) : (
        <div className="mt-5">
          <div className="dr-track h-2 overflow-hidden rounded-full bg-ink">
            <div className="dr-bar h-full rounded-full bg-mint" style={{ width: `${barPercent}%` }} />
          </div>
          <p className="mt-2 text-xs text-fog">
            {carMethod === "logbook"
              ? book?.ready
                ? `${book.percent}% work use`
                : `${book?.weeks ?? 0} of 12 logbook weeks`
              : `${formatKilometres(Math.min(mileage.kilometres, CAR_KM_CAP))} of ${formatKilometres(CAR_KM_CAP)} km for ${vehicleName(selected)}`}
          </p>
        </div>
      )}

      <div className="mt-5 border-t border-line pt-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p className="dr-heading text-sm font-semibold">Quick trips</p>
          <button type="button" className={cx(buttonClass.ghost, "min-h-10")} onClick={() => setSaving((open) => !open)}>
            {saving ? "Close" : "Save a trip"}
          </button>
        </div>
        {presets.length > 0 ? (
          <ul className={retro ? "mt-3 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap" : "mt-3 flex flex-wrap gap-2"}>
            {presets.map((preset, index) => {
              const remove = (
                <button
                  type="button"
                  className="focus-ring rounded-full px-2 py-2 text-xs text-fog"
                  aria-label={`Remove ${preset.label}`}
                  onClick={() => onPresets(presets.filter((item) => item.id !== preset.id))}
                >
                  <span className="text-xs">Remove</span>
                </button>
              );
              return retro ? (
                <li key={preset.id} className="flex min-w-0 flex-col items-center sm:w-44">
                  <TripCassette preset={preset} tone={index % 2 === 0 ? "teal" : "pink"} onLog={() => logPreset(preset)} />
                  {remove}
                </li>
              ) : (
                <li key={preset.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-ink pl-1">
                  <button type="button" className="focus-ring rounded-full px-3 py-2 text-sm font-semibold" onClick={() => logPreset(preset)}>
                    {preset.label} · {formatKilometres(preset.kilometres)} km
                  </button>
                  {remove}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-fog">Save a frequent trip, then log it for today with one tap.</p>
        )}
        {saving ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Name" required>
              <TextBox maxLength={40} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Home to the office" />
            </Field>
            <Field label="Kilometres" required>
              <TextBox inputMode="decimal" value={kilometres} onChange={(event) => setKilometres(event.target.value)} placeholder="18.5" />
            </Field>
            <Field label="Car" hint="Leave blank if you use one car.">
              <TextBox maxLength={80} value={vehicle} onChange={(event) => setVehicle(event.target.value)} placeholder="Car" />
            </Field>
            <Field label="Purpose">
              <select className={inputClass} value={purpose} onChange={(event) => setPurpose(event.target.value as TripPurpose)}>
                <option value="work">Work</option>
                <option value="self-education">Self-education</option>
              </select>
            </Field>
            <div className="sm:col-span-2">
              <button type="button" className={buttonClass.primary} onClick={savePreset}>
                Save trip
              </button>
            </div>
          </div>
        ) : null}
        {undo ? (
          <UndoToast
            key={undo.id}
            message={`${undo.label} logged for today.`}
            onUndo={() => {
              onDelete(undo.id);
              setUndo(null);
            }}
            onDone={() => setUndo(null)}
          />
        ) : null}
        {note ? <p className="mt-3 text-sm text-rose">{note}</p> : null}
      </div>
      {tripOpen || tripEditing ? (
        <CarTripModal
          key={tripEditing?.id ?? tripOpen ?? "trip"}
          year={year}
          carMethod={carMethod}
          expenses={expenses}
          presets={presets}
          vehicle={selected}
          editing={tripEditing}
          startKind={tripOpen ?? "trip"}
          onSave={(expense) => {
            onSave(expense);
            setNote(null);
          }}
          onDelete={onDelete}
          onClose={() => {
            setTripOpen(null);
            if (tripEditing) onEditingDone?.();
          }}
        />
      ) : null}
    </Panel>
  );
}
