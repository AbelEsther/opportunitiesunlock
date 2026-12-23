/** How often someone has used the tutor: requests on each day, and when the last one was. */
export type TutorUse = { days: Record<string, number>; last: string | null };

/** Days kept for each person. More would make every login token larger. */
const KEEP = 14;

export const nigerianDay = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(date);

/** Reads what the server saved. Older records hold only `day` and `used`. */
export function readUse(saved: unknown): TutorUse | null {
  if (typeof saved !== "object" || saved === null) return null;
  const { day, used, days, last } = saved as Partial<{
    day: string;
    used: number;
    days: Record<string, number>;
    last: string;
  }>;
  const all = { ...days, ...(day && used ? { [day]: used } : {}) };
  return Object.keys(all).length ? { days: all, last: last ?? null } : null;
}

/** What to save after today's count becomes `used`. */
export function nextUse(saved: unknown, used: number, by: 1 | -1, now: Date) {
  const day = nigerianDay(now);
  const old = readUse(saved);
  const { [day]: _, ...before } = old?.days ?? {};
  const days = Object.fromEntries(
    Object.entries({ ...before, ...(used ? { [day]: used } : {}) })
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-KEEP),
  );
  const last = by === 1 ? now.toISOString() : old?.last;
  return { day, used, days, ...(last ? { last } : {}) };
}

/** Requests in the last seven days, today included. */
export function lastWeek({ days }: TutorUse, now: Date) {
  const from = nigerianDay(new Date(now.getTime() - 6 * 86_400_000));
  return Object.entries(days).reduce((sum, [day, used]) => sum + (day >= from ? used : 0), 0);
}
