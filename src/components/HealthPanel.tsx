import { useMemo, useState, type FormEvent } from 'react';
import {
  CM_PER_IN,
  KG_PER_LB,
  buildReferenceCurves,
  computeImmunizationStatus,
  computeWellVisits,
  formatMetric,
  formatPercentile,
  getMetricValue,
  latestWithMetric,
  percentileFor,
  plotAgeMonths,
  sortedGrowth,
  type DoseStatus,
  type GrowthMetric
} from '../engine/growthEngine';
import { triggerHaptic } from '../engine/nativeBridge';
import type { BabySex, GrowthEntry, MilestoneEntry, PostBirthState, UnitSystem } from '../types';
import { formatFriendlyDate, toLocalDateInput } from '../utils/gestationCalendar';
import { MilestonesCard } from './MilestonesCard';

interface HealthPanelProps {
  postbirth: PostBirthState;
  units: UnitSystem;
  onSetUnits: (u: UnitSystem) => void;
  onSetSex: (sex: BabySex) => void;
  onSetBirthDate: (iso: string) => void;
  onAddGrowth: (entry: GrowthEntry) => void;
  onDeleteGrowth: (id: string) => void;
  onToggleVaccine: (doseId: string) => void;
  onToggleVisit: (visitId: string) => void;
  onAddMilestone: (entry: MilestoneEntry) => void;
  onDeleteMilestone: (id: string) => void;
  onImportMilestones: (entries: MilestoneEntry[]) => void;
  onOpenGuides: () => void;
  onOpenReport: () => void;
}

const METRIC_LABEL: Record<GrowthMetric, string> = { weight: 'Weight', length: 'Length', head: 'Head' };

function toDisplay(metric: GrowthMetric, v: number, units: UnitSystem): number {
  if (units === 'metric') return v;
  return metric === 'weight' ? v / KG_PER_LB : v / CM_PER_IN;
}

