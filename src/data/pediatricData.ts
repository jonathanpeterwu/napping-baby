import type { CueModeId } from '../types';

export interface AgeBracket {
  id: string;
  label: string;
  minWeeks: number;
  maxWeeks: number;
  wakeWindows: number[];
  wwRangeText: string;
  targetNaps: number;
  napDurations: number[];
  daySleepTarget: [number, number];
  totalSleep24h: string;
  feedIntervalBreast: number;
  feedIntervalFormula: number;
  feedIntervalText: string;
  bottleOz: string;
  solidMeals: number;
  solidsNote: string;
  bedtimeRange: [number, number];
  wetDiaperMin: number;
  keyInsight: string;
}

export interface CueModeMeta {
  id: CueModeId;
  label: string;
  wwDelta: number;
  feedDelta: number;
  tip: string;
}

export const AGE_BRACKETS: AgeBracket[] = [
  {
    id: 'newborn',
    label: '0 – 6 wks',
    minWeeks: 0,
    maxWeeks: 6,
    wakeWindows: [40, 45, 50, 50, 55, 60],
    wwRangeText: '35 – 60 min',
    targetNaps: 5,
    napDurations: [55, 65, 50, 45, 35],
    daySleepTarget: [240, 360],
    totalSleep24h: '14 – 17 hrs',
    feedIntervalBreast: 135,
    feedIntervalFormula: 165,
    feedIntervalText: 'Every 2 – 3 hrs (8–12x/day)',
    bottleOz: '1.5 – 3 oz',
    solidMeals: 0,
    solidsNote: 'Milk only (exclusive breastmilk or formula)',
    bedtimeRange: [1200, 1290],
    wetDiaperMin: 6,
    keyInsight: 'Day/night confusion is normal while circadian rhythm develops. Feed on demand (wake every 2–3 hrs until back at birth weight) and look for ≥6 wet diapers/day after day 5.'
  },
  {
    id: 'young-infant',
    label: '6 – 12 wks',
    minWeeks: 6,
    maxWeeks: 12,
    wakeWindows: [60, 70, 75, 80, 90],
    wwRangeText: '60 – 90 min',
    targetNaps: 4,
    napDurations: [60, 75, 50, 35],
    daySleepTarget: [240, 300],
    totalSleep24h: '14 – 17 hrs',
    feedIntervalBreast: 165,
    feedIntervalFormula: 195,
    feedIntervalText: 'Every 2.5 – 3.5 hrs (7–9x/day)',
    bottleOz: '3 – 4.5 oz',
    solidMeals: 0,
    solidsNote: 'Milk only; melatonin rhythm begins emerging',
    bedtimeRange: [1170, 1260],
    wetDiaperMin: 6,
    keyInsight: 'Melatonin begins rising in the evening around 8–12 weeks. Morning daylight exposure and a calm bedtime cue help anchor the longest night stretch.'
  },
  {
    id: '3-4m',
    label: '3 – 4 mo',
    minWeeks: 12,
    maxWeeks: 20,
    wakeWindows: [80, 95, 105, 110, 120],
    wwRangeText: '1h 15m – 2h',
    targetNaps: 4,
    napDurations: [55, 65, 50, 35],
    daySleepTarget: [210, 270],
    totalSleep24h: '12 – 16 hrs',
    feedIntervalBreast: 180,
    feedIntervalFormula: 210,
    feedIntervalText: 'Every 3 – 3.5 hrs (6–8x/day)',
    bottleOz: '4 – 5.5 oz',
    solidMeals: 0,
    solidsNote: 'Milk only; stop swaddling at first signs of rolling',
    bedtimeRange: [1140, 1215],
    wetDiaperMin: 6,
    keyInsight: 'Sleep cycles permanently mature into ~45-minute cycles around 4 months, making short 30–45 min catnaps very common. Keep the last catnap brief so bedtime stays protected.'
  },
  {
    id: '5-6m',
    label: '5 – 6 mo',
    minWeeks: 20,
    maxWeeks: 30,
    wakeWindows: [120, 135, 150, 165],
    wwRangeText: '2h – 2h 45m',
    targetNaps: 3,
    napDurations: [75, 75, 40],
    daySleepTarget: [180, 225],
    totalSleep24h: '12 – 16 hrs',
    feedIntervalBreast: 195,
    feedIntervalFormula: 225,
    feedIntervalText: 'Every 3 – 4 hrs (5–6x/day)',
    bottleOz: '5 – 6.5 oz',
    solidMeals: 1,
    solidsNote: 'Start 1 solid meal ~6 mo (45–60 min after milk)',
    bedtimeRange: [1140, 1200],
    wetDiaperMin: 5,
    keyInsight: 'Most 5–6 month babies settle onto 3 naps with graduated wake windows. Around 6 months, introduce iron-rich solids 45–60 min after a milk feed once readiness cues appear.'
  },
  {
    id: '7-8m',
    label: '7 – 8 mo',
    minWeeks: 30,
    maxWeeks: 39,
    wakeWindows: [165, 185, 210],
    wwRangeText: '2h 30m – 3h 30m',
    targetNaps: 2,
    napDurations: [85, 85],
    daySleepTarget: [150, 210],
    totalSleep24h: '12 – 16 hrs',
    feedIntervalBreast: 210,
    feedIntervalFormula: 240,
    feedIntervalText: 'Every 3.5 – 4 hrs (4–5x/day)',
    bottleOz: '6 – 7.5 oz',
    solidMeals: 2,
    solidsNote: '2 solid meals/day (~60 min after milk feeds)',
    bedtimeRange: [1125, 1200],
    wetDiaperMin: 5,
    keyInsight: 'Prime window for the 3-to-2 nap transition. An earlier bedtime (6:30–6:45 PM) on 2-nap days is normal and prevents overtired night wakings.'
  },
  {
    id: '9-11m',
    label: '9 – 11 mo',
    minWeeks: 39,
    maxWeeks: 52,
    wakeWindows: [180, 200, 235],
    wwRangeText: '3h – 4h',
    targetNaps: 2,
    napDurations: [80, 80],
    daySleepTarget: [150, 180],
    totalSleep24h: '12 – 16 hrs',
    feedIntervalBreast: 240,
    feedIntervalFormula: 240,
    feedIntervalText: 'Every ~4 hrs (4x/day)',
    bottleOz: '6 – 8 oz',
    solidMeals: 3,
    solidsNote: '3 solid meals/day; no honey or whole cow\'s milk <12 mo',
    bedtimeRange: [1140, 1200],
    wetDiaperMin: 5,
    keyInsight: 'A 3 / 3.25 / 4-hour rhythm works well for most 9–11 month babies. Motor milestones and separation anxiety can temporarily cause nap protest — wait before dropping to 1 nap.'
  },
  {
    id: '12-14m',
    label: '12 – 14 mo',
    minWeeks: 52,
    maxWeeks: 65,
    wakeWindows: [210, 225, 255],
    wwRangeText: '3h 30m – 4h 15m',
    targetNaps: 2,
    napDurations: [70, 75],
    daySleepTarget: [120, 165],
    totalSleep24h: '11 – 14 hrs',
    feedIntervalBreast: 270,
    feedIntervalFormula: 270,
    feedIntervalText: '3 meals + 2 snacks (milk ≤16–20 oz)',
    bottleOz: '4 – 6 oz cup',
    solidMeals: 3,
    solidsNote: 'Solids lead nutrition; transition to open/straw cups',
    bedtimeRange: [1155, 1215],
    wetDiaperMin: 4,
    keyInsight: 'Solids now take the lead ahead of milk. Cap total day sleep around 2–2.5 hrs so night sleep stays consolidated; most toddlers drop to 1 nap between 13 and 18 months.'
  },
  {
    id: '15-24m',
    label: '15 – 24 mo',
    minWeeks: 65,
    maxWeeks: 110,
    wakeWindows: [315, 330],
    wwRangeText: '5h – 5h 45m',
    targetNaps: 1,
    napDurations: [120],
    daySleepTarget: [90, 150],
    totalSleep24h: '11 – 14 hrs',
    feedIntervalBreast: 270,
    feedIntervalFormula: 270,
    feedIntervalText: '3 balanced meals + 2 snacks',
    bottleOz: '4 – 5 oz cup',
    solidMeals: 3,
    solidsNote: 'Family meal schedule; water freely; milk with meals',
    bedtimeRange: [1155, 1230],
    wetDiaperMin: 4,
    keyInsight: 'One anchored midday nap around 12:15–12:45 PM balances daytime energy and bedtime sleep pressure. Serve lunch right before nap so hunger never cuts it short.'
  }
];

