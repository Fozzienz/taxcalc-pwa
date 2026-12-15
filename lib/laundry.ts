export interface LaundryRecord {
  /** Loads of eligible work clothes only. $1 a load. */
  workLoads: number;
  /** Loads that also include private clothes. 50 cents a load. */
  mixedLoads: number;
  /** Set when these are the loads each week. Missing means this one wash. */
  weeks?: number;
}

export function parseLoadCount(value: string): number | null {
  const text = value.trim();
  if (!text) return 0;
  if (!/^\d{1,2}$/.test(text)) return null;
  const count = Number(text);
  return count <= 99 ? count : null;
}

export function parseWeekCount(value: string): number | null {
  const text = value.trim();
  if (!/^\d{1,2}$/.test(text)) return null;
  const weeks = Number(text);
  return weeks >= 1 && weeks <= 53 ? weeks : null;
}

export function laundryAmount(laundry: Pick<LaundryRecord, "workLoads" | "mixedLoads" | "weeks">): number {
  const weeks = laundry.weeks ?? 1;
  const cents = (laundry.workLoads * 100 + laundry.mixedLoads * 50) * weeks;
  return cents / 100;
}

export function laundryBasis(laundry: LaundryRecord): string {
  const parts: string[] = [];
  if (laundry.workLoads > 0) parts.push(`${laundry.workLoads} work-only`);
  if (laundry.mixedLoads > 0) parts.push(`${laundry.mixedLoads} mixed`);
  const total = laundry.workLoads + laundry.mixedLoads;
  const loads = `${parts.join(" and ")} ${total === 1 ? "load" : "loads"}`;
  if (!laundry.weeks) return loads;
  const weeks = laundry.weeks === 1 ? "week" : "weeks";
  return `${loads} a week for ${laundry.weeks} ${weeks}`;
}