function GrowthChart({
  postbirth,
  metric,
  units
}: {
  postbirth: PostBirthState;
  metric: GrowthMetric;
  units: UnitSystem;
}) {
  const baby = postbirth.baby;
  const sex = baby.sex;
  const points = sortedGrowth(postbirth.growth)
    .map(e => ({ e, v: getMetricValue(e, metric), m: plotAgeMonths(baby, e.date) }))
    .filter((p): p is { e: GrowthEntry; v: number; m: number } => p.v !== null && p.m !== null && p.m <= 24.5);

  const [todayIso] = useState(() => toLocalDateInput(new Date()));
  const todayAge = plotAgeMonths(baby, todayIso) ?? 0;
  const maxPointAge = points.reduce((mx, p) => Math.max(mx, p.m), 0);
  const maxMonth = Math.min(24, Math.max(3, Math.ceil(Math.max(todayAge, maxPointAge) + 2)));

  const curves = useMemo(() => (sex ? buildReferenceCurves(sex, metric, maxMonth) : []), [sex, metric, maxMonth]);

  if (!sex) return null;

  const W = 340;
  const H = 210;
  const padL = 34;
  const padR = 30;
  const padT = 10;
  const padB = 24;

  const allVals = [
    ...curves[0].points.map(p => p.value),
    ...curves[curves.length - 1].points.map(p => p.value),
    ...points.map(p => p.v)
  ].map(v => toDisplay(metric, v, units));
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const tickStep = [0.5, 1, 2, 5, 10].find(st => (rawMax - rawMin) / st <= 5) ?? 10;
  const yMin = Math.floor(rawMin / tickStep) * tickStep;
  const yMax = Math.ceil(rawMax / tickStep) * tickStep;

  const x = (m: number) => padL + (m / maxMonth) * (W - padL - padR);
  const y = (v: number) => padT + (1 - (toDisplay(metric, v, units) - yMin) / Math.max(1, yMax - yMin)) * (H - padT - padB);
  const path = (pts: { month: number; value: number }[]) =>
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.month).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
  const band = (lo: { month: number; value: number }[], hi: { month: number; value: number }[]) =>
    `${path(hi)} ${[...lo].reverse().map(p => `L${x(p.month).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ')} Z`;

  const [p3, p15, p50, p85, p97] = curves;
  const yTicks = Math.max(1, Math.round((yMax - yMin) / tickStep));
  const xStep = maxMonth <= 6 ? 1 : maxMonth <= 12 ? 2 : 3;
  const unitLabel = metric === 'weight' ? (units === 'metric' ? 'kg' : 'lb') : units === 'metric' ? 'cm' : 'in';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      role="img"
      aria-label={`${METRIC_LABEL[metric]} for age chart with WHO percentile curves`}
      style={{ display: 'block', color: 'var(--ink-muted)' }}
    >
      <path d={band(p3.points, p97.points)} fill="var(--sleep)" fillOpacity={0.07} />
      <path d={band(p15.points, p85.points)} fill="var(--sleep)" fillOpacity={0.1} />
      <path d={path(p50.points)} fill="none" stroke="var(--sleep)" strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray="4 4" />
      {[p3, p97].map(c => (
        <path key={c.p} d={path(c.points)} fill="none" stroke="var(--sleep)" strokeOpacity={0.25} strokeWidth={1} />
      ))}
      {curves.map(c => {
        const last = c.points[c.points.length - 1];
        return (
          <text key={`l${c.p}`} x={W - padR + 4} y={y(last.value) + 3} fontSize={8.5} fill="currentColor">
            {c.p}
          </text>
        );
      })}
      {Array.from({ length: yTicks + 1 }, (_, i) => {
        const v = yMin + ((yMax - yMin) * i) / yTicks;
        const yy = padT + (1 - i / yTicks) * (H - padT - padB);
        return (
          <g key={`y${i}`}>
            <line x1={padL} x2={W - padR} y1={yy} y2={yy} stroke="currentColor" strokeOpacity={0.08} />
            <text x={padL - 5} y={yy + 3} fontSize={8.5} textAnchor="end" fill="currentColor">
              {Number.isInteger(v) ? v : v.toFixed(1)}
            </text>
          </g>
        );
      })}
      {Array.from({ length: Math.floor(maxMonth / xStep) + 1 }, (_, i) => i * xStep).map(m => (
        <text key={`x${m}`} x={x(m)} y={H - 8} fontSize={8.5} textAnchor="middle" fill="currentColor">
          {m}m
        </text>
      ))}
      <text x={4} y={padT + 2} fontSize={8.5} fill="currentColor">
        {unitLabel}
      </text>
      {points.length > 1 && (
        <path
          d={points.map((p, i) => `${i ? 'L' : 'M'}${x(p.m).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={2}
          strokeLinecap="round"
        />
      )}
      {points.map(p => (
        <circle key={p.e.id} cx={x(p.m)} cy={y(p.v)} r={3.6} fill="var(--surface)" stroke="var(--primary)" strokeWidth={2} />
      ))}
    </svg>
  );
}

function AddMeasurementForm({
  units,
  onAdd,
  onCancel
}: {
  units: UnitSystem;
  onAdd: (e: GrowthEntry) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(() => toLocalDateInput(new Date()));
  const [lb, setLb] = useState('');
  const [oz, setOz] = useState('');
  const [kg, setKg] = useState('');
  const [len, setLen] = useState('');
  const [head, setHead] = useState('');
  const [err, setErr] = useState('');

  const num = (s: string) => {
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    let weightKg: number | null = null;
    if (units === 'metric') weightKg = num(kg);
    else {
      const l = num(lb) ?? 0;
      const o = num(oz) ?? 0;
      weightKg = l || o ? (l + o / 16) * KG_PER_LB : null;
    }
    const lenV = num(len);
    const headV = num(head);
    const lengthCm = lenV === null ? null : units === 'metric' ? lenV : lenV * CM_PER_IN;
    const headCm = headV === null ? null : units === 'metric' ? headV : headV * CM_PER_IN;
    if (!weightKg && !lengthCm && !headCm) {
      setErr('Add at least one measurement.');
      return;
    }
    void triggerHaptic('light');
    onAdd({
      id: `g-${Date.now()}`,
      date,
      weightKg: weightKg ? Math.round(weightKg * 1000) / 1000 : null,
      lengthCm: lengthCm ? Math.round(lengthCm * 10) / 10 : null,
      headCm: headCm ? Math.round(headCm * 10) / 10 : null
    });
  };

  const lenUnit = units === 'metric' ? 'cm' : 'in';

  return (
    <form className="tile-card card-pad stack-md" onSubmit={submit}>
      <div className="row-between">
        <h3 className="card-title">New measurement</h3>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          ✕
        </button>
      </div>
      <div className="field">
        <label htmlFor="g-date">Date measured</label>
        <input id="g-date" className="input tabular" type="date" value={date} onChange={e => setDate(e.target.value)} required />
      </div>
      {units === 'metric' ? (
        <div className="field">
          <label htmlFor="g-kg">Weight (kg)</label>
          <input id="g-kg" className="input tabular" inputMode="decimal" placeholder="5.40" value={kg} onChange={e => setKg(e.target.value)} />
        </div>
      ) : (
        <div className="grid-2">
          <div className="field">
            <label htmlFor="g-lb">Weight (lb)</label>
            <input id="g-lb" className="input tabular" inputMode="numeric" placeholder="11" value={lb} onChange={e => setLb(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="g-oz">+ oz</label>
            <input id="g-oz" className="input tabular" inputMode="decimal" placeholder="6" value={oz} onChange={e => setOz(e.target.value)} />
          </div>
        </div>
      )}
      <div className="grid-2">
        <div className="field">
          <label htmlFor="g-len">Length ({lenUnit})</label>
          <input id="g-len" className="input tabular" inputMode="decimal" value={len} onChange={e => setLen(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="g-head">Head ({lenUnit})</label>
          <input id="g-head" className="input tabular" inputMode="decimal" value={head} onChange={e => setHead(e.target.value)} />
        </div>
      </div>
      {err && <div style={{ color: 'var(--error)', fontSize: 12.5 }}>{err}</div>}
      <div className="row-wrap" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary">
          Save
        </button>
      </div>
    </form>
  );
}

function doseLabel(d: DoseStatus) {
  return `${d.dose.short} · ${d.dose.dose}`;
}

export function HealthPanel({
  postbirth,
  units,
  onSetUnits,
  onSetSex,
  onSetBirthDate,
  onAddGrowth,
  onDeleteGrowth,
  onToggleVaccine,
  onToggleVisit,
  onAddMilestone,
  onDeleteMilestone,
  onImportMilestones,
  onOpenGuides,
  onOpenReport
}: HealthPanelProps) {
  const baby = postbirth.baby;
  const [section, setSection] = useState<'growth' | 'checkups' | 'keepsakes'>('growth');
  const [metric, setMetric] = useState<GrowthMetric>('weight');
  const [adding, setAdding] = useState(false);
  const [showAllVax, setShowAllVax] = useState(false);
  const [birthInput, setBirthInput] = useState('');
  const [todayIso] = useState(() => toLocalDateInput(new Date()));

  const sectionTabs = (
    <div className="pill-tabs" role="tablist" aria-label="Health & Keepsakes sections">
      {(
        [
          ['growth', 'Growth'],
          ['checkups', 'Check-ups'],
          ['keepsakes', `Keepsakes${(postbirth.milestones?.length || 0) > 0 ? ` (${postbirth.milestones!.length})` : ''}`]
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={section === id}
          className={`pill-tab ${section === id ? 'active' : ''}`}
          onClick={() => setSection(id)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (section === 'keepsakes') {
    return (
      <div className="stack-lg">
        {sectionTabs}
        <MilestonesCard
          baby={baby}
          milestones={postbirth.milestones || []}
          onAdd={onAddMilestone}
          onDelete={onDeleteMilestone}
          onImport={onImportMilestones}
        />
      </div>
    );
  }

  if (!baby.birthDate) {
    return (
      <div className="stack-lg">
        {sectionTabs}
        <section className="tile tile-sleep stack-sm">
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>Growth &amp; check-ups</div>
          <h2 style={{ fontSize: '1.25rem' }}>When was {baby.name} born?</h2>
          <p style={{ fontSize: 13, opacity: 0.85 }}>
            We use the exact birth date to plot WHO growth percentiles and line up vaccines &amp; well visits.
          </p>
          <div className="row-wrap">
            <input
              className="input tabular"
              type="date"
              aria-label="Birth date"
              max={todayIso}
              value={birthInput}
              onChange={e => setBirthInput(e.target.value)}
              style={{ maxWidth: 200 }}
            />
            <button type="button" className="btn btn-primary" disabled={!birthInput} onClick={() => onSetBirthDate(birthInput)}>
              Save
            </button>
          </div>
        </section>
      </div>
    );
  }

  const growth = sortedGrowth(postbirth.growth);
  const latest = latestWithMetric(postbirth.growth, metric);
  const latestPct = latest ? percentileFor(baby, latest, metric) : null;
  const doses = computeImmunizationStatus(postbirth);
  const dueDoses = doses.filter(d => d.status === 'due');
  const unloggedEarlier = doses.filter(d => d.status === 'overdue');
  const upcomingDoses = doses.filter(d => d.status === 'upcoming').slice(0, 2);
  const visits = computeWellVisits(postbirth);
  const nextVisit = visits.find(v => !v.done && !v.isPast);

  return (
    <div className="stack-lg">
      {sectionTabs}
      {section === 'growth' ? (
      <div className="stack-lg">
        {/* Hero: latest measurement */}
        <section className="tile tile-sleep stack-sm">
          <div className="row-between">
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>
              {METRIC_LABEL[metric]} · WHO 0–24 mo{baby.preemieWeeks ? ' · corrected age' : ''}
            </div>
            <div className="row-wrap" style={{ gap: 6 }}>
              {(['imperial', 'metric'] as UnitSystem[]).map(u => (
                <button
                  key={u}
                  type="button"
                  className="soft-pill"
                  aria-pressed={units === u}
                  style={units === u ? { background: 'var(--sleep)', color: '#fff' } : undefined}
                  onClick={() => onSetUnits(u)}
                >
                  {u === 'imperial' ? 'lb/in' : 'kg/cm'}
                </button>
              ))}
            </div>
          </div>
          {latest ? (
            <>
              <h2 className="tabular" style={{ fontSize: '1.6rem' }}>
                {formatMetric(metric, getMetricValue(latest, metric), units)}
              </h2>
              <p style={{ fontSize: 13, opacity: 0.88 }}>
                {baby.sex ? (
                  <>
                    <strong>{formatPercentile(latestPct)} percentile</strong> on {formatFriendlyDate(latest.date)}. Steady
                    growth along any curve matters more than the exact number.
                  </>
                ) : (
                  <>Measured {formatFriendlyDate(latest.date)}. Pick girl or boy below to see percentiles.</>
                )}
              </p>
            </>
          ) : (
            <p style={{ fontSize: 13.5, opacity: 0.88 }}>
              No {METRIC_LABEL[metric].toLowerCase()} logged yet. Add numbers from your last check-up or home scale.
            </p>
          )}
          <div className="row-wrap">
            <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
              + Add measurement
            </button>
            <button type="button" className="btn" onClick={onOpenReport}>
              Visit report
            </button>
          </div>
        </section>

        {adding && (
          <AddMeasurementForm
            units={units}
            onCancel={() => setAdding(false)}
            onAdd={e => {
              onAddGrowth(e);
              setAdding(false);
            }}
          />
        )}

        {/* Chart */}
        <section className="tile-card card-pad stack-md">
          <div className="row-between">
            <div className="cue-strip" role="tablist" style={{ display: 'flex', gap: 6 }}>
              {(Object.keys(METRIC_LABEL) as GrowthMetric[]).map(m => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={metric === m}
                  className={`cue-pill ${metric === m ? 'active' : ''}`}
                  onClick={() => setMetric(m)}
                >
                  {METRIC_LABEL[m]}
                </button>
              ))}
            </div>
          </div>
          {baby.sex ? (
            <>
              <GrowthChart postbirth={postbirth} metric={metric} units={units} />
              <p className="muted" style={{ fontSize: 12 }}>
                Shaded bands: 3rd–97th and 15th–85th percentiles; dashed line is the median.
              </p>
            </>
          ) : (
            <div className="stack-sm">
              <p className="muted">WHO growth curves differ slightly for girls and boys.</p>
              <div className="row-wrap">
                {(['girl', 'boy'] as BabySex[]).map(s => (
                  <button key={s} type="button" className="btn" onClick={() => onSetSex(s)}>
                    {s === 'girl' ? 'Girl' : 'Boy'}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {growth.length > 0 && (
          <section className="tile-card">
            <div className="card-header">
              <h3 className="card-title">Measurements</h3>
            </div>
            <div className="list-divide">
              {[...growth].reverse().map(e => (
                <div key={e.id} className="list-row">
                  <div>
                    <strong className="tabular">{formatFriendlyDate(e.date)}</strong>
                    <div className="muted tabular" style={{ fontSize: 12.5 }}>
                      {[
                        e.weightKg ? `${formatMetric('weight', e.weightKg, units)} (${formatPercentile(percentileFor(baby, e, 'weight'))})` : null,
                        e.lengthCm ? `${formatMetric('length', e.lengthCm, units)} (${formatPercentile(percentileFor(baby, e, 'length'))})` : null,
                        e.headCm ? `head ${formatMetric('head', e.headCm, units)} (${formatPercentile(percentileFor(baby, e, 'head'))})` : null
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </div>
                  </div>
                  <button type="button" className="btn btn-ghost" onClick={() => onDeleteGrowth(e.id)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
      ) : (
      <div className="stack-lg">
        {/* Next visit & vaccines */}
        <section className="tile tile-diaper stack-sm">
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>Next well visit</div>
          {nextVisit ? (
            <>
              <h2 style={{ fontSize: '1.25rem' }}>
                {nextVisit.visit.label} · {formatFriendlyDate(nextVisit.date)}
              </h2>
              <p style={{ fontSize: 13, opacity: 0.88 }}>{nextVisit.visit.focus}</p>
              <div>
                <button type="button" className="soft-pill" onClick={() => onToggleVisit(nextVisit.visit.id)}>
                  ✓ Mark visit done
                </button>
              </div>
            </>
          ) : (
            <p style={{ fontSize: 13.5 }}>All 0–24 month well visits are checked off. 🎉</p>
          )}
        </section>

        <section className="tile-card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Vaccines</h3>
              <p className="muted">By actual age from birth, even for preemies</p>
            </div>
          </div>
          <div className="list-divide">
            {unloggedEarlier.length > 0 && (
              <div className="card-pad muted" style={{ fontSize: 12.5 }}>
                {unloggedEarlier.length} earlier dose{unloggedEarlier.length === 1 ? '' : 's'} not checked off yet. If they were
                given, mark them in the full schedule below; if not, ask your pediatrician about catch-up timing.
              </div>
            )}
            {dueDoses.length === 0 && (
              <div className="card-pad muted">Nothing due right now. Upcoming doses are listed below.</div>
            )}
            {[...dueDoses, ...upcomingDoses].map(d => (
              <div key={d.dose.id} className="list-row">
                <div>
                  <strong>{doseLabel(d)}</strong>{' '}
                  {d.status === 'due' && <span className="badge badge-warning">Due</span>}
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {d.dose.vaccine} ·{' '}
                    {d.fromDate === d.toDate
                      ? formatFriendlyDate(d.fromDate)
                      : `${formatFriendlyDate(d.fromDate, false)} – ${formatFriendlyDate(d.toDate)}`}
                    {d.dose.note ? ` · ${d.dose.note}` : ''}
                  </div>
                </div>
                {d.status === 'due' && (
                  <button type="button" className="btn btn-ghost" onClick={() => onToggleVaccine(d.dose.id)}>
                    Given
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="card-pad" style={{ paddingTop: 6 }}>
            <button type="button" className="btn-link btn" onClick={() => setShowAllVax(v => !v)}>
              {showAllVax ? 'Hide full schedule' : 'Full 0–24 month schedule'}
            </button>
          </div>
          {showAllVax && (
            <div className="list-divide">
              {doses.map(d => (
                <label key={d.dose.id} className="list-row" style={{ cursor: 'pointer' }}>
                  <div>
                    <strong style={{ opacity: d.status === 'given' ? 0.6 : 1 }}>{doseLabel(d)}</strong>
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      {d.givenOn ? `Given ${formatFriendlyDate(d.givenOn)}` : `Around ${formatFriendlyDate(d.fromDate)}`}
                    </div>
                  </div>
                  <input type="checkbox" checked={d.status === 'given'} onChange={() => onToggleVaccine(d.dose.id)} />
                </label>
              ))}
            </div>
          )}
        </section>

        <section className="tile-card card-pad stack-sm">
          <h3 className="card-title">Sources</h3>
          <div className="muted" style={{ display: 'grid', gap: 5, fontSize: 12.5 }}>
            <div>• WHO Child Growth Standards (2006), 0–24 mo LMS tables via CDC/NCHS</div>
            <div>• AAP Recommended Immunization Schedule &amp; Bright Futures Periodicity Schedule</div>
            <div>• Always follow your pediatrician's plan — brands and catch-up schedules vary.</div>
          </div>
          <div>
            <button type="button" className="btn" onClick={onOpenGuides}>
              Sleep &amp; safety guides →
            </button>
          </div>
        </section>
      </div>
      )}
    </div>
  );
}