export const CUE_MODES: CueModeMeta[] = [
  { id: 'normal', label: 'Content & baseline', wwDelta: 0, feedDelta: 0, tip: '' },
  { id: 'early_sleepy', label: 'Early sleepy cues', wwDelta: -15, feedDelta: 0, tip: 'Shortened next wake window by 15 min to catch the optimal sleep wave.' },
  { id: 'overtired', label: 'Fussy / overtired', wwDelta: -25, feedDelta: 0, tip: 'Trimmed wake window by 25 min — prioritize a calm, dim reset right away.' },
  { id: 'growth_spurt', label: 'Extra hungry / growth spurt', wwDelta: -5, feedDelta: -30, tip: 'Tightened feed cadence by 30 min to support cluster feeding / growth spurt.' }
];

export function getBracketForAge(months: number, extraWeeks: number, preemieWeeks: number) {
  const effectiveWeeks = Math.max(0, Math.round(months * 4.33 + (extraWeeks || 0) - (preemieWeeks || 0)));
  const bracket =
    AGE_BRACKETS.find(b => effectiveWeeks >= b.minWeeks && effectiveWeeks < b.maxWeeks) ||
    AGE_BRACKETS[AGE_BRACKETS.length - 1];
  return { bracket, effectiveWeeks };
}
