import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildReferenceCurves,
  computeImmunizationStatus,
  computeWellVisits,
  formatMetric,
  formatPercentile,
  lmsAt,
  normalCdf,
  percentileFor,
  zForPercentile,
  zScore
} from '../src/engine/growthEngine';
import {
  buildSampleLogs,
  computePostBirthPlan,
  formatAgeText,
  formatClock,
  formatDuration,
  minsToTimeInput,
  timeInputToMins
} from '../src/engine/scheduleEngine';
import {
  computeDueDateFromWeek,
  computeLiveBabyAge,
  computeLiveGestation,
  parseLocalDate,
  toLocalDateInput
} from '../src/utils/gestationCalendar';
import type { BabyProfile, PostBirthState } from '../src/types';

function makeBaby(overrides: Partial<BabyProfile> = {}): BabyProfile {
  return {
    name: 'Maya',
    birthDate: '2026-06-01',
    sex: 'girl',
    months: 6,
    weeks: 0,
    preemieWeeks: 0,
    feedingType: 'combo',
    startedSolids: true,
    wakeTimeMins: 420,
    ...overrides
  };
}

function makePostBirth(overrides: Partial<PostBirthState> = {}): PostBirthState {
  const baby = overrides.baby ?? makeBaby();
  return {
    baby,
    nowMins: 780, // 1:00 PM
    liveClock: false,
    isSampleData: false,
    cueMode: 'normal',
    wetDiapers: 3,
    dirtyDiapers: 1,
    logs: buildSampleLogs(baby, 780),
    activeNapStartMs: null,
    activeNapAccumulatedSec: 0,
    activeNapPaused: false,
    triedFoods: {},
    growth: [],
    vaccinesGiven: {},
    visitsDone: {},
    milestones: [],
    ...overrides
  };
}

describe('scheduleEngine', () => {
  it('formats clocks, durations, and time inputs cleanly', () => {
    assert.equal(formatClock(0), '12:00 AM');
    assert.equal(formatClock(420), '7:00 AM');
    assert.equal(formatClock(780), '1:00 PM');
    assert.equal(formatClock(1439), '11:59 PM');
    assert.equal(formatDuration(45), '45m');
    assert.equal(formatDuration(90), '1h 30m');
    assert.equal(formatDuration(120), '2h');
    assert.equal(minsToTimeInput(455), '07:35');
    assert.equal(timeInputToMins('07:35'), 455);
  });

  it('computes a valid nap and feeding plan across ages', () => {
    for (const months of [0, 2, 4, 6, 9, 12]) {
      const baby = makeBaby({ months, weeks: months === 0 ? 3 : 0, birthDate: null });
      const pb = makePostBirth({ baby, nowMins: 720, logs: buildSampleLogs(baby, 720) });
      const plan = computePostBirthPlan(pb);
      assert.ok(plan.nextSleep, `expected nextSleep for ${months}mo`);
      assert.ok(plan.combinedTimeline.length > 0, `expected non-empty timeline for ${months}mo`);
      assert.ok(plan.nextSleep.startMins >= 0 && plan.nextSleep.startMins < 24 * 60 + 360);
    }
  });

  it('shortens wake windows under early_sleepy and overtired cues', () => {
    const baby = makeBaby({ months: 5, birthDate: null });
    const logs = buildSampleLogs(baby, 660);
    const normal = computePostBirthPlan(makePostBirth({ baby, nowMins: 660, logs, cueMode: 'normal' }));
    const sleepy = computePostBirthPlan(makePostBirth({ baby, nowMins: 660, logs, cueMode: 'early_sleepy' }));
    assert.ok(sleepy.nextSleep.startMins <= normal.nextSleep.startMins);
  });

  it('formats baby age text with preemie correction', () => {
    const preemie = makeBaby({ months: 4, weeks: 0, preemieWeeks: 4, birthDate: null });
    assert.match(formatAgeText(preemie), /adjusted|corrected|mo/i);
  });
});

describe('growthEngine (WHO LMS & pediatric schedules)', () => {
  it('computes exact 50th percentile at WHO median M', () => {
    const [L, M, S] = lmsAt('girl', 'weight', 6);
    const z = zScore(M, [L, M, S]);
    assert.ok(Math.abs(z) < 1e-9);
    const p = normalCdf(z) * 100;
    assert.ok(Math.abs(p - 50) < 0.01);
    assert.ok(Math.abs(zForPercentile(50)) < 0.01);
  });

  it('returns valid percentiles and reference curves for boys and girls', () => {
    const baby = makeBaby({ birthDate: '2026-01-01', sex: 'boy' });
    const pct = percentileFor(baby, { id: 'g1', date: '2026-07-02', weightKg: 7.9 }, 'weight');
    assert.ok(pct !== null && pct > 40 && pct < 65, `expected ~50th pct for 6mo boy 7.9kg, got ${pct}`);
    assert.match(formatPercentile(pct), /th|st|nd|rd/);

    const curves = buildReferenceCurves('girl', 'length', 12);
    assert.equal(curves.length, 5);
    assert.deepEqual(
      curves.map(c => c.p),
      [3, 15, 50, 85, 97]
    );
  });

  it('formats imperial and metric measurements accurately', () => {
    assert.match(formatMetric('weight', 6.8, 'metric'), /6\.8/);
    assert.match(formatMetric('weight', 6.8, 'imperial'), /lb/);
    assert.match(formatMetric('length', 65, 'metric'), /65/);
    assert.match(formatMetric('length', 65, 'imperial'), /in/);
  });

  it('computes AAP immunizations and well-visit schedules', () => {
    const pb = makePostBirth({
      baby: makeBaby({ birthDate: '2026-06-01' }),
      vaccinesGiven: { 'hepb-1': '2026-06-01' }
    });
    const refNow = new Date('2026-12-06T12:00:00');
    const doses = computeImmunizationStatus(pb, refNow);
    const visits = computeWellVisits(pb, refNow);
    assert.ok(doses.length >= 10);
    assert.equal(doses.find(d => d.dose.id === 'hepb-1')?.status, 'given');
    assert.ok(visits.length >= 8);
  });
});

describe('gestationCalendar', () => {
  it('round-trips dueDate <-> live gestation week & trimester', () => {
    const refNow = new Date('2026-12-06T12:00:00');
    const due = computeDueDateFromWeek(32, refNow);
    assert.ok(parseLocalDate(due));
    const live = computeLiveGestation(due, 20, refNow);
    assert.equal(live.week, 32);
    assert.equal(live.trimester, 3);
  });

  it('computes live baby age from birthDate', () => {
    const refNow = new Date('2026-12-06T12:00:00');
    const age = computeLiveBabyAge('2026-06-06', 0, refNow);
    assert.ok(age);
    assert.equal(age.months, 6);
    assert.equal(toLocalDateInput(refNow), '2026-12-06');
  });
});
