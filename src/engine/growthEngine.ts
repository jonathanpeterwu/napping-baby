import { IMMUNIZATION_DOSES, WELL_VISITS, type ImmunizationDose, type WellVisit } from '../data/healthSchedule';
import {
  WHO_BOYS_HEAD_CM,
  WHO_BOYS_LENGTH_CM,
  WHO_BOYS_WEIGHT_KG,
  WHO_GIRLS_HEAD_CM,
  WHO_GIRLS_LENGTH_CM,
  WHO_GIRLS_WEIGHT_KG,
  type LmsRow
} from '../data/whoGrowthLms';
import type { BabyProfile, BabySex, GrowthEntry, PostBirthState, UnitSystem } from '../types';
import { formatFriendlyDate, getTodayLocalNoon, parseLocalDate, toLocalDateInput } from '../utils/gestationCalendar';

export type GrowthMetric = 'weight' | 'length' | 'head';

const MS_PER_DAY = 86_400_000;
const DAYS_PER_MONTH = 30.4375;

export const GROWTH_PERCENTILE_LINES = [3, 15, 50, 85, 97] as const;

const TABLES: Record<BabySex, Record<GrowthMetric, readonly LmsRow[]>> = {
  boy: { weight: WHO_BOYS_WEIGHT_KG, length: WHO_BOYS_LENGTH_CM, head: WHO_BOYS_HEAD_CM },
  girl: { weight: WHO_GIRLS_WEIGHT_KG, length: WHO_GIRLS_LENGTH_CM, head: WHO_GIRLS_HEAD_CM }
};

