import { useEffect, useState } from 'react';
import { getTrimesterForWeek, getWeekMilestone, TRIMESTER_INFO } from '../data/pregnancyData';
import type { PregnancyState, PregnancySubTab } from '../types';

interface PregnancySideProps {
  parentName: string;
  babyPhoto: string | null;
  pregnancy: PregnancyState;
  subTab: PregnancySubTab;
  selectedTrimester: 1 | 2 | 3;
  onSelectTrimester: (t: 1 | 2 | 3) => void;
  onWeekChange: (week: number) => void;
  onToggleTask: (id: string) => void;
  onToggleBagItem: (id: string) => void;
  onLogKick: () => void;
  onResetKicks: () => void;
  onToggleContraction: () => void;
  onResetContractions: () => void;
  onOpenAddTask: () => void;
  onBabyArrived: () => void;
  onAskAI: (prompt: string) => void;
}

export function PregnancySide({
  parentName,
  babyPhoto,
  pregnancy,
  subTab,
  selectedTrimester,
  onSelectTrimester,
  onWeekChange,
  onToggleTask,
  onToggleBagItem,
  onLogKick,
  onResetKicks,
  onToggleContraction,
  onResetContractions,
  onOpenAddTask,
  onBabyArrived,
  onAskAI
}: PregnancySideProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const needsTick = pregnancy.activeContractionStartMs !== null || pregnancy.kicks.length > 0;

  useEffect(() => {
    if (!needsTick) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [needsTick]);

  const liveSec =
    pregnancy.activeContractionStartMs !== null
      ? Math.max(1, Math.round((nowMs - pregnancy.activeContractionStartMs) / 1000))
      : 0;

  const currentTri = getTrimesterForWeek(pregnancy.currentWeek);
  const currentTriInfo = TRIMESTER_INFO[currentTri];
  const milestone = getWeekMilestone(pregnancy.currentWeek);
  const daysLeft = Math.max(0, (40 - pregnancy.currentWeek) * 7);
  const pct = Math.min(100, Math.round((pregnancy.currentWeek / 40) * 100));

  if (subTab === 'roadmap') {
    const selInfo = TRIMESTER_INFO[selectedTrimester];
    const selTasks = pregnancy.tasks.filter(t => t.trimester === selectedTrimester);

    return (
      <div className="stack-md">
        <section className="card card-pad stack-md">
          <div className="row-between" style={{ alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1, minWidth: 230 }}>
              <img
                src={babyPhoto || `${import.meta.env.BASE_URL}illustrations/pregnancy-bloom.jpg`}
                alt={`${pregnancy.babyNickname} photo`}
                className="nursery-art-lg"
                style={{ borderRadius: babyPhoto ? '50%' : 24 }}
              />
              <div className="stack-sm">
                <div className="row-wrap">
                  <span className="muted" style={{ fontWeight: 600 }}>Hello, {parentName}</span>
                  <span className="badge badge-sleep">
                    {currentTriInfo.title} · {currentTriInfo.weeks}
                  </span>
                  <span className="badge badge-success">Free All 3 Trimesters</span>
                </div>
                <h2 style={{ fontSize: '1.35rem', lineHeight: 1.25 }}>
                  Week {pregnancy.currentWeek} · {pregnancy.babyNickname} is the size of a {milestone.size}
                </h2>
                <p className="muted">{milestone.dev}</p>
              </div>
            </div>
            <button id="baby-arrived-bridge-btn" type="button" className="btn" onClick={onBabyArrived}>
              Baby Arrived →
            </button>
          </div>

          <div className="stack-sm" style={{ paddingTop: 12, borderTop: '1px solid var(--border)' }}>
            <div className="row-between">
              <label htmlFor="gestation-slider" className="muted">
                Peek ahead at any week:{' '}
                <strong className="tabular" style={{ color: 'var(--ink)' }}>
                  Week {pregnancy.currentWeek} of 40
                </strong>
              </label>
              <span className="muted tabular">
                {daysLeft === 0 ? 'Sweet full-term window!' : `${daysLeft} days to go (${pct}%)`}
              </span>
            </div>
            <input
              id="gestation-slider"
              className="range-input"
              type="range"
              min={4}
              max={41}
              value={pregnancy.currentWeek}
              onChange={e => onWeekChange(parseInt(e.target.value, 10))}
            />
            <p className="muted">
              <strong style={{ color: 'var(--ink)' }}>This week's gentle focus:</strong> {milestone.focus}
            </p>
          </div>
        </section>

        <div className="grid-3">
          {([1, 2, 3] as const).map(n => {
            const info = TRIMESTER_INFO[n];
            const list = pregnancy.tasks.filter(t => t.trimester === n);
            const done = list.filter(t => t.done).length;
            const prog = list.length ? Math.round((done / list.length) * 100) : 0;
            return (
              <button
                key={n}
                type="button"
                className={`tri-card ${selectedTrimester === n ? 'active' : ''}`}
                onClick={() => onSelectTrimester(n)}
              >
                <div className="row-between">
                  <strong style={{ fontSize: 13.5 }}>{info.title}</strong>
                  <span className="muted tabular">
                    {done}/{list.length}
                  </span>
                </div>
                <div className="muted" style={{ marginTop: 2 }}>
                  {info.weeks}
                </div>
                <div className="progress-track" style={{ marginTop: 10 }}>
                  <div className="progress-fill" style={{ width: `${prog}%` }} />
                </div>
              </button>
            );
          })}
        </div>

        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">
                {selInfo.title} Checklist ({selInfo.weeks})
              </h3>
              <p className="muted">{selInfo.focusText}</p>
            </div>
            <button type="button" className="btn" onClick={onOpenAddTask}>
              + Custom Task
            </button>
          </div>

          <div className="list-divide">
            {selTasks.map(task => (
              <div key={task.id} className="list-row">
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleTask(task.id)}
                    style={{ marginTop: 3, accentColor: 'var(--primary)' }}
                  />
                  <div className="stack-sm" style={{ gap: 4 }}>
                    <span
                      style={{
                        fontWeight: 500,
                        textDecoration: task.done ? 'line-through' : 'none',
                        color: task.done ? 'var(--ink-muted)' : 'var(--ink)'
                      }}
                    >
                      {task.title}
                    </span>
                    <div className="row-wrap">
                      <span className="badge">{task.timing}</span>
                      <span className="muted">{task.category}</span>
                    </div>
                  </div>
                </label>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onAskAI(`Tell me best practices and timing for: ${task.title}`)}
                >
                  Ask AI
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (subTab === 'prep') {
    const packed = pregnancy.hospitalBag.filter(i => i.done).length;
    return (
      <div className="stack-md">
        <section className="card card-pad stack-md">
          <div>
            <h2 className="card-title">
              {currentTriInfo.title} Nutrition &amp; Hydration (Week {pregnancy.currentWeek})
            </h2>
            <p className="muted">Grounded in ACOG &amp; Institute of Medicine pregnancy guidelines</p>
          </div>
          <div className="grid-3">
            <div className="card card-pad" style={{ background: 'var(--surface-subtle)' }}>
              <div className="muted">Calorie Bump</div>
              <strong style={{ display: 'block', marginTop: 4 }}>{currentTriInfo.extraKcal}</strong>
            </div>
            <div className="card card-pad" style={{ background: 'var(--surface-subtle)' }}>
              <div className="muted">Protein Target</div>
              <strong style={{ display: 'block', marginTop: 4 }}>{currentTriInfo.protein}</strong>
            </div>
            <div className="card card-pad" style={{ background: 'var(--surface-subtle)' }}>
              <div className="muted">Hydration</div>
              <strong style={{ display: 'block', marginTop: 4 }}>{currentTriInfo.water}</strong>
            </div>
          </div>
          <p className="muted">
            <strong style={{ color: 'var(--ink)' }}>Priority micronutrients:</strong> {currentTriInfo.keyNutrients}. Keep
            caffeine ≤200 mg/day and avoid raw fish/meats, high-mercury fish, and unpasteurized dairy.
          </p>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h3 className="card-title">Hospital / Birth Bag Checklist</h3>
              <p className="muted">Aim to pack by Weeks 35–36</p>
            </div>
            <span className="muted tabular">
              {packed}/{pregnancy.hospitalBag.length} packed
            </span>
          </div>
          <div className="list-divide">
            {pregnancy.hospitalBag.map(item => (
              <label key={item.id} className="list-row" style={{ cursor: 'pointer', alignItems: 'center' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    type="checkbox"
                    checked={item.done}
                    onChange={() => onToggleBagItem(item.id)}
                    style={{ accentColor: 'var(--primary)' }}
                  />
                  <span
                    style={{
                      textDecoration: item.done ? 'line-through' : 'none',
                      color: item.done ? 'var(--ink-muted)' : 'var(--ink)'
                    }}
                  >
                    {item.label}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <section className="card card-pad stack-md">
          <div className="row-between">
            <div>
              <h3 className="card-title">Postpartum Weeks 1–6 Overnight Shift Blueprint</h3>
              <p className="muted">Protects a 4–5 hr uninterrupted sleep block per caregiver while meeting 2–3 hr feeds</p>
            </div>
            <button
              type="button"
              className="btn-link"
              onClick={() => onAskAI('How do we customize newborn overnight sleep shifts?')}
            >
              Ask AI to customize
            </button>
          </div>
          <div className="grid-2">
            <div className="card card-pad" style={{ background: 'var(--sleep-soft)', borderColor: 'var(--sleep-border)' }}>
              <strong style={{ color: 'var(--sleep)' }}>Shift 1 · 8:00 PM – 2:00 AM</strong>
              <p className="muted" style={{ marginTop: 6 }}>
                Caregiver A gets uninterrupted rest in a quiet room. Caregiver B handles feeds (expressed milk/formula or
                brings baby for nursing + manages burping, diaper, and resettling).
              </p>
            </div>
            <div className="card card-pad" style={{ background: 'var(--feed-soft)', borderColor: 'var(--feed-border)' }}>
              <strong style={{ color: 'var(--feed)' }}>Shift 2 · 2:00 AM – 8:00 AM</strong>
              <p className="muted" style={{ marginTop: 6 }}>
                Caregiver B rests uninterrupted. Caregiver A takes all feeds, diaper changes, and morning daylight reset.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Kick Counter & Contraction Timer
  const kickCount = pregnancy.kicks.length;
  const elapsedKickMins = kickCount > 0 ? Math.max(1, Math.round((nowMs - pregnancy.kicks[0]) / 60000)) : 0;
  const activeC = pregnancy.activeContractionStartMs !== null;
  let avgIntervalMins: number | null = null;
  if (pregnancy.contractions.length >= 2) {
    let sum = 0;
    for (let i = 1; i < pregnancy.contractions.length; i++) {
      sum += pregnancy.contractions[i].startMs - pregnancy.contractions[i - 1].startMs;
    }
    avgIntervalMins = Math.round(sum / (pregnancy.contractions.length - 1) / 60000);
  }

  return (
    <div className="grid-2">
      <section className="card card-pad stack-md" style={{ justifyContent: 'space-between' }}>
        <div className="stack-sm">
          <div className="row-between">
            <h2 className="card-title">Fetal Kick Counter (28w+)</h2>
            <span className={`badge tabular ${kickCount >= 10 ? 'badge-success' : 'badge-sleep'}`}>
              {kickCount} / 10 kicks
            </span>
          </div>
          <p className="muted">
            ACOG guideline: Count <strong>10 distinct movements</strong> (kicks, rolls, flutters) within 2 hours once
            daily starting at 28 weeks.
          </p>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${Math.min(100, kickCount * 10)}%` }} />
          </div>
          <div className="muted tabular">
            {kickCount === 0
              ? 'Tap below at the first movement.'
              : kickCount >= 10
                ? `Reached 10 movements in ~${elapsedKickMins} min — reassuring!`
                : `Session active (${elapsedKickMins}m elapsed).`}
          </div>
        </div>
        <div className="row-wrap">
          <button id="kick-log-btn" type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onLogKick}>
            + Log Movement
          </button>
          <button type="button" className="btn" onClick={onResetKicks}>
            Reset
          </button>
        </div>
      </section>

      <section className="card card-pad stack-md" style={{ justifyContent: 'space-between' }}>
        <div className="stack-sm">
          <div className="row-between">
            <h2 className="card-title">Contraction Timer (5-1-1)</h2>
            <span className="muted tabular">
              {avgIntervalMins !== null ? `Avg every ~${avgIntervalMins}m` : `${pregnancy.contractions.length} logged`}
            </span>
          </div>
          <p className="muted">
            Track duration &amp; spacing. Call your provider for <strong>5 min apart, 1 min long, for 1 hr</strong> (or
            sooner per OB instructions).
          </p>
          {activeC && (
            <div className="badge badge-warning tabular" style={{ padding: '8px 12px' }}>
              Contraction active: {liveSec}s — tap Stop when it eases
            </div>
          )}
          {pregnancy.contractions.length > 0 && (
            <div className="card list-divide" style={{ boxShadow: 'none' }}>
              {pregnancy.contractions
                .slice(-5)
                .reverse()
                .map((c, idx) => (
                  <div
                    key={c.startMs}
                    className="row-between tabular"
                    style={{ padding: '7px 12px', fontSize: 12.5 }}
                  >
                    <span className="muted">#{pregnancy.contractions.length - idx}</span>
                    <strong>{c.durationSec}s</strong>
                    <span className="muted">
                      {new Date(c.startMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
                    </span>
                  </div>
                ))}
            </div>
          )}
        </div>
        <div className="row-wrap">
          <button
            id="contraction-toggle-btn"
            type="button"
            className={`btn ${activeC ? 'btn-danger' : 'btn-primary'}`}
            style={{ flex: 1 }}
            onClick={onToggleContraction}
          >
            {activeC ? 'Stop Contraction' : 'Start Contraction'}
          </button>
          <button type="button" className="btn" onClick={onResetContractions}>
            Clear
          </button>
        </div>
      </section>
    </div>
  );
}
