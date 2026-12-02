import { AGE_BRACKETS, CUE_MODES, getBracketForAge, type AgeBracket } from '../data/pediatricData';
import {
  computeLiveBabyAge,
  computeLiveGestation,
  formatFriendlyDate
} from '../utils/gestationCalendar';
import type { BabyProfile, LogEntry, PostBirthState, PregnancyState, ScheduleItem, UnitSystem } from '../types';
import { buildHealthSummaryLines } from './growthEngine';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function minsToTimeInput(mins: number): string {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function timeInputToMins(str: string): number {
  if (!str || !str.includes(':')) return 420;
  const [h, m] = str.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function formatClock(mins: number): string {
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const min = m % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad2(min)} ${period}`;
}

export function formatDuration(mins: number): string {
  const m = Math.max(0, Math.round(mins));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

export function resolveLiveBabyAge(baby: BabyProfile): {
  months: number;
  weeks: number;
  extraDays: number;
  preemieWeeks: number;
  isFromBirthDate: boolean;
} {
  const live = computeLiveBabyAge(baby.birthDate, baby.dueDate);
  if (live) {
    return {
      months: live.months,
      weeks: live.weeks,
      extraDays: live.extraDays,
      preemieWeeks: live.autoPreemieWeeks !== null ? live.autoPreemieWeeks : baby.preemieWeeks,
      isFromBirthDate: true
    };
  }
  return {
    months: baby.months,
    weeks: baby.weeks,
    extraDays: 0,
    preemieWeeks: baby.preemieWeeks,
    isFromBirthDate: false
  };
}

export function formatAgeText(baby: BabyProfile): string {
  const age = resolveLiveBabyAge(baby);
  if (age.isFromBirthDate) {
    if (age.months === 0) {
      const totalWks = age.weeks;
      if (totalWks === 0) return `${age.extraDays}d old`;
      return age.extraDays > 0 ? `${totalWks}w ${age.extraDays}d` : `${totalWks} wk${totalWks === 1 ? '' : 's'}`;
    }
    if (age.months < 6 && age.extraDays > 0) {
      return age.weeks > 0 ? `${age.months}m ${age.weeks}w ${age.extraDays}d` : `${age.months}m ${age.extraDays}d`;
    }
    return age.weeks > 0 ? `${age.months}m ${age.weeks}w` : `${age.months} mo`;
  }
  if (age.months === 0) return `${Math.max(1, age.weeks)} wk${age.weeks === 1 ? '' : 's'}`;
  return age.weeks > 0 ? `${age.months}m ${age.weeks}w` : `${age.months} mo`;
}

export function buildSampleLogs(baby: BabyProfile, nowMins: number): LogEntry[] {
  const resolved = resolveLiveBabyAge(baby);
  const { bracket } = getBracketForAge(resolved.months, resolved.weeks, resolved.preemieWeeks);
  const wake = baby.wakeTimeMins;
  const logs: LogEntry[] = [
    { id: 'log-1', type: 'wake', startMins: wake, endMins: wake, detail: 'Morning wake-up' }
  ];
  let seq = 2;

  const feedInterval =
    baby.feedingType === 'formula'
      ? bracket.feedIntervalFormula
      : baby.feedingType === 'combo'
        ? Math.round((bracket.feedIntervalBreast + bracket.feedIntervalFormula) / 2)
        : bracket.feedIntervalBreast;

  if (wake + 15 <= nowMins) {
    logs.push({
      id: `log-${seq++}`,
      type: 'feed',
      startMins: wake + 15,
      endMins: wake + 35,
      detail:
        baby.feedingType === 'breast'
          ? 'Nursing (~18 min)'
          : `${bracket.bottleOz} ${baby.feedingType === 'formula' ? 'formula' : 'milk'}`
    });
  }

  if (baby.startedSolids && wake + 75 <= nowMins) {
    logs.push({
      id: `log-${seq++}`,
      type: 'solids',
      startMins: wake + 75,
      endMins: wake + 95,
      detail: baby.months >= 12 ? 'Eggs, berries & whole-grain toast' : 'Iron-rich oat cereal & mashed avocado'
    });
  }

  let cursor = wake;
  let lastFeed = wake + 15;
  for (let i = 0; i < bracket.targetNaps; i++) {
    const ww = bracket.wakeWindows[Math.min(i, bracket.wakeWindows.length - 1)];
    const ns = cursor + ww;
    const dur = bracket.napDurations[Math.min(i, bracket.napDurations.length - 1)];
    const ne = ns + dur;
    if (ne <= nowMins - 10) {
      logs.push({
        id: `log-${seq++}`,
        type: 'nap',
        startMins: ns,
        endMins: ne,
        detail: i === 0 ? 'Crib nap — settled smoothly' : 'Daytime nap'
      });
      cursor = ne;
      const nf = Math.max(ne + 10, lastFeed + feedInterval - 15);
      if (nf <= nowMins - 5 && nf < ne + 45) {
        logs.push({
          id: `log-${seq++}`,
          type: 'feed',
          startMins: nf,
          endMins: nf + 20,
          detail: baby.feedingType === 'breast' ? 'Nursing (~15 min)' : `${bracket.bottleOz} milk`
        });
        lastFeed = nf;
      }
    } else {
      break;
    }
  }

  return logs.sort((a, b) => a.startMins - b.startMins);
}

export interface ComputedPostBirthPlan {
  bracket: AgeBracket;
  effectiveWeeks: number;
  completedNaps: LogEntry[];
  completedFeeds: LogEntry[];
  completedSolids: LogEntry[];
  totalLoggedNapMins: number;
  projectedDaySleepMins: number;
  awakeSoFarMins: number;
  nextSleep: ScheduleItem;
  nextFeed: ScheduleItem | undefined;
  bedtimePrediction: ScheduleItem;
  predictions: ScheduleItem[];
  combinedTimeline: ScheduleItem[];
}

export function computePostBirthPlan(pb: PostBirthState): ComputedPostBirthPlan {
  const { baby, logs, nowMins, cueMode } = pb;
  const resolvedAge = resolveLiveBabyAge(baby);
  const { bracket, effectiveWeeks } = getBracketForAge(
    resolvedAge.months,
    resolvedAge.weeks,
    resolvedAge.preemieWeeks
  );
  const cue = CUE_MODES.find(c => c.id === cueMode) || CUE_MODES[0];

  const sortedLogs = [...logs].sort((a, b) => a.startMins - b.startMins);
  const wakeLog = sortedLogs.find(l => l.type === 'wake');
  const dayStart = wakeLog ? wakeLog.startMins : baby.wakeTimeMins;

  const completedNaps = sortedLogs.filter(l => l.type === 'nap');
  const completedFeeds = sortedLogs.filter(l => l.type === 'feed');
  const completedSolids = sortedLogs.filter(l => l.type === 'solids');

  const totalLoggedNapMins = completedNaps.reduce(
    (sum, n) => sum + Math.max(0, (n.endMins || n.startMins) - n.startMins),
    0
  );
  const lastNap = completedNaps[completedNaps.length - 1] || null;
  const lastNapDur = lastNap ? Math.max(0, (lastNap.endMins || lastNap.startMins) - lastNap.startMins) : null;
  const lastWakeEnd = lastNap ? lastNap.endMins || lastNap.startMins : dayStart;

  const baseFeedInt =
    baby.feedingType === 'formula'
      ? bracket.feedIntervalFormula
      : baby.feedingType === 'combo'
        ? Math.round((bracket.feedIntervalBreast + bracket.feedIntervalFormula) / 2)
        : bracket.feedIntervalBreast;
  const effectiveFeedInt = Math.max(105, baseFeedInt + cue.feedDelta);

  const predictions: ScheduleItem[] = [];
  let cursorWake = lastWakeEnd;
  let napIdx = completedNaps.length;
  const [minBed, maxBed] = bracket.bedtimeRange;
  const maxNapEndCutoff = maxBed - Math.min(180, bracket.wakeWindows[bracket.wakeWindows.length - 1] - 30);

  while (napIdx < bracket.targetNaps) {
    let ww = bracket.wakeWindows[Math.min(napIdx, bracket.wakeWindows.length - 1)];
    const notes: string[] = [];

    if (napIdx === completedNaps.length && lastNap && lastNapDur !== null && lastNapDur < 45 && effectiveWeeks >= 12) {
      ww = Math.max(55, ww - 15);
      notes.push(`Cue-led estimate: shortened ~15 min after a brief ${lastNapDur}m nap — watch baby's sleepy cues.`);
    }
    if (napIdx === completedNaps.length && cue.wwDelta !== 0) {
      ww = Math.max(35, ww + cue.wwDelta);
      notes.push(cue.tip);
    }

    const predStart = cursorWake + ww;
    if (predStart > maxNapEndCutoff - 20) break;

    let predDur = bracket.napDurations[Math.min(napIdx, bracket.napDurations.length - 1)];
    let predEnd = predStart + predDur;
    if (napIdx === bracket.targetNaps - 1 && predEnd > maxNapEndCutoff) {
      predEnd = Math.max(predStart + 25, maxNapEndCutoff);
      predDur = predEnd - predStart;
      notes.push(`Gently capped around ${formatDuration(predDur)} to preserve evening homeostatic sleep pressure.`);
    }

    if (notes.length === 0) {
      notes.push(`Cue-guided ~${formatDuration(ww)} awake estimate for ${bracket.label} (${bracket.sleepSource}).`);
    }

    predictions.push({
      id: `pred-nap-${napIdx + 1}`,
      type: 'nap',
      predicted: true,
      label: `Nap ${napIdx + 1}`,
      startMins: predStart,
      endMins: predEnd,
      wakeWindowMins: ww,
      detail: `Est. ${formatDuration(predDur)} · Cue window ~${formatDuration(ww)}`,
      rationale: notes.join(' ')
    });

    cursorWake = predEnd;
    napIdx++;
  }

  let lastWW = bracket.wakeWindows[bracket.wakeWindows.length - 1];
  if (predictions.filter(p => p.type === 'nap').length === 0) {
    if (lastNapDur !== null && lastNapDur < 45 && effectiveWeeks >= 12) lastWW = Math.max(90, lastWW - 15);
    if (cue.wwDelta !== 0) lastWW = Math.max(60, lastWW + cue.wwDelta);
  }

  const projectedDaySleepMins =
    totalLoggedNapMins +
    predictions.filter(p => p.type === 'nap').reduce((s, p) => s + (p.endMins - p.startMins), 0);

  let bedtimeMins = cursorWake + lastWW;
  let bedtimeRationale = `~${formatDuration(lastWW)} evening stretch builds homeostatic sleep pressure; anchor with a consistent bedtime routine (Mindell et al., Sleep 2015).`;
  if (projectedDaySleepMins < bracket.daySleepTarget[0] - 30) {
    bedtimeMins = Math.min(bedtimeMins, minBed);
    bedtimeRationale = `Offered slightly earlier after a lighter nap day (${formatDuration(projectedDaySleepMins)} day sleep) to support total 24h sleep (${bracket.totalSleep24h}, ${bracket.sleepSource}).`;
  } else {
    bedtimeMins = Math.max(minBed - 15, Math.min(maxBed + 15, bedtimeMins));
  }

  const bedtimePrediction: ScheduleItem = {
    id: 'pred-bedtime',
    type: 'bedtime',
    predicted: true,
    label: 'Bedtime',
    startMins: bedtimeMins,
    endMins: bedtimeMins + 30,
    wakeWindowMins: lastWW,
    detail: `Start wind-down at ${formatClock(bedtimeMins - 25)}`,
    rationale: bedtimeRationale
  };
  predictions.push(bedtimePrediction);

  const allNaps = [
    ...completedNaps.map(n => ({ start: n.startMins, end: n.endMins || n.startMins + 45 })),
    ...predictions.filter(p => p.type === 'nap').map(n => ({ start: n.startMins, end: n.endMins }))
  ];

  const lastFeedLog = completedFeeds[completedFeeds.length - 1] || null;
  let fCursor = lastFeedLog ? lastFeedLog.startMins : dayStart + 15;
  let fSeq = completedFeeds.length + 1;

  while (fSeq <= 12) {
    let nf = fCursor + effectiveFeedInt;
    if (nf >= bedtimeMins - 15) break;

    let alignNote = `Every ~${formatDuration(effectiveFeedInt)} (${baby.feedingType}) to front-load daytime calories.`;
    for (const n of allNaps) {
      if (nf >= n.start - 10 && nf < n.end) {
        if (nf - n.start <= 15 && n.start - fCursor >= 120) {
          nf = Math.max(nowMins, n.start - 20);
          alignNote = 'Offered 20 min before nap so baby settles comfortably without hunger.';
        } else {
          nf = n.end + 10;
          alignNote = 'Aligned right after nap wake-up (Eat–Play–Sleep rhythm).';
        }
      }
    }

    if (nf >= bedtimeMins - 20) break;

    const det =
      baby.months >= 12
        ? `Milk cup (${bracket.bottleOz}) or nursing`
        : baby.feedingType === 'breast'
          ? 'Breastfeed on demand (~15–20 min)'
          : `${bracket.bottleOz} ${baby.feedingType === 'formula' ? 'formula' : 'milk'}`;

    predictions.push({
      id: `pred-feed-${fSeq}`,
      type: 'feed',
      predicted: true,
      label: baby.months >= 12 ? `Milk / Snack ${fSeq}` : `Feed ${fSeq}`,
      startMins: nf,
      endMins: nf + 20,
      detail: det,
      rationale: cue.feedDelta !== 0 ? `${cue.tip} ${alignNote}` : alignNote
    });

    fCursor = nf;
    fSeq++;
  }

  const bedFeedStart = bedtimeMins - 30;
  const latestFeed = [...completedFeeds, ...predictions.filter(p => p.type === 'feed')]
    .sort((a, b) => a.startMins - b.startMins)
    .pop();
  if (!latestFeed || bedFeedStart - latestFeed.startMins >= 75) {
    predictions.push({
      id: 'pred-feed-bedtime',
      type: 'feed',
      predicted: true,
      label: 'Bedtime Feed',
      startMins: bedFeedStart,
      endMins: bedFeedStart + 20,
      detail: baby.months >= 12 ? 'Evening milk cup + brush teeth' : `Full feed (${bracket.bottleOz} / nursing)`,
      rationale: 'Start bedtime feed 25–30 min before lights out to top off calories while separating feeding from sleep onset.'
    });
  }

  const targetSolids = baby.startedSolids ? Math.max(1, bracket.solidMeals) : 0;
  if (targetSolids > completedSolids.length) {
    const slots =
      baby.months >= 12
        ? [dayStart + 45, dayStart + 285, bedtimeMins - 105]
        : [dayStart + 75, dayStart + 315, bedtimeMins - 95];
    const mealNames = ['Breakfast Solids', 'Lunch Solids', 'Dinner Solids'];
    let added = 0;
    for (let i = 0; i < slots.length && added < targetSolids - completedSolids.length; i++) {
      let t = slots[i];
      if (t < nowMins - 15) continue;
      for (const n of allNaps) {
        if (t >= n.start - 15 && t < n.end) t = n.end + 35;
      }
      if (t >= bedtimeMins - 45 || completedSolids.some(s => Math.abs(s.startMins - t) < 120)) continue;
      predictions.push({
        id: `pred-solids-${i + 1}`,
        type: 'solids',
        predicted: true,
        label: mealNames[i] || 'Solid Meal',
        startMins: t,
        endMins: t + 25,
        detail:
          baby.months >= 12
            ? 'Balanced family meal + water'
            : 'Offer 45–60 min after milk (iron-rich + allergen exposure)',
        rationale:
          baby.months >= 12
            ? 'Solids lead nutrition after 12 months; offer water freely.'
            : 'Spacing solids 45–60 min after milk preserves primary milk intake under 12 months.'
      });
      added++;
    }
  }

  const nextSleep =
    predictions
      .filter(p => (p.type === 'nap' || p.type === 'bedtime') && p.startMins >= nowMins - 30)
      .sort((a, b) => a.startMins - b.startMins)[0] || bedtimePrediction;

  const nextFeed =
    predictions
      .filter(p => p.type === 'feed' && p.startMins >= nowMins - 30)
      .sort((a, b) => a.startMins - b.startMins)[0] || predictions.find(p => p.type === 'feed');

  const logItems: ScheduleItem[] = sortedLogs.map(l => ({
    id: l.id,
    type: l.type,
    predicted: false,
    label:
      l.type === 'wake'
        ? 'Morning Wake-Up'
        : l.type === 'nap'
          ? 'Nap'
          : l.type === 'solids'
            ? 'Solid Meal'
            : 'Milk Feed',
    startMins: l.startMins,
    endMins: l.endMins,
    detail: l.detail
  }));

  const combinedTimeline = [...logItems, ...predictions].sort((a, b) => a.startMins - b.startMins);

  return {
    bracket,
    effectiveWeeks,
    completedNaps,
    completedFeeds,
    completedSolids,
    totalLoggedNapMins,
    projectedDaySleepMins,
    awakeSoFarMins: Math.max(0, nowMins - lastWakeEnd),
    nextSleep,
    nextFeed,
    bedtimePrediction,
    predictions,
    combinedTimeline
  };
}

