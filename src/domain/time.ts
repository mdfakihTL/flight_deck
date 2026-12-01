/**
 * Demo time helpers. All demo times are shown in India Standard Time (UTC+5:30),
 * whatever the laptop's own time zone is.
 */

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
const IST_OFFSET = 5.5 * HOUR;

export const OFFICE_START_HOUR = 9;
export const OFFICE_END_HOUR = 18;

export interface IstParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  /** 0 = Sunday … 6 = Saturday */
  weekday: number;
}

export function istParts(ms: number): IstParts {
  const d = new Date(ms + IST_OFFSET);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

/** Epoch ms for an IST wall-clock time. */
export function istTime(year: number, month: number, day: number, hour = 0, minute = 0): number {
  return Date.UTC(year, month - 1, day, hour, minute) - IST_OFFSET;
}

export function isWeekend(ms: number): boolean {
  const { weekday } = istParts(ms);
  return weekday === 0 || weekday === 6;
}

/** People work Mon–Fri, 9 AM–6 PM. Agents work 24×7. */
export function isOfficeHours(ms: number): boolean {
  if (isWeekend(ms)) return false;
  const { hour } = istParts(ms);
  return hour >= OFFICE_START_HOUR && hour < OFFICE_END_HOUR;
}

export function isNight(ms: number): boolean {
  const { hour } = istParts(ms);
  return hour < OFFICE_START_HOUR || hour >= OFFICE_END_HOUR;
}

/** Start of the IST day containing ms. */
export function istDayStart(ms: number): number {
  const p = istParts(ms);
  return istTime(p.year, p.month, p.day);
}

/** Next 9 AM IST on a working day, strictly after ms. */
export function nextMorning(ms: number): number {
  let t = istDayStart(ms) + OFFICE_START_HOUR * HOUR;
  if (t <= ms) t += DAY;
  while (isWeekend(t)) t += DAY;
  return t;
}

/** Add working hours (Mon–Fri 9–6) to a time; used for respond-by timers. */
export function addWorkingHours(ms: number, hours: number): number {
  let left = hours * HOUR;
  let t = ms;
  if (!isOfficeHours(t)) t = nextMorning(t);
  while (left > 0) {
    const dayEnd = istDayStart(t) + OFFICE_END_HOUR * HOUR;
    const chunk = Math.min(left, dayEnd - t);
    t += chunk;
    left -= chunk;
    if (left > 0) t = nextMorning(t);
  }
  return t;
}

export function daysInMonth(ms: number): number {
  const p = istParts(ms);
  return new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** "9:05 AM" */
export function fmtClock(ms: number): string {
  const { hour, minute } = istParts(ms);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${pad2(minute)} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** "Mon 18 Jan" */
export function fmtDay(ms: number): string {
  const p = istParts(ms);
  return `${WEEKDAYS[p.weekday]} ${p.day} ${MONTHS[p.month - 1]}`;
}

/** "18 Jan 2027" */
export function fmtDate(ms: number): string {
  const p = istParts(ms);
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/** "Mon 18 Jan, 9:05 AM" */
export function fmtDayTime(ms: number): string {
  return `${fmtDay(ms)}, ${fmtClock(ms)}`;
}

export function monthName(ms: number): string {
  const p = istParts(ms);
  return `${MONTHS[p.month - 1]} ${p.year}`;
}

/** "3 h 20 min", "2 days", "12 min" */
export function fmtDuration(ms: number): string {
  const abs = Math.max(0, Math.round(ms / MINUTE));
  if (abs < 60) return `${abs} min`;
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h < 24) return m ? `${h} h ${m} min` : `${h} h`;
  const d = Math.floor(h / 24);
  const rh = h % 24;
  if (d < 7 && rh) return `${d} d ${rh} h`;
  return `${d} day${d === 1 ? '' : 's'}`;
}

/** "5 min ago", "in 2 h", "just now" */
export function fmtRelative(ms: number, now: number): string {
  const diff = ms - now;
  if (Math.abs(diff) < MINUTE) return 'just now';
  const text = fmtDuration(Math.abs(diff));
  return diff < 0 ? `${text} ago` : `in ${text}`;
}
