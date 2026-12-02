// Routine 0–24 month immunizations & well-child visits.
// Sources: AAP Recommended Child & Adolescent Immunization Schedule (2026) and
// AAP Bright Futures Periodicity Schedule. Always confirm with your pediatrician —
// combination brands (e.g. Pentacel, Vaxelis) and catch-up plans change exact doses.

export interface ImmunizationDose {
  id: string;
  vaccine: string;
  short: string;
  dose: string;
  /** Recommended window, in chronological months from birth */
  fromMonths: number;
  toMonths: number;
  note?: string;
}

export const IMMUNIZATION_DOSES: readonly ImmunizationDose[] = [
  { id: 'hepb-1', vaccine: 'Hepatitis B', short: 'HepB', dose: 'Dose 1', fromMonths: 0, toMonths: 0.1, note: 'Within 24 hours of birth' },
  { id: 'rsv-mab', vaccine: 'RSV antibody (nirsevimab / clesrovimab)', short: 'RSV', dose: '1 dose', fromMonths: 0, toMonths: 8, note: 'Only if mom didn’t get the RSV vaccine in pregnancy; timed to RSV season' },
  { id: 'hepb-2', vaccine: 'Hepatitis B', short: 'HepB', dose: 'Dose 2', fromMonths: 1, toMonths: 2 },
  { id: 'rv-1', vaccine: 'Rotavirus (oral)', short: 'RV', dose: 'Dose 1', fromMonths: 2, toMonths: 3.5, note: 'First dose must be given before 15 weeks' },
  { id: 'dtap-1', vaccine: 'Diphtheria, Tetanus, Pertussis', short: 'DTaP', dose: 'Dose 1', fromMonths: 2, toMonths: 3 },
  { id: 'hib-1', vaccine: 'Haemophilus influenzae type b', short: 'Hib', dose: 'Dose 1', fromMonths: 2, toMonths: 3 },
  { id: 'pcv-1', vaccine: 'Pneumococcal conjugate', short: 'PCV', dose: 'Dose 1', fromMonths: 2, toMonths: 3 },
  { id: 'ipv-1', vaccine: 'Polio (inactivated)', short: 'IPV', dose: 'Dose 1', fromMonths: 2, toMonths: 3 },
  { id: 'rv-2', vaccine: 'Rotavirus (oral)', short: 'RV', dose: 'Dose 2', fromMonths: 4, toMonths: 5 },
  { id: 'dtap-2', vaccine: 'Diphtheria, Tetanus, Pertussis', short: 'DTaP', dose: 'Dose 2', fromMonths: 4, toMonths: 5 },
  { id: 'hib-2', vaccine: 'Haemophilus influenzae type b', short: 'Hib', dose: 'Dose 2', fromMonths: 4, toMonths: 5 },
  { id: 'pcv-2', vaccine: 'Pneumococcal conjugate', short: 'PCV', dose: 'Dose 2', fromMonths: 4, toMonths: 5 },
  { id: 'ipv-2', vaccine: 'Polio (inactivated)', short: 'IPV', dose: 'Dose 2', fromMonths: 4, toMonths: 5 },
  { id: 'rv-3', vaccine: 'Rotavirus (oral)', short: 'RV', dose: 'Dose 3', fromMonths: 6, toMonths: 8, note: 'Only for the 3-dose brand (RotaTeq); none after 8 months' },
  { id: 'dtap-3', vaccine: 'Diphtheria, Tetanus, Pertussis', short: 'DTaP', dose: 'Dose 3', fromMonths: 6, toMonths: 7 },
  { id: 'hib-3', vaccine: 'Haemophilus influenzae type b', short: 'Hib', dose: 'Dose 3', fromMonths: 6, toMonths: 7, note: 'Brand-dependent — some Hib series skip this dose' },
  { id: 'pcv-3', vaccine: 'Pneumococcal conjugate', short: 'PCV', dose: 'Dose 3', fromMonths: 6, toMonths: 7 },
  { id: 'hepb-3', vaccine: 'Hepatitis B', short: 'HepB', dose: 'Dose 3', fromMonths: 6, toMonths: 18 },
  { id: 'ipv-3', vaccine: 'Polio (inactivated)', short: 'IPV', dose: 'Dose 3', fromMonths: 6, toMonths: 18 },
  { id: 'flu-1', vaccine: 'Influenza', short: 'Flu', dose: 'Yearly (2 doses first season)', fromMonths: 6, toMonths: 24, note: 'Every fall from 6 months; first season needs 2 doses 4 weeks apart' },
  { id: 'covid-1', vaccine: 'COVID-19', short: 'COVID', dose: 'Primary series', fromMonths: 6, toMonths: 24, note: 'AAP recommends for 6–23 months; discuss timing with your pediatrician' },
  { id: 'hib-4', vaccine: 'Haemophilus influenzae type b', short: 'Hib', dose: 'Booster', fromMonths: 12, toMonths: 15 },
  { id: 'pcv-4', vaccine: 'Pneumococcal conjugate', short: 'PCV', dose: 'Dose 4', fromMonths: 12, toMonths: 15 },
  { id: 'mmr-1', vaccine: 'Measles, Mumps, Rubella', short: 'MMR', dose: 'Dose 1', fromMonths: 12, toMonths: 15 },
  { id: 'var-1', vaccine: 'Varicella (chickenpox)', short: 'VAR', dose: 'Dose 1', fromMonths: 12, toMonths: 15 },
  { id: 'hepa-1', vaccine: 'Hepatitis A', short: 'HepA', dose: 'Dose 1', fromMonths: 12, toMonths: 23 },
  { id: 'dtap-4', vaccine: 'Diphtheria, Tetanus, Pertussis', short: 'DTaP', dose: 'Dose 4', fromMonths: 15, toMonths: 18 },
  { id: 'hepa-2', vaccine: 'Hepatitis A', short: 'HepA', dose: 'Dose 2', fromMonths: 18, toMonths: 24, note: '6+ months after dose 1' }
];

export interface WellVisit {
  id: string;
  label: string;
  /** Target age in days from birth */
  ageDays: number;
  focus: string;
}

export const WELL_VISITS: readonly WellVisit[] = [
  { id: 'wv-newborn', label: 'Newborn (3–5 days)', ageDays: 4, focus: 'Weight check vs. birth weight, jaundice, feeding' },
  { id: 'wv-1m', label: '1 month', ageDays: 30, focus: 'Growth, feeding, HepB #2 (1–2 mo)' },
  { id: 'wv-2m', label: '2 months', ageDays: 61, focus: 'First big vaccine visit' },
  { id: 'wv-4m', label: '4 months', ageDays: 122, focus: 'Vaccines, rolling, sleep changes' },
  { id: 'wv-6m', label: '6 months', ageDays: 183, focus: 'Vaccines, solids & allergens, flu season' },
  { id: 'wv-9m', label: '9 months', ageDays: 274, focus: 'Developmental screen, sitting & crawling' },
  { id: 'wv-12m', label: '12 months', ageDays: 365, focus: 'MMR, varicella, HepA, lead & anemia screen' },
  { id: 'wv-15m', label: '15 months', ageDays: 456, focus: 'Boosters, walking, words' },
  { id: 'wv-18m', label: '18 months', ageDays: 548, focus: 'Autism screen (M-CHAT), DTaP #4' },
  { id: 'wv-24m', label: '24 months', ageDays: 730, focus: 'Autism screen, language, HepA #2' }
];
