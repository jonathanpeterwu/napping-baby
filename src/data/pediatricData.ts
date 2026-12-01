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
  sleepSource: string;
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
    wwRangeText: '35 – 60 min (cue-led)',
    targetNaps: 5,
    napDurations: [55, 65, 50, 45, 35],
    daySleepTarget: [240, 360],
    totalSleep24h: '14 – 17 hrs',
    sleepSource: 'NSF 2015 (wide newborn variation)',
    feedIntervalBreast: 135,
    feedIntervalFormula: 165,
    feedIntervalText: 'Every 2 – 3 hrs (8–12x/day)',
    bottleOz: '1.5 – 3 oz',
    solidMeals: 0,
    solidsNote: 'Milk only + 400 IU/day Vitamin D if breastfed (AAP)',
    bedtimeRange: [1200, 1290],
    wetDiaperMin: 6,
    keyInsight: 'Circadian rhythms are still immature, so sleep occurs around the clock. Feed on demand (wake every 2–3 hrs until back at birth weight per AAP), give 400 IU/day Vitamin D for breastfed infants, and look for ≥6 wet diapers/day after day 5.'
  },
  {
    id: 'young-infant',
    label: '6 – 12 wks',
    minWeeks: 6,
    maxWeeks: 12,
    wakeWindows: [60, 70, 75, 80, 90],
    wwRangeText: '60 – 90 min (cue-led)',
    targetNaps: 4,
    napDurations: [60, 75, 50, 35],
    daySleepTarget: [240, 300],
    totalSleep24h: '14 – 17 hrs',
    sleepSource: 'NSF 2015 (AASM starts at 4 mo)',
    feedIntervalBreast: 165,
    feedIntervalFormula: 195,
    feedIntervalText: 'Every 2.5 – 3.5 hrs (7–9x/day)',
    bottleOz: '3 – 4.5 oz',
    solidMeals: 0,
    solidsNote: 'Milk only; stop swaddling at first attempt to roll (AAP 2022)',
    bedtimeRange: [1170, 1260],
    wetDiaperMin: 6,
    keyInsight: 'Endogenous melatonin rhythm typically emerges around 8–12 weeks (Kennaway et al.). Morning daylight exposure and dim, calm evenings help entrain circadian rhythm; discontinue swaddling at the very first sign of rolling (AAP 2022).'
  },
  {
    id: '3-4m',
    label: '3 – 4 mo',
    minWeeks: 12,
    maxWeeks: 20,
    wakeWindows: [80, 95, 105, 110, 120],
    wwRangeText: '1h 15m – 2h (cue-led)',
    targetNaps: 4,
    napDurations: [55, 65, 50, 35],
    daySleepTarget: [210, 270],
    totalSleep24h: '12 – 16 hrs',
    sleepSource: 'AASM / AAP Consensus (4–12 mo)',
    feedIntervalBreast: 180,
    feedIntervalFormula: 210,
    feedIntervalText: 'Every 3 – 3.5 hrs (6–8x/day)',
    bottleOz: '4 – 5.5 oz',
    solidMeals: 0,
    solidsNote: 'Milk only (high-risk severe eczema: ask pediatrician re: 4–6m peanut, NIAID)',
    bedtimeRange: [1140, 1215],
    wetDiaperMin: 6,
    keyInsight: 'Between 2 and 6 months, sleep architecture gradually transitions from newborn active/quiet sleep into distinct NREM/REM cycles (Galland et al., Sleep Med Rev). Short 30–50 min daytime naps are biologically normal.'
  },
  {
    id: '5-6m',
    label: '5 – 6 mo',
    minWeeks: 20,
    maxWeeks: 30,
    wakeWindows: [120, 135, 150, 165],
    wwRangeText: '2h – 2h 45m (cue-led)',
    targetNaps: 3,
    napDurations: [75, 75, 40],
    daySleepTarget: [180, 225],
    totalSleep24h: '12 – 16 hrs',
    sleepSource: 'AASM / AAP Consensus (4–12 mo)',
    feedIntervalBreast: 195,
    feedIntervalFormula: 225,
    feedIntervalText: 'Every 3 – 4 hrs (5–6x/day)',
    bottleOz: '5 – 6.5 oz',
    solidMeals: 1,
    solidsNote: 'Introduce iron-rich foods & early allergens ~6 mo (AAP / WHO / NIAID)',
    bedtimeRange: [1140, 1200],
    wetDiaperMin: 5,
    keyInsight: 'Around 6 months (when sitting with minimal support and showing interest), introduce iron-rich foods and common allergens like thinned peanut & well-cooked egg (LEAP Trial, NEJM 2015; AAP 2019). Milk remains primary nutrition.'
  },
  {
    id: '7-8m',
    label: '7 – 8 mo',
    minWeeks: 30,
    maxWeeks: 39,
    wakeWindows: [165, 185, 210],
    wwRangeText: '2h 30m – 3h 30m (cue-led)',
    targetNaps: 2,
    napDurations: [85, 85],
    daySleepTarget: [150, 210],
    totalSleep24h: '12 – 16 hrs',
    sleepSource: 'AASM / AAP Consensus (4–12 mo)',
    feedIntervalBreast: 210,
    feedIntervalFormula: 240,
    feedIntervalText: 'Every 3.5 – 4 hrs (4–5x/day)',
    bottleOz: '6 – 7.5 oz',
    solidMeals: 2,
    solidsNote: '2 iron- & nutrient-rich meals/day + regular allergen maintenance (AAP/WHO)',
    bedtimeRange: [1125, 1200],
    wetDiaperMin: 5,
    keyInsight: 'Many infants naturally consolidate from 3 to 2 daytime naps between 6 and 9 months as homeostatic sleep pressure matures. Keep introduced allergens in the weekly rotation to support oral tolerance (NIAID).'
  },
  {
    id: '9-11m',
    label: '9 – 11 mo',
    minWeeks: 39,
    maxWeeks: 52,
    wakeWindows: [180, 200, 235],
    wwRangeText: '3h – 4h (cue-led)',
    targetNaps: 2,
    napDurations: [80, 80],
    daySleepTarget: [150, 180],
    totalSleep24h: '12 – 16 hrs',
    sleepSource: 'AASM / AAP Consensus (4–12 mo)',
    feedIntervalBreast: 240,
    feedIntervalFormula: 240,
    feedIntervalText: 'Every ~4 hrs (4x/day)',
    bottleOz: '6 – 8 oz',
    solidMeals: 3,
    solidsNote: '3 soft finger-food meals/day; no honey or whole cow\'s milk <12 mo (AAP/CDC)',
    bedtimeRange: [1140, 1200],
    wetDiaperMin: 5,
    keyInsight: 'Offer soft, pincer-grasp finger foods across textures while keeping breastmilk or formula as main hydration (small sips of water 4–8 oz/day in an open/straw cup per Healthy Eating Research / AAP). Never give honey <12 mo.'
  },
  {
    id: '12-14m',
    label: '12 – 14 mo',
    minWeeks: 52,
    maxWeeks: 65,
    wakeWindows: [210, 225, 255],
    wwRangeText: '3h 30m – 4h 15m (cue-led)',
    targetNaps: 2,
    napDurations: [70, 75],
    daySleepTarget: [120, 165],
    totalSleep24h: '11 – 14 hrs',
    sleepSource: 'AASM / AAP Consensus (1–2 yrs)',
    feedIntervalBreast: 270,
    feedIntervalFormula: 270,
    feedIntervalText: '3 meals + 2 snacks (whole milk ≤16–20 oz)',
    bottleOz: '4 – 6 oz cup',
    solidMeals: 3,
    solidsNote: 'Solids lead; open/straw cups; avoid added sugars <24 mo (AHA/DGA)',
    bedtimeRange: [1155, 1215],
    wetDiaperMin: 4,
    keyInsight: 'After 12 months, solids take the nutritional lead. Limit whole cow\'s milk to ≤16–20 oz/day so it does not displace iron-rich foods (AAP), transition off bottles, and expect the 2-to-1 nap shift naturally between 13 and 18 months.'
  },
  {
    id: '15-24m',
    label: '15 – 24 mo',
    minWeeks: 65,
    maxWeeks: 110,
    wakeWindows: [315, 330],
    wwRangeText: '5h – 5h 45m (cue-led)',
    targetNaps: 1,
    napDurations: [120],
    daySleepTarget: [90, 150],
    totalSleep24h: '11 – 14 hrs',
    sleepSource: 'AASM / AAP Consensus (1–2 yrs)',
    feedIntervalBreast: 270,
    feedIntervalFormula: 270,
    feedIntervalText: '3 balanced meals + 2 snacks',
    bottleOz: '4 – 5 oz cup',
    solidMeals: 3,
    solidsNote: 'Family meals; water freely; no added sugars <24 mo (AHA / DGA 2020–2025)',
    bedtimeRange: [1155, 1230],
    wetDiaperMin: 4,
    keyInsight: 'Consistent bedtime routines (bath, story, dim lights) are strongly associated with earlier sleep onset and longer consolidated night sleep in toddlers (Mindell et al., Sleep 2015). Aim for 11–14 total hrs/24h (AASM/AAP).'
  }
];

