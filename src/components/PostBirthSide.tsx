import { useEffect, useState } from 'react';
import { FIRST_FOODS } from '../data/firstFoodsData';
import { AGE_BRACKETS, CUE_MODES } from '../data/pediatricData';
import { scheduleNapReminder, triggerHaptic } from '../engine/nativeBridge';
import {
  computePostBirthPlan,
  formatAgeText,
  formatClock,
  formatDuration,
  pad2
} from '../engine/scheduleEngine';
import { soundscapeEngine, type SoundscapeId } from '../engine/soundscapeEngine';
import type { CueModeId, LogEventType, PostBirthState, PostBirthSubTab, ScheduleItem } from '../types';
import { FirstFoodsPanel } from './FirstFoodsPanel';

interface PostBirthSideProps {
  postbirth: PostBirthState;
  subTab: PostBirthSubTab;
  onSelectTab: (tab: PostBirthSubTab) => void;
  onChangeCue: (cue: CueModeId) => void;
  onIncDiaper: (kind: 'wet' | 'dirty') => void;
  onOpenLog: (defaultType: LogEventType) => void;
  onAcceptPrediction: (item: ScheduleItem) => void;
  onDeleteLog: (id: string) => void;
  onResetSample: () => void;
  onStartFreshDay: () => void;
  onStartNapTimer: () => void;
  onTogglePauseNapTimer: () => void;
  onStopAndSaveNapTimer: () => void;
  onDiscardNapTimer: () => void;
  onToggleFood: (foodId: string) => void;
  onToggleFoodReaction: (foodId: string) => void;
  onAskAI: (prompt: string) => void;
}