export function buildVisitSummary(
  mode: 'pregnancy' | 'postbirth',
  pregnancy: PregnancyState,
  postbirth: PostBirthState,
  units: UnitSystem = 'imperial'
): string {
  if (mode === 'pregnancy') {
    const gest = computeLiveGestation(pregnancy.dueDate, pregnancy.currentWeek);
    const tri = gest.trimester;
    const done = pregnancy.tasks.filter(t => t.done).length;
    const openCurrent =
      pregnancy.tasks
        .filter(t => t.trimester === tri && !t.done)
        .map(t => `  - [${t.timing}] ${t.title}`)
        .join('\n') || '  - None remaining';
    return [
      'NURTURERHYTHM OB / MIDWIFE VISIT SUMMARY',
      `Baby: ${pregnancy.babyNickname}`,
      `Gestation: ${gest.exactLabel} (Trimester ${tri} · ${gest.countdownLabel})`,
      ...(pregnancy.dueDate ? [`Estimated Due Date: ${formatFriendlyDate(pregnancy.dueDate, true)}`] : []),
      `Feeding Plan: ${pregnancy.feedingPlan}`,
      `3-Trimester Checklist: ${done}/${pregnancy.tasks.length} completed`,
      `Kick Count Session: ${pregnancy.kicks.length} movements logged`,
      `Contractions Logged: ${pregnancy.contractions.length}`,
      '',
      `Open Trimester ${tri} Items:`,
      openCurrent
    ].join('\n');
  }

  const plan = computePostBirthPlan(postbirth);
  const resolvedAge = resolveLiveBabyAge(postbirth.baby);
  const logLines = postbirth.logs
    .map(
      l =>
        `  - ${formatClock(l.startMins)}${l.type === 'nap' && l.endMins > l.startMins ? `–${formatClock(l.endMins)}` : ''} | ${l.type.toUpperCase()} | ${l.detail}`
    )
    .join('\n');
  return [
    'NURTURERHYTHM PEDIATRICIAN / CAREGIVER SUMMARY',
    `Baby: ${postbirth.baby.name} (${formatAgeText(postbirth.baby)}${resolvedAge.preemieWeeks ? `, ${plan.effectiveWeeks}w adjusted` : ''})`,
    ...(postbirth.baby.birthDate ? [`Birth Date: ${formatFriendlyDate(postbirth.baby.birthDate, true)}`] : []),
    `Feeding Style: ${postbirth.baby.feedingType}${postbirth.baby.startedSolids ? ' + Solids' : ''}`,
    `Reference Time: ${formatClock(postbirth.nowMins)}`,
    '',
    'Totals Today:',
    `  - Day Sleep Logged: ${formatDuration(plan.totalLoggedNapMins)} (${plan.completedNaps.length}/${plan.bracket.targetNaps} naps)`,
    `  - Milk Feeds: ${plan.completedFeeds.length} · Solid Meals: ${plan.completedSolids.length}`,
    `  - Diapers: ${postbirth.wetDiapers} wet, ${postbirth.dirtyDiapers} dirty (target >=${plan.bracket.wetDiaperMin} wet/24h)`,
    '',
    'Upcoming AI Suggestions:',
    `  - Next Sleep: ${plan.nextSleep.label} at ${formatClock(plan.nextSleep.startMins)} (WW ${formatDuration(plan.nextSleep.wakeWindowMins || 0)})`,
    `  - Next Feed: ${plan.nextFeed ? formatClock(plan.nextFeed.startMins) : 'On demand'}`,
    `  - Projected Bedtime: ${formatClock(plan.bedtimePrediction.startMins)}`,
    '',
    'Logged Events:',
    logLines || '  - None yet',
    ...(() => {
      const health = buildHealthSummaryLines(postbirth, units);
      return health.length ? ['', ...health] : [];
    })()
  ].join('\n');
}

export { AGE_BRACKETS };
