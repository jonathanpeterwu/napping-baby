import type { ChecklistItem, TrimesterTask } from '../types';

export interface WeekMilestone {
  minW: number;
  maxW: number;
  size: string;
  dev: string;
  focus: string;
}

export interface TrimesterMeta {
  number: 1 | 2 | 3;
  title: string;
  weeks: string;
  extraKcal: string;
  protein: string;
  water: string;
  keyNutrients: string;
  focusText: string;
}

export const WEEK_MILESTONES: WeekMilestone[] = [
  { minW: 4, maxW: 7, size: 'Blueberry (~0.5 in)', dev: 'Neural tube closes and early cardiac activity begins; the placenta starts forming.', focus: 'Begin daily folate (400–800 mcg), schedule your first prenatal appointment, and prioritize rest.' },
  { minW: 8, maxW: 11, size: 'Fig to Lime (~1.5 in)', dev: 'All major organs begin developing; tiny fingers, toes, and facial features emerge.', focus: 'Complete first OB/midwife visit & dating ultrasound; discuss genetic screening options (NIPT / NT).' },
  { minW: 12, maxW: 13, size: 'Plum (~2.5–3 in)', dev: 'Reflexes develop and baby begins moving spontaneously; first-trimester nausea often begins easing.', focus: 'Wrap up Trimester 1! Review screening results and map out parental leave & budget.' },
  { minW: 14, maxW: 17, size: 'Lemon to Pear (~4–5 in)', dev: 'Baby practices swallowing and facial expressions; skeleton steadily hardens.', focus: 'Second-trimester energy window — add +340 kcal/day of nutrient-dense whole foods.' },
  { minW: 18, maxW: 22, size: 'Bell Pepper to Banana (~7–11 in)', dev: 'Hearing develops so baby hears your voice & heartbeat; first flutters ("quickening") appear.', focus: 'Complete the 18–22 week anatomy scan and plan an AAP safe-sleep nursery setup.' },
  { minW: 23, maxW: 27, size: 'Ear of Corn to Cauliflower (~12–14 in)', dev: 'Lungs begin producing surfactant, sleep-wake cycles emerge, and brain growth accelerates.', focus: 'Gestational diabetes glucose screen (24–28 wks) and prenatal pediatrician meet-and-greet.' },
  { minW: 28, maxW: 31, size: 'Eggplant to Coconut (~15–16 in)', dev: 'Eyes open and track light; baby practices rhythmic breathing and kicks noticeably.', focus: 'Start Trimester 3 daily kick counts (10 movements in <2 hrs) and Tdap vaccine (27–36 wks).' },
  { minW: 32, maxW: 35, size: 'Squash to Pineapple (~17–18 in)', dev: 'Baby gains ~0.5 lb per week, stores iron for the first 6 months, and often turns head-down.', focus: 'Seasonal maternal RSV vaccine (32–36 wks), rear-facing car seat install, pack hospital bag.' },
  { minW: 36, maxW: 41, size: 'Honeydew to Watermelon (~19–21 in)', dev: 'Full-term readiness! Lungs mature, vernix thins, and baby settles lower into the pelvis.', focus: 'Group B Strep swab (36–37 wks), review 5-1-1 labor rule, and finalize newborn sleep shifts.' }
];

export const TRIMESTER_INFO: Record<1 | 2 | 3, TrimesterMeta> = {
  1: {
    number: 1,
    title: 'Trimester 1',
    weeks: 'Weeks 1 – 13',
    extraKcal: '+0 kcal/day (focus on nutrient density)',
    protein: '71g+ / day',
    water: '80 – 96 oz / day',
    keyNutrients: 'Folate 400–800 mcg, Vitamin B6 (nausea), Choline 450 mg, Iron 27 mg',
    focusText: 'Organ development, initial prenatal labs, nausea care, and genetic screening choices.'
  },
  2: {
    number: 2,
    title: 'Trimester 2',
    weeks: 'Weeks 14 – 27',
    extraKcal: '+340 kcal/day',
    protein: '71 – 85g / day',
    water: '80 – 100 oz / day',
    keyNutrients: 'Calcium 1,000 mg, Vitamin D 600 IU, Omega-3 DHA 200–300 mg, Iron 27 mg',
    focusText: 'Anatomy ultrasound, glucose screening, pediatrician selection, and safe-sleep nursery setup.'
  },
  3: {
    number: 3,
    title: 'Trimester 3',
    weeks: 'Weeks 28 – 40+',
    extraKcal: '+450 kcal/day',
    protein: '85 – 100g / day',
    water: '90 – 110 oz / day',
    keyNutrients: 'Iron (baby stores 6-month supply), DHA, Fiber, Magnesium',
    focusText: 'Daily kick counts, Tdap & RSV vaccines, GBS swab, car seat inspection, and postpartum plan.'
  }
};

