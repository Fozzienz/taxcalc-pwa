"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import { formatMonth, isUsualWorkDay, parseIsoDate, WEEKDAYS, type CalendarCell } from "@/lib/dates";
import { holidayForDay, holidayOn, type AustralianState } from "@/lib/holidays";
import { deductionCents, formatHours, formatWholeDollars, wholeDollarsFromCents } from "@/lib/money";
import type { DayLog, WorkMode, WfhMethod } from "@/lib/types";
import { cx } from "@/components/ui";

type PaintChoice = "wfh" | "office" | "leave" | "holiday" | "clear";

const PAINT_PILLS: Array<{ id: PaintChoice; label: string }> = [
  { id: "wfh", label: "WFH" },
  { id: "office", label: "Office" },
  { id: "leave", label: "Leave" },
  { id: "holiday", label: "Holiday" },
  { id: "clear", label: "Clear" },
];

export function CalendarMobile({
  yearLabel,
  current,
  cells,
  logs,
  workDays,
  holidayState,
  localHolidays,
  dismissedHolidays,
  stateName,
  holidayCount,
  monthHours,
  monthWfhDays,
  wfhMethod,
  centsPerHour,
  defaultHours,
  selected,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelect,
  onOpenDay,
  onSaveDay,
  onClearDay,
  onMarkLocalHoliday,
  onClearLocalHoliday,
  dayAria,
}: {
  yearLabel: string;
  current: { year: number; month: number };
  cells: Array<CalendarCell | null>;
  logs: Record<string, DayLog>;
  workDays: readonly number[];
  holidayState: AustralianState;
  localHolidays: readonly string[];
  dismissedHolidays: readonly string[];
  stateName: string;
  holidayCount: number;
  monthHours: number;
  monthWfhDays: number;
  wfhMethod: WfhMethod;
  centsPerHour: number;
  defaultHours: number;
  selected: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelect: (iso: string) => void;
  onOpenDay: (iso: string) => void;
  onSaveDay: (log: DayLog) => void;
  onClearDay: (iso: string) => void;
  onMarkLocalHoliday?: (iso: string) => void;
  onClearLocalHoliday?: (iso: string) => void;
  dayAria: (iso: string) => string;
}) {
  const [paint, setPaint] = useState(false);
  const [choice, setChoice] = useState<PaintChoice>("wfh");
  const [range, setRange] = useState<string[]>([]);
  const painting = useRef(false);
  const paintStart = useRef<string | null>(null);
  const longPress = useRef<number | null>(null);
  const selectedLog = logs[selected];
  const holidayMarks = { localHolidays, dismissedHolidays };
  const selectedHoliday = holidayForDay(selected, holidayState, holidayMarks);
  const selectedOff = !isUsualWorkDay(selected, workDays);
  const monthClaim = wfhMethod === "fixed" ? wholeDollarsFromCents(deductionCents(Math.round(monthHours * 10), centsPerHour)) : null;

  useEffect(() => {
    return () => {
      if (longPress.current) window.clearTimeout(longPress.current);
    };
  }, []);

  function statusOf(iso: string): { label: string; dot: string; ring: string } {
    const holiday = holidayForDay(iso, holidayState, holidayMarks);
    const log = logs[iso];
    if (holiday) {
      return {
        label: "Holiday",
        dot: holiday.scope === "national" ? "bg-rose" : "bg-gold",
        ring: holiday.scope === "national" ? "border-rose" : "border-gold",
      };
    }
    if (log?.mode === "wfh") return { label: "WFH", dot: "bg-mint", ring: "border-mint" };
    if (log?.mode === "leave") return { label: "Leave", dot: "bg-rose", ring: "border-rose" };
    if (log?.mode === "rdo") return { label: "RDO", dot: "bg-gold", ring: "border-gold" };
    if (log?.mode === "not-working") return { label: "Not working", dot: "bg-paper/40", ring: "border-line" };
    if (log?.mode === "office" || (!log && isUsualWorkDay(iso, workDays))) return { label: "Office", dot: "bg-fog", ring: "border-fog" };
    return { label: "Usual day off", dot: "bg-fog/70", ring: "border-line" };
  }

  function paintDay(iso: string) {
    if (choice === "holiday") {
      const published = holidayOn(iso, holidayState);
      if (published && !dismissedHolidays.includes(iso)) return;
      if (localHolidays.includes(iso)) onClearLocalHoliday?.(iso);
      else onMarkLocalHoliday?.(iso);
      return;
    }
    if (choice === "clear") {
      onClearDay(iso);
      onClearLocalHoliday?.(iso);
      return;
    }
    const existing = logs[iso];
    const mode: WorkMode = choice;
    onSaveDay({
      date: iso,
      mode,
      hours: mode === "wfh" ? (existing?.mode === "wfh" && existing.hours > 0 ? existing.hours : defaultHours) : 0,
      notes: existing?.notes ?? "",
      receiptMarker: existing?.receiptMarker ?? false,
    });
  }

  function daysBetween(from: string, to: string): string[] {
    const start = from < to ? from : to;
    const end = from < to ? to : from;
    return cells.filter((cell): cell is CalendarCell => Boolean(cell && cell.iso >= start && cell.iso <= end)).map((cell) => cell.iso);
  }

  function isoFromPoint(x: number, y: number): string | null {
    const node = document.elementFromPoint(x, y);
    const cell = node instanceof Element ? node.closest("[data-iso]") : null;
    return cell?.getAttribute("data-iso") ?? null;
  }

  function clearLongPress() {
    if (longPress.current) window.clearTimeout(longPress.current);
    longPress.current = null;
  }

  function onPointerDown(iso: string, event: ReactPointerEvent<HTMLButtonElement>) {
    onSelect(iso);
    if (paint) {
      painting.current = true;
      paintStart.current = iso;
      setRange([iso]);
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    clearLongPress();
    longPress.current = window.setTimeout(() => {
      setPaint(true);
      setChoice("wfh");
      painting.current = true;
      paintStart.current = iso;
      setRange([iso]);
    }, 450);
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!painting.current || !paintStart.current) return;
    const iso = isoFromPoint(event.clientX, event.clientY);
    if (!iso) return;
    setRange(daysBetween(paintStart.current, iso));
  }

  function onPointerUp() {
    clearLongPress();
    if (!painting.current) return;
    for (const iso of range) paintDay(iso);
    painting.current = false;
    paintStart.current = null;
    setRange([]);
  }

  const selectedStatus = statusOf(selected);
  const stripLabel = selectedHoliday
    ? "Holiday"
    : selectedLog
      ? selectedStatus.label
      : selectedOff
        ? "Usual day off"
        : "Office";
  const weekday = parseIsoDate(selected).toLocaleDateString("en-AU", { weekday: "short" });
  const dayNumber = Number(selected.slice(8));

  return (
    <div className={cx("md:hidden", paint && "pb-36")}>
      <div className="mb-3 flex items-center justify-center gap-3">
        <button type="button" className="focus-ring inline-flex size-10 items-center justify-center rounded-full text-fog" aria-label="Previous month" disabled={!canPrev} onClick={onPrev}>
          <ChevronLeft size={18} />
        </button>
        <p className="min-w-0 text-center text-base font-semibold">{formatMonth(current.year, current.month)}</p>
        <button type="button" className="focus-ring inline-flex size-10 items-center justify-center rounded-full text-fog" aria-label="Next month" disabled={!canNext} onClick={onNext}>
          <ChevronRight size={18} />
        </button>
      </div>

      <section className="panel overflow-hidden rounded-2xl p-3">
        <div
          className={cx("grid grid-cols-7 gap-1", paint && "touch-none")}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1 text-center text-[10px] font-semibold uppercase tracking-wide text-fog">
              {day}
            </div>
          ))}
          {cells.map((cell, index) => {
            if (!cell) return <div key={`empty-${index}`} />;
            const status = statusOf(cell.iso);
            const inRange = range.includes(cell.iso);
            const isSelected = cell.iso === selected;
            return (
              <button
                key={cell.iso}
                type="button"
                data-iso={cell.iso}
                aria-label={dayAria(cell.iso)}
                aria-pressed={isSelected}
                className={cx(
                  "focus-ring flex aspect-square w-full min-w-0 flex-col items-center justify-center rounded-xl border bg-panel",
                  isSelected || inRange ? status.ring : "border-line",
                  isSelected && "relative z-10 ring-2 ring-mint",
                )}
                onPointerDown={(event) => onPointerDown(cell.iso, event)}
                onClick={() => {
                  if (paint) return;
                  onSelect(cell.iso);
                }}
              >
                <span className="dr-figure text-sm leading-none text-paper">{cell.day}</span>
                <span className={cx("mt-1 size-1.5 rounded-full", status.dot)} aria-hidden />
              </button>
            );
          })}
        </div>

        <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-fog">
          <li className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-mint" />WFH</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-fog" />Office</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-rose" />Leave</li>
          <li className="inline-flex items-center gap-1.5"><span className="size-1.5 rounded-full bg-gold" />Holiday</li>
        </ul>

        <button
          type="button"
          className="focus-ring mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-gold/50 bg-gold/10 px-3 py-2 text-sm font-semibold text-gold"
          onClick={() => onOpenDay(selected)}
        >
          {weekday} {dayNumber} · {stripLabel} · Tap to edit
          <Pencil size={14} aria-hidden />
        </button>

        <p className="mt-3 text-center text-xs leading-5 text-fog">
          {formatMonth(current.year, current.month).split(" ")[0]} · {monthWfhDays} WFH day{monthWfhDays === 1 ? "" : "s"} · {formatHours(monthHours)} hours logged
          {monthClaim != null ? ` · ${formatWholeDollars(monthClaim)}` : ""}
        </p>
        <p className="mt-1 text-center text-[11px] text-fog">
          {holidayCount === 1 ? "1 public holiday" : `${holidayCount} public holidays`} for {stateName}. {yearLabel}.
        </p>

        <button
          type="button"
          className={cx("focus-ring mt-3 w-full rounded-xl border px-3 py-2 text-sm font-semibold", paint ? "border-mint bg-mint/10 text-mint" : "border-line text-paper")}
          aria-pressed={paint}
          onClick={() => {
            setPaint((currentPaint) => !currentPaint);
            setRange([]);
          }}
        >
          {paint ? "Done painting" : "Paint days"}
        </button>
      </section>

      {paint ? (
        <div className="fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(5.75rem+env(safe-area-inset-bottom))]">
          <div className="panel mx-auto max-w-lg rounded-2xl border border-line p-3 shadow-lg">
            <p className="text-center text-xs text-fog">Tap or drag across days. Hold a day to start painting.</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {PAINT_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  className={cx(
                    "focus-ring rounded-full border px-3 py-1.5 text-xs font-semibold",
                    choice === pill.id ? "border-mint bg-mint/15 text-mint" : "border-line text-fog",
                  )}
                  aria-pressed={choice === pill.id}
                  onClick={() => setChoice(pill.id)}
                >
                  {pill.label}
                </button>
              ))}
            </div>
            {choice === "holiday" ? <p className="mt-2 text-center text-xs leading-5 text-fog">Tap a day to mark or clear a local holiday. A statewide holiday stays, unless you open the day and say it is not yours.</p> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
