import { useEffect, useState } from 'react';
import { getTrimesterForWeek, getWeekMilestone, TRIMESTER_INFO } from '../data/pregnancyData';
import type { PregnancyState, PregnancySubTab } from '../types';
import { computeLiveGestation } from '../utils/gestationCalendar';

interface PregnancySideProps {
  babyPhoto: string | null;
  pregnancy: PregnancyState;
  subTab: PregnancySubTab;
  selectedTrimester: 1 | 2 | 3;
  onSelectTrimester: (t: 1 | 2 | 3) => void;
  onSelectSubTab: (tab: PregnancySubTab) => void;
  onWeekChange: (week: number) => void;
  onDueDateChange: (dueDate: string | null) => void;
  onToggleTask: (id: string) => void;
  onToggleBagItem: (id: string) => void;
  onLogKick: () => void;
  onResetKicks: () => void;
  onToggleContraction: () => void;
  onResetContractions: () => void;
  onOpenAddTask: () => void;
  onBabyArrived: () => void;
}

export function PregnancySide({
  babyPhoto,
  pregnancy,
  subTab,
  selectedTrimester,
  onSelectTrimester,
  onSelectSubTab,
  onWeekChange,
  onDueDateChange,
  onToggleTask,
  onToggleBagItem,
  onLogKick,
  onResetKicks,
  onToggleContraction,
  onResetContractions,
  onOpenAddTask,
  onBabyArrived
}: PregnancySideProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [peekWeek, setPeekWeek] = useState<number | null>(null);
  const isTimingContraction = pregnancy.activeContractionStartMs !== null;

  useEffect(() => {
    if (!isTimingContraction) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isTimingContraction]);

  const liveSec =
    pregnancy.activeContractionStartMs !== null
      ? Math.max(1, Math.round((nowMs - pregnancy.activeContractionStartMs) / 1000))
      : 0;

  const liveGest = computeLiveGestation(pregnancy.dueDate, pregnancy.currentWeek);
  const activeWeek = pregnancy.dueDate && peekWeek !== null ? peekWeek : liveGest.week;
  const isPeeking = Boolean(pregnancy.dueDate && peekWeek !== null && peekWeek !== liveGest.week);
  const currentTri = getTrimesterForWeek(activeWeek);
  const currentTriInfo = TRIMESTER_INFO[currentTri];
  const milestone = getWeekMilestone(activeWeek);

  if (subTab === 'roadmap') {
    const selInfo = TRIMESTER_INFO[selectedTrimester];
    const selTasks = pregnancy.tasks.filter(t => t.trimester === selectedTrimester);

    return (
      <div className="ipad-split">
        <div className="stack-lg">
        {/* 1. AIRY BORDERLESS PREGNANCY HERO WITH LIVE DUE DATE */}
        <section className="tile tile-preg stack-md">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <img
              src={babyPhoto || `${import.meta.env.BASE_URL}illustrations/pregnancy-bloom.jpg`}
              alt={pregnancy.babyNickname}
              className="nursery-art-lg"
              style={{ borderRadius: babyPhoto ? '50%' : 22 }}
            />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className="tabular" style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.82 }}>
                {currentTriInfo.title} · {liveGest.countdownLabel}
              </div>
              <h2 className="tabular" style={{ fontSize: '1.35rem', lineHeight: 1.2, marginTop: 2 }}>
                {isPeeking ? `Peeking · Week ${activeWeek}` : liveGest.exactLabel} · {milestone.size}
              </h2>
              <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 4 }}>{milestone.focus}</div>
            </div>
          </div>

          {/* Inline Live Due Date Bar */}
          <div
            className="row-between"
            style={{
              padding: '8px 12px',
              borderRadius: 14,
              background: 'var(--tile-icon-bg)',
              gap: 10
            }}
          >
            <label
              htmlFor="hero-due-date"
              style={{ fontSize: 12, fontWeight: 800, whiteSpace: 'nowrap' }}
            >
              {pregnancy.dueDate ? '● Live Due Date' : 'Set Due Date'}
            </label>
            <div className="row-wrap" style={{ flex: 1, justifyContent: 'flex-end', minWidth: 0 }}>
              <input
                id="hero-due-date"
                type="date"
                className="tabular"
                value={pregnancy.dueDate || ''}
                onChange={e => {
                  const val = e.target.value || null;
                  setPeekWeek(null);
                  onDueDateChange(val);
                }}
                style={{
                  border: 0,
                  background: 'transparent',
                  fontWeight: 700,
                  fontSize: 13,
                  padding: '2px 4px',
                  minWidth: 0,
                  outline: 'none'
                }}
              />
              {isPeeking && (
                <button
                  type="button"
                  className="soft-pill"
                  style={{ padding: '4px 10px', fontSize: 11.5 }}
                  onClick={() => {
                    setPeekWeek(null);
                    onSelectTrimester(liveGest.trimester);
                  }}
                >
                  ↺ {liveGest.shortLabel}
                </button>
              )}
            </div>
          </div>

          <input
            id="gestation-slider"
            className="range-input"
            type="range"
            min={4}
            max={41}
            value={activeWeek}
            aria-label="Browse pregnancy weeks"
            onChange={e => {
              const w = parseInt(e.target.value, 10);
              if (pregnancy.dueDate) {
                setPeekWeek(w);
                onSelectTrimester(getTrimesterForWeek(w));
              } else {
                onWeekChange(w);
              }
            }}
          />
        </section>

        {/* 2. CLEAN 2x2 PASTEL PREGNANCY QUICK TOOLS */}
        <section className="tile-grid-2">
          {/* Kick Count */}
          <div className="tile tile-sleep stack-md" style={{ justifyContent: 'space-between' }}>
            <div className="row-between">
              <div className="icon-bubble" aria-hidden="true">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 20.5s-7-4.5-9-8.8C1.6 8.6 3.5 5 7 5c2 0 3.6 1.1 5 2.7C13.4 6.1 15 5 17 5c3.5 0 5.4 3.6 4 6.7-2 4.3-9 8.8-9 8.8Z" />
                </svg>
              </div>
              <button type="button" className="soft-pill" onClick={onLogKick}>
                + Kick
              </button>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Kick Count</div>
              <div className="tabular" style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>
                {pregnancy.kicks.length} / 10 in 2 hrs
              </div>
            </div>
          </div>

          {/* 5-1-1 Timer */}
          <div className="tile tile-feed stack-md" style={{ justifyContent: 'space-between' }}>
            <div className="row-between">
              <div className="icon-bubble" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                  <circle cx="12" cy="13" r="8" fill="currentColor" fillOpacity="0.15" />
                  <path d="M12 9v4l2.5 1.5M9 2h6" />
                </svg>
              </div>
              <button type="button" className="soft-pill" onClick={onToggleContraction}>
                {isTimingContraction ? 'Stop' : 'Start'}
              </button>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>5-1-1 Timer</div>
              <div className="tabular" style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>
                {isTimingContraction ? `Active · ${liveSec}s` : `${pregnancy.contractions.length} timed`}
              </div>
            </div>
          </div>

          {/* Nourishment */}
          <button
            type="button"
            className="tile tile-diaper tile-tap stack-md"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onSelectSubTab('prep')}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <div className="icon-bubble" aria-hidden="true">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                  <path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14Z" fill="currentColor" fillOpacity="0.2" />
                  <path d="M5 19 14 10" />
                </svg>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.75 }}>Open →</span>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Nourishment</div>
              <div style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>{currentTriInfo.water}</div>
            </div>
          </button>

          {/* Baby Arrived */}
          <button
            id="baby-arrived-bridge-btn"
            type="button"
            className="tile tile-solids tile-tap stack-md"
            style={{ justifyContent: 'space-between' }}
            onClick={onBabyArrived}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <div className="icon-bubble" aria-hidden="true">
                <svg width="21" height="21" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.354 15.354A9 9 0 0 1 8.646 3.646 9.003 9.003 0 0 0 12 21a9.003 9.003 0 0 0 8.354-5.646Z" />
                </svg>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.75 }}>Switch →</span>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Baby Arrived</div>
              <div style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>Open nap tracker</div>
            </div>
          </button>
        </section>

        </div>

        {/* 3. CLEAN TRIMESTER CHECKLIST */}
        <section className="tile-card">
          <div className="card-header">
            <div className="mode-switch" role="tablist" aria-label="Select trimester">
              {([1, 2, 3] as const).map(n => (
                <button
                  key={n}
                  type="button"
                  className={`mode-btn ${selectedTrimester === n ? 'active' : ''}`}
                  onClick={() => onSelectTrimester(n)}
                >
                  Trimester {n}
                </button>
              ))}
            </div>
            <button type="button" className="btn" onClick={onOpenAddTask}>
              + Add
            </button>
          </div>

          <div style={{ padding: '0 20px 8px' }}>
            <p className="muted" style={{ fontSize: 12.5 }}>{selInfo.focusText}</p>
          </div>

          <div className="list-divide">
            {selTasks.map(task => (
              <div key={task.id} className="list-row">
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 12, cursor: 'pointer', flex: 1 }}>
                  <input
                    type="checkbox"
                    checked={task.done}
                    onChange={() => onToggleTask(task.id)}
                    style={{ width: 18, height: 18, marginTop: 2, accentColor: 'var(--primary)', flexShrink: 0 }}
                  />
                  <div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        textDecoration: task.done ? 'line-through' : 'none',
                        opacity: task.done ? 0.55 : 1
                      }}
                    >
                      {task.title}
                    </div>
                    <div className="muted" style={{ fontSize: 11.5, marginTop: 2 }}>
                      {task.timing} · {task.category}
                    </div>
                  </div>
                </label>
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
        <section className="tile tile-diaper stack-sm">
          <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.78 }}>{currentTriInfo.title} · ACOG / IOM</div>
          <h2 style={{ fontSize: '1.25rem' }}>
            {currentTriInfo.extraKcal} · {currentTriInfo.water}
          </h2>
          <p style={{ fontSize: 13, opacity: 0.88 }}>
            Protein {currentTriInfo.protein}. Key nutrients: {currentTriInfo.keyNutrients}. Keep caffeine ≤200 mg/day.
          </p>
        </section>

        <section className="tile-card card-pad stack-sm">
          <h3 className="card-title">Postpartum Overnight Shift Plan</h3>
          <div className="tile tile-sleep" style={{ padding: '14px 16px' }}>
            <strong style={{ fontSize: 13.5 }}>Shift 1 · 8:00 PM – 2:00 AM</strong>
            <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
              Parent A gets a protected 5-hour core sleep block while Parent B handles feeds &amp; diapers.
            </div>
          </div>
          <div className="tile tile-feed" style={{ padding: '14px 16px' }}>
            <strong style={{ fontSize: 13.5 }}>Shift 2 · 2:00 AM – 8:00 AM</strong>
            <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
              Parent B sleeps deeply while Parent A takes early-morning newborn care.
            </div>
          </div>
        </section>

        <section className="tile-card">
          <div className="card-header">
            <h3 className="card-title">Hospital / Birth Bag</h3>
            <span className="muted tabular">
              {packed}/{pregnancy.hospitalBag.length} packed
            </span>
          </div>
          <div className="list-divide">
            {pregnancy.hospitalBag.map(item => (
              <label key={item.id} className="list-row" style={{ cursor: 'pointer', justifyContent: 'flex-start', gap: 12 }}>
                <input
                  type="checkbox"
                  checked={item.done}
                  onChange={() => onToggleBagItem(item.id)}
                  style={{ width: 18, height: 18, accentColor: 'var(--primary)', flexShrink: 0 }}
                />
                <span style={{ fontWeight: 600, textDecoration: item.done ? 'line-through' : 'none', opacity: item.done ? 0.55 : 1 }}>
                  {item.label}
                </span>
              </label>
            ))}
          </div>
        </section>
      </div>
    );
  }

  // Kicks & 5-1-1 Contractions Tab
  return (
    <div className="stack-md">
      <section className="tile tile-sleep stack-md">
        <div className="row-between">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.78 }}>ACOG Daily Check (28w+)</div>
            <h2 style={{ fontSize: '1.3rem' }}>Fetal Kick Counter</h2>
          </div>
          <span className="soft-pill tabular">{pregnancy.kicks.length} / 10</span>
        </div>
        <p style={{ fontSize: 13, opacity: 0.85 }}>
          Count 10 distinct movements within 2 hours daily. Call your OB/midwife promptly if movements decrease.
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onLogKick}>
            + Log Movement
          </button>
          <button type="button" className="soft-pill" onClick={onResetKicks}>
            Reset
          </button>
        </div>
      </section>

      <section className="tile tile-feed stack-md">
        <div className="row-between">
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.78 }}>5-1-1 Labor Rule</div>
            <h2 style={{ fontSize: '1.3rem' }}>Contraction Timer</h2>
          </div>
          <span className="soft-pill tabular">{pregnancy.contractions.length} timed</span>
        </div>
        <p style={{ fontSize: 13, opacity: 0.85 }}>
          {isTimingContraction
            ? `Timing active contraction: ${liveSec}s — tap Stop when it eases.`
            : 'Call your provider when contractions are 5 min apart, lasting 1 min, for 1 hour.'}
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={onToggleContraction}>
            {isTimingContraction ? 'Stop Contraction' : 'Start Contraction'}
          </button>
          <button type="button" className="soft-pill" onClick={onResetContractions}>
            Clear
          </button>
        </div>
      </section>
    </div>
  );
}
