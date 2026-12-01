import { getTrimesterForWeek } from '../data/pregnancyData';

const MS_PER_DAY = 86_400_000;

/**
 * Parses a YYYY-MM-DD date string at local 12:00 PM so UTC midnight offsets
 * and daylight saving transitions never shift the calendar date by 1 day.
 */
export function parseLocalDate(isoDate?: string | null): Date | null {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate.trim())) return null;
  const [y, m, d] = isoDate.trim().split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

export function getTodayLocalNoon(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
}

export function toLocalDateInput(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatFriendlyDate(isoDate?: string | null, includeYear = true): string {
  const dt = parseLocalDate(isoDate);
  if (!dt) return '';
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(includeYear ? { year: 'numeric' } : {})
  });
}

export function computeDueDateFromWeek(week: number, now = new Date()): string {
  const clamped = Math.max(4, Math.min(41, Math.round(week)));
  const today = getTodayLocalNoon(now);
  const due = new Date(today.getTime() + (40 - clamped) * 7 * MS_PER_DAY);
  return toLocalDateInput(due);
}

export interface LiveGestationInfo {
  isFromDueDate: boolean;
  dueDate: string | null;
  week: number;
  extraDays: number;
  trimester: 1 | 2 | 3;
  daysRemaining: number;
  progressPct: number;
  exactLabel: string;
  shortLabel: string;
  countdownLabel: string;
}

/**
 * Computes live gestational week + day (ACOG 280-day / 40w0d convention)
 * from an exact Estimated Due Date (EDD), falling back cleanly to manual week.
 */
export function computeLiveGestation(
  dueDate?: string | null,
  fallbackWeek = 24,
  now = new Date()
): LiveGestationInfo {
  const parsedDue = parseLocalDate(dueDate);
  if (parsedDue && dueDate) {
    const today = getTodayLocalNoon(now);
    const rawDaysRemaining = Math.round((parsedDue.getTime() - today.getTime()) / MS_PER_DAY);
    const elapsedDays = Math.max(0, 280 - rawDaysRemaining);
    const rawWeek = Math.floor(elapsedDays / 7);
    const week = Math.max(4, Math.min(41, rawWeek));
    const extraDays = ((elapsedDays % 7) + 7) % 7;
    const trimester = getTrimesterForWeek(week);
    const progressPct = Math.max(2, Math.min(100, Math.round((elapsedDays / 280) * 100)));

    const sameYear = parsedDue.getFullYear() === today.getFullYear();
    const friendlyDue = formatFriendlyDate(dueDate, !sameYear);

    let countdownLabel: string;
    if (rawDaysRemaining > 1) {
      countdownLabel = `${rawDaysRemaining}d to ${friendlyDue}`;
    } else if (rawDaysRemaining === 1) {
      countdownLabel = `Due tomorrow · ${friendlyDue}`;
    } else if (rawDaysRemaining === 0) {
      countdownLabel = `Due today! · ${friendlyDue}`;
    } else {
      countdownLabel = `${Math.abs(rawDaysRemaining)}d past due · Full term`;
    }

    return {
      isFromDueDate: true,
      dueDate,
      week,
      extraDays,
      trimester,
      daysRemaining: Math.max(0, rawDaysRemaining),
      progressPct,
      exactLabel: `Week ${rawWeek} + ${extraDays}d`,
      shortLabel: `Wk ${rawWeek}+${extraDays}`,
      countdownLabel
    };
  }

  const safeWeek = Math.max(4, Math.min(41, Math.round(fallbackWeek || 24)));
  const estDays = Math.max(0, (40 - safeWeek) * 7);
  return {
    isFromDueDate: false,
    dueDate: null,
    week: safeWeek,
    extraDays: 0,
    trimester: getTrimesterForWeek(safeWeek),
    daysRemaining: estDays,
    progressPct: Math.max(2, Math.min(100, Math.round((safeWeek / 40) * 100))),
    exactLabel: `Week ${safeWeek}`,
    shortLabel: `Wk ${safeWeek}`,
    countdownLabel: estDays === 0 ? 'Full term' : `~${estDays}d est.`
  };
}

export interface LiveBabyAgeInfo {
  months: number;
  weeks: number;
  extraDays: number;
  totalDays: number;
  autoPreemieWeeks: number | null;
}

/**
 * Computes exact live infant age (months, extra weeks, extra days) from birthDate,
 * plus AAP preemie adjusted weeks if born <37w0d (>=21 days before dueDate).
 */
export function computeLiveBabyAge(
  birthDate?: string | null,
  dueDate?: string | null,
  now = new Date()
): LiveBabyAgeInfo | null {
  const born = parseLocalDate(birthDate);
  if (!born) return null;
  const today = getTodayLocalNoon(now);
  const totalDays = Math.max(0, Math.round((today.getTime() - born.getTime()) / MS_PER_DAY));

  // Count full calendar months elapsed
  let months =
    (today.getFullYear() - born.getFullYear()) * 12 + (today.getMonth() - born.getMonth());
  let anchor = new Date(born.getFullYear(), born.getMonth() + months, born.getDate(), 12, 0, 0, 0);
  if (anchor.getTime() > today.getTime()) {
    months = Math.max(0, months - 1);
    anchor = new Date(born.getFullYear(), born.getMonth() + months, born.getDate(), 12, 0, 0, 0);
  }
  months = Math.max(0, Math.min(24, months));

  const remDays = Math.max(0, Math.round((today.getTime() - anchor.getTime()) / MS_PER_DAY));
  const weeks = Math.min(3, Math.floor(remDays / 7));
  const extraDays = remDays % 7;

  let autoPreemieWeeks: number | null = null;
  const due = parseLocalDate(dueDate);
  if (due) {
    const earlyDays = Math.round((due.getTime() - born.getTime()) / MS_PER_DAY);
    // AAP adjusts developmental/sleep expectations when born <37w0d (>=21 days before EDD)
    autoPreemieWeeks = earlyDays >= 21 ? Math.min(16, Math.round(earlyDays / 7)) : 0;
  }

  return {
    months,
    weeks,
    extraDays,
    totalDays,
    autoPreemieWeeks
  };
}