function formatTimerHMS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(rem)}` : `${pad2(m)}:${pad2(rem)}`;
}

function getSleepCyclePhase(elapsedMins: number): string {
  if (elapsedMins < 15) return 'Settling · light sleep';
  if (elapsedMins < 35) return 'Deep restorative sleep';
  if (elapsedMins < 50) return '40m sleep wave — pause briefly if stirring';
  if (elapsedMins < 120) return 'Cycle 2 sweet spot';
  return '2h+ · gentle wake soon for bedtime';
}

function CalmRing({ progress, top, sub }: { progress: number; top: string; sub: string }) {
  const size = 82;
  const stroke = 6.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0.06, Math.min(1, progress));
  const dashOffset = circ * (1 - clamped);

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.14}
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1.15
        }}
      >
        <strong className="tabular" style={{ fontSize: 14 }}>
          {top}
        </strong>
        <span style={{ fontSize: 11, opacity: 0.75 }}>{sub}</span>
      </div>
    </div>
  );
}

const SOUND_CYCLE: { id: SoundscapeId; label: string }[] = [
  { id: 'pink', label: 'Pink noise' },
  { id: 'rain', label: 'Soft rain' },
  { id: 'womb', label: 'Womb shush' }
];

export function PostBirthSide({
  postbirth,
  subTab,
  onSelectTab,
  onChangeCue,
  onIncDiaper,
  onOpenLog,
  onAcceptPrediction,
  onDeleteLog,
  onResetSample,
  onStartFreshDay,
  onStartNapTimer,
  onTogglePauseNapTimer,
  onStopAndSaveNapTimer,
  onDiscardNapTimer,
  onToggleFood,
  onToggleFoodReaction,
  onAskAI
}: PostBirthSideProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [activeSound, setActiveSound] = useState<SoundscapeId | null>(() => soundscapeEngine.getActive());
  const [showUpcoming, setShowUpcoming] = useState(false);
  const [showCues, setShowCues] = useState(false);
  const [reminderStatus, setReminderStatus] = useState('');

  const isTimerRunning = postbirth.activeNapStartMs !== null && !postbirth.activeNapPaused;
  const isTimerActive = postbirth.activeNapStartMs !== null || postbirth.activeNapAccumulatedSec > 0;

  useEffect(() => {
    if (!isTimerRunning) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isTimerRunning]);

  useEffect(() => {
    return () => {
      soundscapeEngine.stop();
    };
  }, []);

  const handleCycleSound = () => {
    void triggerHaptic('light');
    if (!activeSound) {
      soundscapeEngine.start('pink', 0.42);
      setActiveSound('pink');
      return;
    }
    const idx = SOUND_CYCLE.findIndex(s => s.id === activeSound);
    if (idx === SOUND_CYCLE.length - 1) {
      soundscapeEngine.stop();
      setActiveSound(null);
    } else {
      const next = SOUND_CYCLE[idx + 1].id;
      soundscapeEngine.start(next, 0.42);
      setActiveSound(next);
    }
  };

  const elapsedNapSec =
    (postbirth.activeNapAccumulatedSec || 0) +
    (isTimerRunning && postbirth.activeNapStartMs !== null
      ? Math.max(0, Math.floor((nowMs - postbirth.activeNapStartMs) / 1000))
      : 0);
  const elapsedNapMins = Math.floor(elapsedNapSec / 60);

  const plan = computePostBirthPlan(postbirth);
  const { bracket, nextSleep, nextFeed } = plan;

  if (subTab === 'solids') {
    return (
      <FirstFoodsPanel
        baby={postbirth.baby}
        triedFoods={postbirth.triedFoods || {}}
        onToggleFood={onToggleFood}
        onToggleReaction={onToggleFoodReaction}
        onAskAI={onAskAI}
      />
    );
  }

  if (subTab === 'plan') {
    const wwTarget = Math.max(30, nextSleep.wakeWindowMins || 120);
    const minsToNap = Math.round(nextSleep.startMins - postbirth.nowMins);
    const triedCount = FIRST_FOODS.filter(f => postbirth.triedFoods?.[f.id]?.tried).length;
    const activeSoundLabel = SOUND_CYCLE.find(s => s.id === activeSound)?.label;
    const recentLogs = [...postbirth.logs].reverse().slice(0, 3);
    const currentCueLabel = CUE_MODES.find(c => c.id === postbirth.cueMode)?.label || 'Typical day';

    return (
      <div className="ipad-split">
        <div className="stack-lg">
        {/* 1. SINGLE CALM HERO TILE: Next Nap or Live Nap Timer */}
        <section className="tile tile-sleep stack-md">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {isTimerActive ? (
              <CalmRing progress={elapsedNapSec / 5400} top={`${elapsedNapMins}m`} sub="asleep" />
            ) : (
              <CalmRing
                progress={plan.awakeSoFarMins / wwTarget}
                top={formatDuration(plan.awakeSoFarMins)}
                sub="awake"
              />
            )}

            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.78 }}>
                {isTimerActive
                  ? postbirth.activeNapPaused
                    ? 'Nap paused'
                    : `Sleeping peacefully · ${postbirth.baby.name}`
                  : nextSleep.type === 'bedtime'
                    ? 'Cozy bedtime'
                    : `Next cozy nap · ${nextSleep.label}`}
              </div>

              <div className="tabular" style={{ fontSize: '1.75rem', fontWeight: 800, lineHeight: 1.15, marginTop: 2 }}>
                {isTimerActive ? formatTimerHMS(elapsedNapSec) : formatClock(nextSleep.startMins)}
              </div>

              <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 3 }}>
                {isTimerActive
                  ? getSleepCyclePhase(elapsedNapMins)
                  : minsToNap <= -10
                    ? `Window open · watch sleepy cues`
                    : minsToNap <= 10
                      ? 'Cozy nap window open now'
                      : `In about ${formatDuration(minsToNap)} · watch sleepy cues`}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {isTimerActive ? (
              <>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    void triggerHaptic('medium');
                    onStopAndSaveNapTimer();
                  }}
                >
                  Woke Up &amp; Save
                </button>
                <button type="button" className="soft-pill" onClick={onTogglePauseNapTimer}>
                  {postbirth.activeNapPaused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" className="soft-pill" onClick={onDiscardNapTimer}>
                  Discard
                </button>
              </>
            ) : (
              <>
                <button
                  id="start-nap-timer-btn"
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => {
                    void triggerHaptic('medium');
                    onStartNapTimer();
                  }}
                >
                  Start Nap
                </button>
                <button type="button" className="soft-pill" onClick={() => onOpenLog('nap')}>
                  Add Past
                </button>
                <button
                  type="button"
                  className="soft-pill"
                  onClick={async () => {
                    void triggerHaptic('light');
                    const res = await scheduleNapReminder(
                      postbirth.baby.name,
                      nextSleep.label,
                      Math.max(10, nextSleep.startMins - postbirth.nowMins)
                    );
                    setReminderStatus(res.message);
                  }}
                >
                  Remind
                </button>
              </>
            )}
          </div>
          {reminderStatus && <div style={{ fontSize: 11.5, opacity: 0.8 }}>{reminderStatus}</div>}
        </section>

        {/* 2. AIRY 2x2 TACTILE PASTEL QUICK-ACTION TILES */}
        <section className="tile-grid-2">
          {/* Feed Tile */}
          <button
            type="button"
            className="tile tile-feed tile-tap stack-md"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onOpenLog('feed')}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <div className="icon-bubble" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 2h4v3l2 2v12a3 3 0 0 1-3 3h-2a3 3 0 0 1-3-3V7l2-2V2Z" fill="currentColor" fillOpacity="0.18" />
                  <path d="M9 12h4M9 16h3" />
                </svg>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.75 }}>+ Log</span>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Feed</div>
              <div className="tabular" style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>
                {nextFeed ? `Next ~${formatClock(nextFeed.startMins)}` : bracket.bottleOz}
              </div>
            </div>
          </button>

          {/* Diaper Tile */}
          <div className="tile tile-diaper stack-md" style={{ justifyContent: 'space-between' }}>
            <div className="row-between">
              <div className="icon-bubble" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 7h16v3a8 8 0 0 1-8 8 8 8 0 0 1-8-8V7Z" fill="currentColor" fillOpacity="0.18" />
                  <path d="M4 10c3 0 5 2 5 6M20 10c-3 0-5 2-5 6" />
                </svg>
              </div>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  type="button"
                  className="soft-pill"
                  style={{ padding: '5px 9px', fontSize: 11.5 }}
                  onClick={() => {
                    void triggerHaptic('light');
                    onIncDiaper('wet');
                  }}
                >
                  +Wet
                </button>
                <button
                  type="button"
                  className="soft-pill"
                  style={{ padding: '5px 9px', fontSize: 11.5 }}
                  onClick={() => {
                    void triggerHaptic('light');
                    onIncDiaper('dirty');
                  }}
                >
                  +Dirty
                </button>
              </div>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Diapers</div>
              <div className="tabular" style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>
                {postbirth.wetDiapers} wet · {postbirth.dirtyDiapers} dirty
              </div>
            </div>
          </div>

          {/* First Tastes Tile */}
          <button
            type="button"
            className="tile tile-solids tile-tap stack-md"
            style={{ justifyContent: 'space-between' }}
            onClick={() => onSelectTab('solids')}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <div className="icon-bubble" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                  <path d="M12 3a4.5 4.5 0 0 0-4.5 4.5c0 2.5 2 4.5 4.5 4.5s4.5-2 4.5-4.5A4.5 4.5 0 0 0 12 3Z" fill="currentColor" fillOpacity="0.22" />
                  <path d="M12 12v9" />
                </svg>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.75 }}>Open →</span>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>First Tastes</div>
              <div className="tabular" style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>
                {triedCount} of {FIRST_FOODS.length} tried
              </div>
            </div>
          </button>

          {/* Sleep Sound Tile */}
          <button
            type="button"
            className="tile tile-sound tile-tap stack-md"
            style={{ justifyContent: 'space-between' }}
            onClick={handleCycleSound}
          >
            <div className="row-between" style={{ width: '100%' }}>
              <div className="icon-bubble" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M4 12v0M8 8v8M12 5v14M16 8v8M20 12v0" />
                </svg>
              </div>
              <span style={{ fontSize: 12, fontWeight: 800, opacity: 0.78 }}>
                {activeSound ? 'Tap next' : '▶ Play'}
              </span>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>Sleep Sound</div>
              <div style={{ fontSize: 12.5, opacity: 0.82, marginTop: 2 }}>
                {activeSoundLabel ? `Playing · ${activeSoundLabel}` : 'Pink noise · ≤50 dBA'}
              </div>
            </div>
          </button>
        </section>

        {/* 3. QUIET EXPANDABLE MOOD CUES */}
        <div className="stack-sm">
          <div className="row-between" style={{ padding: '0 4px' }}>
            <span className="muted" style={{ fontSize: 12.5 }}>
              Mood · <strong style={{ color: 'var(--ink)' }}>{currentCueLabel}</strong>
            </span>
            <button
              type="button"
              className="btn-link"
              style={{ fontSize: 12.5 }}
              onClick={() => setShowCues(v => !v)}
            >
              {showCues ? 'Hide cues' : 'Adjust ▾'}
            </button>
          </div>
          {showCues && (
            <div className="cue-strip" aria-label="Baby mood cues">
              {CUE_MODES.map(c => (
                <button
                  key={c.id}
                  type="button"
                  className={`cue-pill ${postbirth.cueMode === c.id ? 'active' : ''}`}
                  onClick={() => {
                    onChangeCue(c.id);
                    setShowCues(false);
                  }}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
        </div>

        </div>

        {/* 4. QUIET "TODAY SO FAR" CARD + PROGRESSIVE DISCLOSURE */}
        <section className="tile-card card-pad stack-md">
          <div className="row-between">
            <h2 className="card-title">Today So Far</h2>
            <span className="muted tabular">
              {formatDuration(plan.totalLoggedNapMins)} sleep · {plan.completedFeeds.length} feeds
            </span>
          </div>

          {postbirth.isSampleData && (
            <div
              className="row-between"
              style={{
                padding: '10px 14px',
                borderRadius: 14,
                background: 'var(--surface-subtle)',
                fontSize: 12.5
              }}
            >
              <span className="muted">Previewing sample logs — ready to track for real?</span>
              <button type="button" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={onStartFreshDay}>
                Start Fresh Today
              </button>
            </div>
          )}

          <div className="stack-sm" style={{ gap: 10 }}>
            {recentLogs.length === 0 ? (
              <div className="muted" style={{ padding: '6px 0' }}>
                Fresh day ready — tap <strong>Start Nap</strong> or <strong>Feed</strong> when {postbirth.baby.name} sleeps or eats.
              </div>
            ) : (
              recentLogs.map(l => {
                const toneCls =
                  l.type === 'nap'
                    ? 'tile-sleep'
                    : l.type === 'feed'
                      ? 'tile-feed'
                      : l.type === 'solids'
                        ? 'tile-solids'
                        : 'tile-sound';
                return (
                  <div key={l.id} className="row-between" style={{ flexWrap: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      <div className={`icon-bubble-sm ${toneCls}`}>
                        <span style={{ fontSize: 13, fontWeight: 800 }}>
                          {l.type === 'nap' ? '☾' : l.type === 'feed' ? '🍼' : l.type === 'solids' ? '🥄' : '☀'}
                        </span>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 13.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {l.detail}
                        </div>
                        <div className="muted tabular" style={{ fontSize: 11.5 }}>
                          {l.type === 'nap' && l.endMins > l.startMins
                            ? `${formatClock(l.startMins)} – ${formatClock(l.endMins)}`
                            : formatClock(l.startMins)}
                        </div>
                      </div>
                    </div>
                    <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={() => onDeleteLog(l.id)}>
                      Remove
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Progressive Disclosure for Full Adaptive Predictions */}
          <div style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              className="btn-link"
              onClick={() => setShowUpcoming(s => !s)}
            >
              {showUpcoming
                ? 'Hide upcoming suggestions ↑'
                : `See upcoming rhythm · Bedtime ~${formatClock(plan.bedtimePrediction.startMins)} ↓`}
            </button>

            {showUpcoming && (
              <div className="stack-sm" style={{ marginTop: 12 }}>
                {plan.predictions.map(item => (
                  <div key={item.id} className="row-between" style={{ padding: '8px 0' }}>
                    <div>
                      <strong className="tabular" style={{ fontSize: 13 }}>
                        {formatClock(item.startMins)} · {item.label}
                      </strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {item.detail}
                      </div>
                    </div>
                    {item.type !== 'bedtime' && (
                      <button type="button" className="btn" style={{ padding: '5px 12px', fontSize: 12 }} onClick={() => onAcceptPrediction(item)}>
                        Done
                      </button>
                    )}
                  </div>
                ))}
                <div className="row-wrap">
                  <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={onStartFreshDay}>
                    Start fresh day
                  </button>
                  <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={onResetSample}>
                    Load sample day
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (subTab === 'logs') {
    return (
      <div className="stack-md">
        <div className="tile-grid-2">
          <div className="tile tile-sleep">
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.78 }}>Day Sleep</div>
            <div className="tabular" style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: 4 }}>
              {formatDuration(plan.totalLoggedNapMins)}
            </div>
          </div>
          <div className="tile tile-feed">
            <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.78 }}>Milk Feeds</div>
            <div className="tabular" style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: 4 }}>
              {plan.completedFeeds.length} logged
            </div>
          </div>
        </div>

        <section className="tile-card">
          <div className="card-header">
            <h2 className="card-title">{postbirth.baby.name}'s Daily Diary</h2>
            <div className="row-wrap">
              <button type="button" className="btn" onClick={onStartFreshDay}>
                New Day Reset
              </button>
              <button type="button" className="btn btn-primary" onClick={() => onOpenLog('feed')}>
                + Add Entry
              </button>
            </div>
          </div>
          <div className="list-divide">
            {postbirth.logs.length === 0 ? (
              <div className="card-pad muted">
                No entries logged yet today. Tap <strong>+ Add Entry</strong> or use the quick tiles on Today.
              </div>
            ) : (
              postbirth.logs.map(l => (
                <div key={l.id} className="list-row">
                  <div>
                    <strong className="tabular" style={{ marginRight: 8 }}>
                      {l.type === 'nap' && l.endMins > l.startMins
                        ? `${formatClock(l.startMins)} – ${formatClock(l.endMins)}`
                        : formatClock(l.startMins)}
                    </strong>
                    <span style={{ textTransform: 'capitalize', fontWeight: 700 }}>{l.type}</span>
                    <div className="muted">{l.detail}</div>
                  </div>
                  <button type="button" className="btn btn-ghost" onClick={() => onDeleteLog(l.id)}>
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    );
  }

  // Guides Tab (Scientifically Grounded)
  return (
    <div className="stack-md">
      <section className="tile tile-sleep stack-sm">
        <div style={{ fontSize: 12, fontWeight: 700, opacity: 0.8 }}>
          {bracket.label} ({formatAgeText(postbirth.baby)}) · {bracket.sleepSource}
        </div>
        <h2 style={{ fontSize: '1.3rem' }}>{bracket.totalSleep24h} total sleep in 24h</h2>
        <p style={{ fontSize: 13, opacity: 0.88 }}>{bracket.keyInsight}</p>
      </section>

      <section className="tile-card card-pad stack-sm">
        <h3 className="card-title">AAP 2022 Safe Sleep Policy</h3>
        <ul className="muted" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
          <li><strong>Alone &amp; Back:</strong> Firm, flat, non-inclined (≤10°) crib/bassinet with fitted sheet only; room-share ≥6 months.</li>
          <li><strong>Avoid overheating:</strong> Max 1 layer more than an adult, skip indoor hats (AAP sets no rigid thermostat number).</li>
          <li><strong>Unweighted only:</strong> Stop swaddling at first rolling signs; avoid weighted swaddles, sleepers, or blankets.</li>
          <li><strong>Sound safety:</strong> Keep ≤50 dBA and ≥7 ft from crib (Hugh et al., <em>Pediatrics</em> 2014).</li>
        </ul>
      </section>

      <section className="tile-card">
        <div className="card-header">
          <div>
            <h3 className="card-title">0 – 24 Month Reference</h3>
            <p className="muted">AASM/AAP (4–24m) &amp; NSF (0–3m) totals + cue-led awake ranges</p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Age</th>
                <th>24h Sleep</th>
                <th>Cue Awake Est.</th>
                <th>Feeding</th>
              </tr>
            </thead>
            <tbody>
              {AGE_BRACKETS.map(b => (
                <tr key={b.id} className={b.id === bracket.id ? 'current-row' : ''}>
                  <td style={{ whiteSpace: 'nowrap', fontWeight: 700 }}>{b.label}</td>
                  <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                    <strong>{b.totalSleep24h}</strong>
                  </td>
                  <td className="tabular" style={{ whiteSpace: 'nowrap' }}>{b.wwRangeText}</td>
                  <td className="muted">{b.feedIntervalText}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="tile-card card-pad stack-sm">
        <h3 className="card-title">Clinical Sources</h3>
        <div className="muted" style={{ display: 'grid', gap: 5, fontSize: 12.5 }}>
          <div>• <strong>AAP 2022 Safe Sleep:</strong> <em>Pediatrics</em> 2022;150(1):e2022057990</div>
          <div>• <strong>Sleep Duration:</strong> AASM 2016 Consensus (4–24m) &amp; NSF 2015 (0–3m); Galland et al. 2012; Mindell et al. 2015</div>
          <div>• <strong>First Tastes &amp; Allergens:</strong> LEAP Trial (<em>NEJM</em> 2015), NIAID 2017, AAP 2019, WHO 2023</div>
        </div>
      </section>
    </div>
  );
}
