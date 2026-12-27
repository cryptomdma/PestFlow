// The organization's time zone (Pass 58, PLAN_ROADMAP_V2.md C5.5).
//
// Stored timestamps are instants (UTC). A DAY is something else: "received on
// the 27th", "due on the 5th", "today" for the billing run. Until this pass
// every such day was the UTC one, so from 6 PM in Texas a payment was dated
// tomorrow. Every day in PestFlow is now the organization's own: orgDayKey()
// says which day an instant falls on, orgDayRange() which instants a day
// holds, orgToday() what today is. A YYYY-MM-DD value that is already a day
// (a due date column, an agreement's dates) has no zone and is never
// converted; its arithmetic is shared/agreement-schedule.ts addDays.
//
// The zone is a process-level registry like the permission matrix
// (shared/permissions.ts): the server fills it at boot and when Settings
// changes it, the client from the login answer / GET /api/auth/me, the pay
// page from the invoice it opens. Like that registry it is per process, not
// per organization (exact with one; Phase 9 keys it).

export const ORG_TIME_ZONE_SETTING_KEY = "org_time_zone";
export const DEFAULT_ORG_TIME_ZONE = "America/Chicago";

/** What Settings offers. Any IANA zone is accepted by the route. */
export const ORG_TIME_ZONE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "America/New_York", label: "Eastern" },
  { value: "America/Chicago", label: "Central" },
  { value: "America/Denver", label: "Mountain" },
  { value: "America/Phoenix", label: "Arizona (no daylight saving)" },
  { value: "America/Los_Angeles", label: "Pacific" },
  { value: "America/Anchorage", label: "Alaska" },
  { value: "Pacific/Honolulu", label: "Hawaii" },
];

export function describeTimeZone(timeZone: string): string {
  return ORG_TIME_ZONE_OPTIONS.find((option) => option.value === timeZone)?.label ?? timeZone.replace(/_/g, " ");
}

export function isTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || !/^[A-Za-z]+(\/[A-Za-z0-9_+-]+)+$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

let current = DEFAULT_ORG_TIME_ZONE;
let clock: Intl.DateTimeFormat | null = null;

/** Anything that is not a zone (a missing setting) is the default. */
export function setOrgTimeZone(value: string | null | undefined): void {
  const next = isTimeZone(value) ? value : DEFAULT_ORG_TIME_ZONE;
  if (next === current) return;
  current = next;
  clock = null;
}

export function getOrgTimeZone(): string {
  return current;
}

function wallClock(ms: number): { day: string; asUtc: number } {
  clock ??= new Intl.DateTimeFormat("en-US", {
    timeZone: current, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const part: Record<string, string> = {};
  for (const { type, value } of clock.formatToParts(ms)) part[type] = value;
  const day = `${part.year.padStart(4, "0")}-${part.month}-${part.day}`;
  return { day, asUtc: Date.parse(`${day}T${part.hour}:${part.minute}:${part.second}.000Z`) };
}

/** The organization's calendar day (YYYY-MM-DD) an instant falls on. Throws on an invalid date, as toISOString does. */
export function orgDayKey(instant: string | Date): string {
  const ms = new Date(instant).getTime();
  if (Number.isNaN(ms)) throw new RangeError("Invalid time value");
  return wallClock(ms).day;
}

export function orgToday(now: Date = new Date()): string {
  return orgDayKey(now);
}

/** The instant a day begins - its first moment, also on the day the clocks change. */
export function orgDayStart(day: string): Date {
  const midnight = Date.parse(`${day}T00:00:00.000Z`);
  if (Number.isNaN(midnight)) throw new RangeError("Invalid time value");
  // The zone's offset is read at the guess, then again at the answer: the two differ only around a clock change.
  let ms = midnight;
  for (let i = 0; i < 2; i += 1) ms = midnight - (wallClock(ms).asUtc - Math.floor(ms / 1000) * 1000);
  return new Date(ms);
}

/** [start, endExclusive) for an inclusive range of days. */
export function orgDayRange(from: string, to: string): { start: Date; endExclusive: Date } {
  const next = new Date(`${to}T00:00:00.000Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return { start: orgDayStart(from), endExclusive: orgDayStart(next.toISOString().slice(0, 10)) };
}

/** An instant's day in words - "12/27/2026" unless told otherwise. */
export function formatOrgDate(instant: string | Date, options: Intl.DateTimeFormatOptions = {}): string {
  return new Date(instant).toLocaleDateString("en-US", { ...options, timeZone: current });
}

/** "2:30 PM" on the organization's clock. */
export function formatOrgTime(instant: string | Date): string {
  return new Date(instant).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: current });
}