export const CUE_MODES: CueModeMeta[] = [
  { id: 'normal', label: 'Content & baseline', wwDelta: 0, feedDelta: 0, tip: '' },
  { id: 'early_sleepy', label: 'Early sleepy cues', wwDelta: -15, feedDelta: 0, tip: 'Cue-led estimate: shortened next window ~15 min to match observed drowsiness.' },
  { id: 'overtired', label: 'Fussy / overtired', wwDelta: -25, feedDelta: 0, tip: 'Cue-led estimate: shortened window ~25 min — prioritize a calm, low-stimulation wind-down.' },
  { id: 'growth_spurt', label: 'Extra hungry / cluster', wwDelta: -5, feedDelta: -30, tip: 'Responsive feeding (AAP/WHO): tightened feed reminders by 30 min to follow hunger cues.' }
];

export function getBracketForAge(months: number, extraWeeks: number, preemieWeeks: number) {
  const effectiveWeeks = Math.max(0, Math.round(months * 4.33 + (extraWeeks || 0) - (preemieWeeks || 0)));
  const bracket =
    AGE_BRACKETS.find(b => effectiveWeeks >= b.minWeeks && effectiveWeeks < b.maxWeeks) ||
    AGE_BRACKETS[AGE_BRACKETS.length - 1];
  return { bracket, effectiveWeeks };
}
