// The booking flow decides "now" and "today" on the business's clock, never the
// visitor's. The database checks booking notice in the same time zone.
export const DEFAULT_TIME_ZONE = 'America/New_York';

function wallClock(timeZone: string): Date | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(new Date());
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
    const date = new Date(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
}

/**
 * The business's current wall-clock time as a plain local Date, so it compares
 * correctly with the slot Dates built from appointment_date + start_time.
 */
export function businessNow(timeZone?: string | null): Date {
  return (timeZone ? wallClock(timeZone) : null) ?? wallClock(DEFAULT_TIME_ZONE) ?? new Date();
}

/** Midnight of the business's current day, as a plain local Date. */
export function businessToday(timeZone?: string | null): Date {
  const now = businessNow(timeZone);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** YYYY-MM-DD of a plain local Date. */
export function dateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