export function getMetricValue(e: GrowthEntry, metric: GrowthMetric): number | null {
  const v = metric === 'weight' ? e.weightKg : metric === 'length' ? e.lengthCm : e.headCm;
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

/** Linear interpolation of WHO LMS parameters at fractional month age (0–24). */
export function lmsAt(sex: BabySex, metric: GrowthMetric, ageMonths: number): [number, number, number] {
  const table = TABLES[sex][metric];
  const a = Math.max(0, Math.min(24, ageMonths));
  const lo = Math.floor(a);
  const hi = Math.min(24, lo + 1);
  const t = a - lo;
  const r0 = table[lo];
  const r1 = table[hi];
  return [r0[1] + (r1[1] - r0[1]) * t, r0[2] + (r1[2] - r0[2]) * t, r0[3] + (r1[3] - r0[3]) * t];
}

export function zScore(x: number, [L, M, S]: [number, number, number]): number {
  if (Math.abs(L) < 1e-9) return Math.log(x / M) / S;
  return (Math.pow(x / M, L) - 1) / (L * S);
}

export function valueAtZ(z: number, [L, M, S]: [number, number, number]): number {
  if (Math.abs(L) < 1e-9) return M * Math.exp(S * z);
  return M * Math.pow(1 + L * S * z, 1 / L);
}

/** Standard normal CDF (Abramowitz & Stegun 7.1.26, |err| < 1.5e-7). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(z) / Math.SQRT2));
  const y =
    1 -
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t *
      Math.exp(-(z * z) / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/** Inverse normal via bisection — only used for drawing a handful of reference curves. */
export function zForPercentile(p: number): number {
  let lo = -5;
  let hi = 5;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (normalCdf(mid) < p / 100) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Age in fractional months used for plotting. AAP/WHO practice: use corrected
 * (adjusted) age for preemies until 24 months.
 */
export function plotAgeMonths(baby: BabyProfile, isoDate: string): number | null {
  const born = parseLocalDate(baby.birthDate);
  const at = parseLocalDate(isoDate);
  if (!born || !at) return null;
  const days = Math.round((at.getTime() - born.getTime()) / MS_PER_DAY) - (baby.preemieWeeks || 0) * 7;
  return Math.max(0, days / DAYS_PER_MONTH);
}

export function percentileFor(baby: BabyProfile, entry: GrowthEntry, metric: GrowthMetric): number | null {
  const sex = baby.sex;
  const value = getMetricValue(entry, metric);
  const age = plotAgeMonths(baby, entry.date);
  if (!sex || value === null || age === null || age > 24.5) return null;
  const z = zScore(value, lmsAt(sex, metric, age));
  return Math.max(0.1, Math.min(99.9, normalCdf(z) * 100));
}

export function formatPercentile(p: number | null): string {
  if (p === null) return '—';
  if (p < 1) return '<1st';
  if (p > 99) return '>99th';
  const n = Math.round(p);
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${n}${suffix}`;
}

// ---------- Units ----------
export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export function formatWeight(kg: number | null | undefined, units: UnitSystem): string {
  if (!kg) return '—';
  if (units === 'metric') return `${kg.toFixed(2)} kg`;
  const totalOz = (kg / KG_PER_LB) * 16;
  const lb = Math.floor(totalOz / 16);
  const oz = Math.round(totalOz - lb * 16);
  return oz === 16 ? `${lb + 1} lb 0 oz` : `${lb} lb ${oz} oz`;
}

export function formatLength(cm: number | null | undefined, units: UnitSystem): string {
  if (!cm) return '—';
  return units === 'metric' ? `${cm.toFixed(1)} cm` : `${(cm / CM_PER_IN).toFixed(1)} in`;
}

export function formatMetric(metric: GrowthMetric, value: number | null | undefined, units: UnitSystem): string {
  return metric === 'weight' ? formatWeight(value, units) : formatLength(value, units);
}

// ---------- Reference curves ----------
export interface CurvePoint {
  month: number;
  value: number;
}

export function buildReferenceCurves(
  sex: BabySex,
  metric: GrowthMetric,
  maxMonth: number
): { p: number; points: CurvePoint[] }[] {
  const step = maxMonth <= 6 ? 0.25 : 0.5;
  return GROWTH_PERCENTILE_LINES.map(p => {
    const z = zForPercentile(p);
    const points: CurvePoint[] = [];
    for (let m = 0; m <= maxMonth + 1e-9; m += step) {
      points.push({ month: m, value: valueAtZ(z, lmsAt(sex, metric, m)) });
    }
    return { p, points };
  });
}

export function sortedGrowth(entries: GrowthEntry[] | undefined): GrowthEntry[] {
  return [...(entries || [])].sort((a, b) => a.date.localeCompare(b.date));
}

export function latestWithMetric(entries: GrowthEntry[] | undefined, metric: GrowthMetric): GrowthEntry | null {
  const s = sortedGrowth(entries).filter(e => getMetricValue(e, metric) !== null);
  return s.length ? s[s.length - 1] : null;
}

// ---------- Immunizations & well visits ----------
export type DueStatus = 'given' | 'due' | 'overdue' | 'upcoming';

export interface DoseStatus {
  dose: ImmunizationDose;
  status: DueStatus;
  fromDate: string;
  toDate: string;
  givenOn?: string;
}

function addMonths(born: Date, months: number): Date {
  return new Date(born.getTime() + Math.round(months * DAYS_PER_MONTH) * MS_PER_DAY);
}

/** Vaccines follow chronological (not corrected) age — including for preemies. */
export function computeImmunizationStatus(pb: PostBirthState, now = new Date()): DoseStatus[] {
  const born = parseLocalDate(pb.baby.birthDate);
  if (!born) return [];
  const today = getTodayLocalNoon(now);
  const given = pb.vaccinesGiven || {};
  return IMMUNIZATION_DOSES.map(dose => {
    const from = addMonths(born, dose.fromMonths);
    const to = addMonths(born, dose.toMonths);
    const givenOn = given[dose.id];
    let status: DueStatus;
    if (givenOn) status = 'given';
    else if (today.getTime() < from.getTime()) status = 'upcoming';
    else if (today.getTime() <= to.getTime() + 14 * MS_PER_DAY) status = 'due';
    else status = 'overdue';
    return { dose, status, fromDate: toLocalDateInput(from), toDate: toLocalDateInput(to), givenOn };
  });
}

export interface VisitStatus {
  visit: WellVisit;
  date: string;
  done: boolean;
  isPast: boolean;
}

export function computeWellVisits(pb: PostBirthState, now = new Date()): VisitStatus[] {
  const born = parseLocalDate(pb.baby.birthDate);
  if (!born) return [];
  const today = getTodayLocalNoon(now);
  const done = pb.visitsDone || {};
  return WELL_VISITS.map(visit => {
    const d = new Date(born.getTime() + visit.ageDays * MS_PER_DAY);
    return {
      visit,
      date: toLocalDateInput(d),
      done: Boolean(done[visit.id]),
      isPast: d.getTime() < today.getTime() - 7 * MS_PER_DAY
    };
  });
}

export function nextWellVisit(pb: PostBirthState, now = new Date()): VisitStatus | null {
  return computeWellVisits(pb, now).find(v => !v.done && !v.isPast) ?? null;
}

/** Plain-text health section used by visit summaries & printable reports. */
export function buildHealthSummaryLines(pb: PostBirthState, units: UnitSystem): string[] {
  const baby = pb.baby;
  const lines: string[] = [];
  const growth = sortedGrowth(pb.growth);
  if (growth.length) {
    lines.push('Growth (WHO 0–24 mo percentiles' + (baby.preemieWeeks ? ', corrected age' : '') + '):');
    growth.slice(-6).forEach(e => {
      const parts: string[] = [];
      if (e.weightKg) parts.push(`Wt ${formatWeight(e.weightKg, units)} (${formatPercentile(percentileFor(baby, e, 'weight'))})`);
      if (e.lengthCm) parts.push(`Len ${formatLength(e.lengthCm, units)} (${formatPercentile(percentileFor(baby, e, 'length'))})`);
      if (e.headCm) parts.push(`Head ${formatLength(e.headCm, units)} (${formatPercentile(percentileFor(baby, e, 'head'))})`);
      lines.push(`  - ${formatFriendlyDate(e.date)}: ${parts.join(' · ')}`);
    });
    if (!baby.sex) lines.push('  (Set baby sex in Growth to calculate percentiles)');
  }
  const doses = computeImmunizationStatus(pb);
  if (doses.length) {
    const givenList = doses.filter(d => d.status === 'given');
    const dueList = doses.filter(d => d.status === 'due');
    const earlier = doses.filter(d => d.status === 'overdue');
    lines.push('');
    lines.push('Immunizations (AAP schedule — confirm with pediatrician):');
    lines.push(
      `  - Given: ${givenList.length ? givenList.map(d => `${d.dose.short} ${d.dose.dose.replace('Dose ', '#')}`).join(', ') : 'none logged'}`
    );
    lines.push(
      `  - Due now: ${dueList.length ? dueList.map(d => `${d.dose.short} ${d.dose.dose.replace('Dose ', '#')}`).join(', ') : 'nothing due'}`
    );
    if (earlier.length) {
      lines.push(`  - Earlier doses not logged in app: ${earlier.map(d => `${d.dose.short} ${d.dose.dose.replace('Dose ', '#')}`).join(', ')}`);
    }
    const nv = nextWellVisit(pb);
    if (nv) lines.push(`  - Next well visit: ${nv.visit.label} around ${formatFriendlyDate(nv.date)}`);
  }
  return lines;
}