export const DEFAULT_TRIMESTER_TASKS: TrimesterTask[] = [
  { id: 't1-1', trimester: 1, timing: 'Wks 4–8', category: 'Medical', title: 'Start daily prenatal vitamin (folate 400–800 mcg, iron, choline, DHA)', done: true },
  { id: 't1-2', trimester: 1, timing: 'Wks 8–10', category: 'Medical', title: 'Complete first OB/midwife visit, blood panel & dating ultrasound', done: true },
  { id: 't1-3', trimester: 1, timing: 'Wks 10–13', category: 'Screening', title: 'Discuss genetic screening options (NIPT / nuchal translucency scan)', done: true },
  { id: 't1-4', trimester: 1, timing: 'Wks 8–13', category: 'Planning', title: 'Review maternity coverage, FMLA & parental leave timeline', done: true },
  { id: 't1-5', trimester: 1, timing: 'Wks 6–13', category: 'Wellness', title: 'Prepare nausea-friendly snacks & confirm pregnancy-safe medications', done: true },
  { id: 't2-1', trimester: 2, timing: 'Wks 18–22', category: 'Medical', title: 'Complete 20-week anatomy ultrasound scan', done: true },
  { id: 't2-2', trimester: 2, timing: 'Wks 20–26', category: 'Baby Prep', title: 'Set up AAP safe-sleep space (firm flat crib/bassinet, room-sharing layout)', done: false },
  { id: 't2-3', trimester: 2, timing: 'Wks 24–28', category: 'Medical', title: 'Complete gestational diabetes glucose screening & iron/hemoglobin check', done: false },
  { id: 't2-4', trimester: 2, timing: 'Wks 22–27', category: 'Care Team', title: 'Interview & choose a pediatrician (prenatal meet-and-greet)', done: false },
  { id: 't2-5', trimester: 2, timing: 'Wks 20–27', category: 'Feeding', title: 'Order insurance-covered breast pump or set up bottle/formula station', done: false },
  { id: 't2-6', trimester: 2, timing: 'Wks 24–27', category: 'Classes', title: 'Enroll in childbirth, infant CPR, and newborn care classes', done: false },
  { id: 't3-1', trimester: 3, timing: 'Wks 27–36', category: 'Medical', title: 'Receive Tdap vaccine (27–36 wks) & ask about seasonal RSV vaccine (32–36 wks)', done: false },
  { id: 't3-2', trimester: 3, timing: 'Wks 28+', category: 'Monitoring', title: 'Begin daily fetal kick counts (10 movements within 2 hours)', done: false },
  { id: 't3-3', trimester: 3, timing: 'Wks 34–36', category: 'Safety', title: 'Install rear-facing infant car seat & get CPST safety check', done: false },
  { id: 't3-4', trimester: 3, timing: 'Wks 35–37', category: 'Birth Prep', title: 'Pack hospital/birth bag & finalize 1-page birth preferences sheet', done: false },
  { id: 't3-5', trimester: 3, timing: 'Wks 36–37', category: 'Medical', title: 'Complete Group B Strep (GBS) swab & review 5-1-1 labor call rule', done: false },
  { id: 't3-6', trimester: 3, timing: 'Wks 34–39', category: 'Postpartum', title: 'Stock freezer meals & agree on Weeks 1–6 overnight sleep shifts', done: false }
];

export const DEFAULT_HOSPITAL_BAG: ChecklistItem[] = [
  { id: 'hb-1', label: 'Photo ID, insurance card, 1-page birth preferences', done: false },
  { id: 'hb-2', label: 'Extra-long phone charger (10 ft) + portable battery pack', done: false },
  { id: 'hb-3', label: 'Soft labor/postpartum robe, grip socks, comfortable nursing bra', done: false },
  { id: 'hb-4', label: 'Lip balm, toiletries, hair ties, insulated straw water bottle', done: false },
  { id: 'hb-5', label: 'Going-home outfits for baby (Newborn & 0–3m) + Velcro swaddle', done: false },
  { id: 'hb-6', label: 'Installed rear-facing car seat & pediatrician contact details', done: false }
];

export function getTrimesterForWeek(week: number): 1 | 2 | 3 {
  if (week <= 13) return 1;
  if (week <= 27) return 2;
  return 3;
}

export function getWeekMilestone(week: number): WeekMilestone {
  return (
    WEEK_MILESTONES.find(m => week >= m.minW && week <= m.maxW) ||
    WEEK_MILESTONES[WEEK_MILESTONES.length - 1]
  );
}
