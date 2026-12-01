import { describe, expect, it } from 'vitest';
import { clamp, compact, initials, num, pct, plural, rupees, rupeesShort } from './format';
import {
  addWorkingHours, DAY, daysInMonth, fmtClock, fmtDate, fmtDay, fmtDayTime, fmtDuration, fmtRelative, HOUR, isNight, isOfficeHours,
  isWeekend, istDayStart, istParts, istTime, MINUTE, monthName, nextMorning,
} from './time';

describe('money and numbers (Indian grouping)', () => {
  it('formats rupees and short forms', () => {
    expect(rupees(117800)).toBe('₹1,17,800');
    expect(rupees(-500)).toBe('−₹500');
    expect(rupeesShort(930)).toBe('₹930');
    expect(rupeesShort(28300)).toBe('₹28.3k');
    expect(rupeesShort(1302000)).toBe('₹13 lakh');
    expect(rupeesShort(12085800)).toBe('₹1.2 crore');
    expect(num(1735)).toBe('1,735');
    expect(compact(2_000_000)).toBe('2M');
    expect(compact(340_000)).toBe('340k');
    expect(compact(12)).toBe('12');
    expect(pct(0.873)).toBe('87%');
    expect(clamp(5, 0, 3)).toBe(3);
    expect(plural(1, 'agent')).toBe('1 agent');
    expect(plural(3, 'agent')).toBe('3 agents');
    expect(initials('Asha Menon')).toBe('AM');
  });
});

describe('demo time in IST', () => {
  const mon = istTime(2027, 1, 18, 8, 50);

  it('reads IST parts whatever the laptop zone', () => {
    expect(istParts(mon)).toMatchObject({ year: 2027, month: 1, day: 18, hour: 8, minute: 50, weekday: 1 });
    expect(fmtClock(mon)).toBe('8:50 AM');
    expect(fmtClock(istTime(2027, 1, 18, 0, 5))).toBe('12:05 AM');
    expect(fmtClock(istTime(2027, 1, 18, 18, 0))).toBe('6:00 PM');
    expect(fmtDay(mon)).toBe('Mon 18 Jan');
    expect(fmtDate(mon)).toBe('18 Jan 2027');
    expect(fmtDayTime(mon)).toBe('Mon 18 Jan, 8:50 AM');
    expect(monthName(mon)).toBe('Jan 2027');
    expect(daysInMonth(mon)).toBe(31);
  });

  it('knows office hours, nights and weekends', () => {
    expect(isOfficeHours(mon)).toBe(false);
    expect(isOfficeHours(mon + HOUR)).toBe(true);
    expect(isNight(mon)).toBe(true);
    expect(isWeekend(istTime(2027, 1, 16, 12))).toBe(true);
    expect(istDayStart(mon)).toBe(istTime(2027, 1, 18));
    expect(nextMorning(mon)).toBe(istTime(2027, 1, 18, 9));
    expect(nextMorning(istTime(2027, 1, 15, 19))).toBe(istTime(2027, 1, 18, 9)); // Friday evening → Monday
  });

  it('adds working hours across evenings and weekends', () => {
    expect(addWorkingHours(istTime(2027, 1, 18, 10), 4)).toBe(istTime(2027, 1, 18, 14));
    expect(addWorkingHours(istTime(2027, 1, 18, 16), 4)).toBe(istTime(2027, 1, 19, 11));
    expect(addWorkingHours(istTime(2027, 1, 15, 17), 2)).toBe(istTime(2027, 1, 18, 10));
  });

  it('says durations and relative times in words', () => {
    expect(fmtDuration(12 * MINUTE)).toBe('12 min');
    expect(fmtDuration(2 * HOUR)).toBe('2 h');
    expect(fmtDuration(3 * HOUR + 20 * MINUTE)).toBe('3 h 20 min');
    expect(fmtDuration(2 * DAY + 3 * HOUR)).toBe('2 d 3 h');
    expect(fmtDuration(9 * DAY)).toBe('9 days');
    expect(fmtDuration(DAY)).toBe('1 day');
    expect(fmtRelative(mon - 5 * MINUTE, mon)).toBe('5 min ago');
    expect(fmtRelative(mon + 2 * HOUR, mon)).toBe('in 2 h');
    expect(fmtRelative(mon, mon)).toBe('just now');
  });
});
