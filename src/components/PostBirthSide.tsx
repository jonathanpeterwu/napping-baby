import { useEffect, useState } from 'react';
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
  parentName: string;
  babyPhoto: string | null;
  postbirth: PostBirthState;
  subTab: PostBirthSubTab;
  onChangeCue: (cue: CueModeId) => void;
  onIncDiaper: (kind: 'wet' | 'dirty') => void;
  onOpenLog: (defaultType: LogEventType) => void;
  onAcceptPrediction: (item: ScheduleItem) => void;
  onDeleteLog: (id: string) => void;
  onResetSample: () => void;
  onStartFresh: () => void;
  onStartNapTimer: () => void;
  onTogglePauseNapTimer: () => void;
  onStopAndSaveNapTimer: () => void;
  onDiscardNapTimer: () => void;
  onToggleFood: (foodId: string) => void;
  onToggleFoodReaction: (foodId: string) => void;
  onAskAI: (prompt: string) => void;
}

function getRelativeBadge(targetMins: number, nowMins: number) {
  const diff = Math.round(targetMins - nowMins);
  if (diff <= -10) return { text: `Overdue ${formatDuration(Math.abs(diff))}`, cls: 'badge-error' };
  if (diff <= 10) return { text: 'SweetSpot now', cls: 'badge-success' };
  if (diff <= 25) return { text: `In ${diff}m · Wind down`, cls: 'badge-warning' };
  return { text: `In ${formatDuration(diff)}`, cls: '' };
}

function formatTimerHMS(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(rem)}`;
}

function getSleepCyclePhase(elapsedMins: number): { label: string; tip: string; badgeCls: string } {
  if (elapsedMins < 15) {
    return {
      label: 'Settling · Light Sleep',
      tip: 'First 15 min are lightest sleep — keep the room dim and quiet.',
      badgeCls: 'badge-sleep'
    };
  }
  if (elapsedMins < 35) {
    return {
      label: 'Deep Restorative Sleep',
      tip: 'Cycle 1 deep sleep underway. Ideal time for your own quick break.',
      badgeCls: 'badge-success'
    };
  }
  if (elapsedMins < 50) {
    return {
      label: 'Cycle 1 Transition (~40–45m)',
      tip: 'Common stirring point — pause 5 min if fussing softly to let baby link cycles.',
      badgeCls: 'badge-warning'
    };
  }
  if (elapsedMins < 120) {
    return {
      label: 'Connected Cycle 2 · Sweet Spot',
      tip: 'Strong restorative nap! Letting baby wake naturally works great here.',
      badgeCls: 'badge-success'
    };
  }
  return {
    label: 'Long Nap (2h+) · Bedtime Watch',
    tip: 'Consider a gentle wake soon so daytime calories and bedtime pressure stay balanced.',
    badgeCls: 'badge-warning'
  };
}

function SweetSpotRing({
  progress,
  centerTop,
  centerSub,
  strokeColor
}: {
  progress: number;
  centerTop: string;
  centerSub: string;
  strokeColor: string;
}) {
  const size = 76;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0.04, Math.min(1, progress));
  const dashOffset = circ * (1 - clamped);

  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--border)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={strokeColor}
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
          textAlign: 'center',
          lineHeight: 1.1
        }}
      >
        <strong className="tabular" style={{ fontSize: 13 }}>
          {centerTop}
        </strong>
        <span className="muted" style={{ fontSize: 10.5 }}>
          {centerSub}
        </span>
      </div>
    </div>
  );
}

export function PostBirthSide({
  parentName,
  babyPhoto,
  postbirth,
  subTab,
  onChangeCue,
  onIncDiaper,
  onOpenLog,
  onAcceptPrediction,
  onDeleteLog,
  onResetSample,
  onStartFresh,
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
  const [soundVol, setSoundVol] = useState(0.45);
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

  const handleToggleSound = (id: SoundscapeId) => {
    if (activeSound === id) {
      soundscapeEngine.stop();
      setActiveSound(null);
    } else {
      soundscapeEngine.start(id, soundVol);
      setActiveSound(id);
    }
  };

  const handleVolumeChange = (v: number) => {
    setSoundVol(v);
    if (activeSound) soundscapeEngine.setVolume(v);
  };

  const elapsedNapSec =
    (postbirth.activeNapAccumulatedSec || 0) +
    (isTimerRunning && postbirth.activeNapStartMs !== null
      ? Math.max(0, Math.floor((nowMs - postbirth.activeNapStartMs) / 1000))
      : 0);
  const elapsedNapMins = Math.floor(elapsedNapSec / 60);
  const napPhase = getSleepCyclePhase(elapsedNapMins);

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
    const napB = getRelativeBadge(nextSleep.startMins, postbirth.nowMins);
    const feedB = nextFeed ? getRelativeBadge(nextFeed.startMins, postbirth.nowMins) : { text: 'On demand', cls: '' };

    const wwTarget = Math.max(30, nextSleep.wakeWindowMins || 120);
    const wwProgress = plan.awakeSoFarMins / wwTarget;
    const minsToNap = Math.round(nextSleep.startMins - postbirth.nowMins);
    const ringColor =
      minsToNap <= -10
        ? 'var(--error)'
        : minsToNap <= 10
          ? 'var(--success)'
          : minsToNap <= 25
            ? 'var(--warning)'
            : 'var(--sleep)';

    const startM = 360; // 6 AM
    const endM = 1260; // 9 PM
    const span = endM - startM;
    const pct = (m: number) => Math.max(0, Math.min(100, ((m - startM) / span) * 100));
    const babyAvatar = babyPhoto || `${import.meta.env.BASE_URL}illustrations/nap-moon.jpg`;

    return (
      <div className="stack-md">
        {/* Warm Editorial Mother Greeting Strip with Baby's Photo */}
        <section className="card-bezel">
          <div className="card-bezel-inner row-between" style={{ padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
              <img
                src={babyAvatar}
                alt={postbirth.baby.name}
                className="nursery-art"
                style={{ width: 64, height: 64, borderRadius: babyPhoto ? '50%' : 22 }}
              />
              <div className="stack-sm" style={{ gap: 2 }}>
                <span className="eyebrow">
                  {postbirth.baby.name}'s Cozy Day · {formatAgeText(postbirth.baby)}
                </span>
                <h2 style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                  Hello, {parentName} — {postbirth.baby.name} is doing beautifully
                </h2>
                <span className="muted">
                  Awake {formatDuration(plan.awakeSoFarMins)} · Bedtime nestled around {formatClock(plan.bedtimePrediction.startMins)}
                </span>
              </div>
            </div>
            <div className="row-wrap">
              <button type="button" className="btn tabular" onClick={() => onIncDiaper('wet')}>
                + Wet ({postbirth.wetDiapers})
              </button>
              <button type="button" className="btn tabular" onClick={() => onIncDiaper('dirty')}>
                + Dirty ({postbirth.dirtyDiapers})
              </button>
            </div>
          </div>
        </section>

        {/* Live Active Nap Timer Banner (when running or paused) */}
        {isTimerActive && (
          <section className="card-bezel" style={{ background: 'var(--sleep-soft)' }}>
            <div
              className="card-bezel-inner stack-sm"
              style={{ background: 'color-mix(in srgb, var(--surface) 88%, var(--sleep-soft))', padding: '18px 20px' }}
            >
              <div className="row-between">
                <span className="row-wrap" style={{ color: 'var(--sleep)', fontWeight: 700 }}>
                  <span className="dot dot-sleep" />
                  {postbirth.activeNapPaused
                    ? `Nap paused · ${postbirth.baby.name}`
                    : `Sweet dreams, ${postbirth.baby.name}`}
                </span>
                <span className={`badge ${napPhase.badgeCls}`}>{napPhase.label}</span>
              </div>
              <div className="row-between" style={{ alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <img
                    src={babyAvatar}
                    alt="Sleeping baby"
                    className="nursery-art"
                    style={{ borderRadius: babyPhoto ? '50%' : 22 }}
                  />
                  <SweetSpotRing
                    progress={elapsedNapSec / 5400}
                    centerTop={`${elapsedNapMins}m`}
                    centerSub="asleep"
                    strokeColor="var(--sleep)"
                  />
                  <div>
                    <div className="tabular" style={{ fontSize: '1.85rem', fontWeight: 700, lineHeight: 1.1 }}>
                      {formatTimerHMS(elapsedNapSec)}
                    </div>
                    <p className="muted" style={{ marginTop: 4 }}>
                      {napPhase.tip}
                    </p>
                  </div>
                </div>
                <div className="row-wrap">
                  <button type="button" className="btn" onClick={onTogglePauseNapTimer}>
                    {postbirth.activeNapPaused ? 'Resume' : 'Pause'}
                  </button>
                  <button type="button" className="btn btn-primary" onClick={onStopAndSaveNapTimer}>
                    Woke Up &amp; Save
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={onDiscardNapTimer}>
                    Discard
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Gentle Cue Selector */}
        <div className="card card-pad row-wrap" style={{ padding: '12px 18px' }}>
          <strong style={{ fontSize: 13 }}>How is {postbirth.baby.name} feeling?</strong>
          {CUE_MODES.map(c => (
            <button
              key={c.id}
              type="button"
              className={`cue-pill ${postbirth.cueMode === c.id ? 'active' : ''}`}
              onClick={() => onChangeCue(c.id)}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Double-Bezel Hero Cards: Next Cozy Nap & Next Nurture Feed */}
        <div className="grid-2">
          <article className="card-bezel">
            <div className="card-bezel-inner stack-md" style={{ height: '100%', justifyContent: 'space-between' }}>
              <div className="stack-sm">
                <div className="row-between">
                  <span className="row-wrap" style={{ color: 'var(--sleep)', fontWeight: 700, fontSize: 13 }}>
                    <span className="dot dot-sleep" />
                    {nextSleep.type === 'bedtime' ? 'Cozy Bedtime' : `Cozy Nap Window · ${nextSleep.label}`}
                  </span>
                  <span className={`badge tabular ${napB.cls || 'badge-sleep'}`}>{napB.text}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <SweetSpotRing
                    progress={wwProgress}
                    centerTop={formatDuration(plan.awakeSoFarMins)}
                    centerSub={`of ${formatDuration(wwTarget)}`}
                    strokeColor={ringColor}
                  />
                  <div className="stack-sm" style={{ gap: 4, minWidth: 0 }}>
                    <strong className="tabular font-serif" style={{ fontSize: '1.35rem' }}>
                      {formatClock(nextSleep.startMins)} – {formatClock(nextSleep.startMins + 15)}
                    </strong>
                    <p className="muted">{nextSleep.rationale}</p>
                  </div>
                </div>
              </div>
              <div className="stack-sm" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <div className="row-between">
                  <div className="row-wrap">
                    {!isTimerActive && (
                      <button
                        id="start-nap-timer-btn"
                        type="button"
                        className="btn btn-primary btn-with-trail"
                        onClick={() => {
                          void triggerHaptic('medium');
                          onStartNapTimer();
                        }}
                      >
                        <span>Start Nap</span>
                        <span className="btn-trail-icon" aria-hidden="true">☾</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn"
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
                      Gentle Reminder
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => onOpenLog('nap')}>
                      Add Past
                    </button>
                  </div>
                  <button
                    type="button"
                    className="btn-link"
                    onClick={() =>
                      onAskAI(`Why is ${postbirth.baby.name}'s next nap suggested at ${formatClock(nextSleep.startMins)}?`)
                    }
                  >
                    Ask why
                  </button>
                </div>
                {reminderStatus && <span className="muted" style={{ fontSize: 11.5 }}>{reminderStatus}</span>}
              </div>
            </div>
          </article>

          <article className="card-bezel">
            <div className="card-bezel-inner stack-md" style={{ height: '100%', justifyContent: 'space-between' }}>
              <div className="stack-sm">
                <div className="row-between">
                  <span className="row-wrap" style={{ color: 'var(--feed)', fontWeight: 700, fontSize: 13 }}>
                    <span className="dot dot-feed" />
                    {nextFeed ? `Bottle or Nurse · ${nextFeed.label}` : 'Next Feed'}
                  </span>
                  <span className={`badge tabular ${feedB.cls || 'badge-feed'}`}>{feedB.text}</span>
                </div>
                <div className="row-between" style={{ alignItems: 'baseline' }}>
                  <strong className="tabular font-serif" style={{ fontSize: '1.35rem' }}>
                    {nextFeed ? `${formatClock(nextFeed.startMins)} – ${formatClock(nextFeed.startMins + 25)}` : 'On demand'}
                  </strong>
                  <span className="muted tabular">{bracket.bottleOz}</span>
                </div>
                <p className="muted">{nextFeed?.rationale || bracket.feedIntervalText}</p>
              </div>
              <div className="row-between" style={{ paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                <button type="button" className="btn" onClick={() => onOpenLog('feed')}>
                  Record Feed
                </button>
                <button
                  type="button"
                  className="btn-link"
                  onClick={() => onAskAI(`Tell me about ${postbirth.baby.name}'s daily feeding and solids plan.`)}
                >
                  Feeding tips
                </button>
              </div>
            </div>
          </article>
        </div>

        {/* Built-In Sleep Soundscapes Bar (Web Audio API) */}
        <section className="card card-pad row-between" style={{ padding: '12px 16px' }}>
          <div className="row-wrap">
            <strong style={{ fontSize: 12.5 }}>Sleep Sounds:</strong>
            {(
              [
                ['pink', 'Warm Pink Noise'],
                ['rain', 'Gentle Rain'],
                ['womb', 'Soft Womb Shush']
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`cue-pill ${activeSound === id ? 'active' : ''}`}
                onClick={() => handleToggleSound(id)}
              >
                {activeSound === id ? '■ ' : '▶ '}
                {label}
              </button>
            ))}
          </div>
          <div className="row-wrap">
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }} className="muted">
              Vol
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={soundVol}
                onChange={e => handleVolumeChange(parseFloat(e.target.value))}
                style={{ width: 72, accentColor: 'var(--primary)' }}
              />
            </label>
            <span className="muted" style={{ fontSize: 11.5 }}>
              AAP: ≤50 dB · ≥7 ft from crib
            </span>
          </div>
        </section>

        {/* Visual Rhythm Timeline */}
        <section className="card card-pad stack-sm">
          <div className="row-between">
            <div>
              <h2 className="card-title">Daytime Rhythm (6 AM – 9 PM)</h2>
              <p className="muted">Solid = logged · Dashed = AI suggested</p>
            </div>
            <div className="row-wrap muted">
              <span className="row-wrap"><span className="dot dot-sleep" />Nap</span>
              <span className="row-wrap"><span className="dot dot-feed" />Milk</span>
              {postbirth.baby.startedSolids && <span className="row-wrap"><span className="dot dot-solids" />Solids</span>}
              <span className="row-wrap"><span className="dot dot-night" />Bedtime</span>
            </div>
          </div>

          <div className="timeline-scroll">
            <div className="timeline-canvas">
              {[6, 9, 12, 15, 18, 21].map(h => (
                <div key={h} className="timeline-tick tabular" style={{ left: `${pct(h * 60)}%` }}>
                  {h === 12 ? '12p' : h > 12 ? `${h - 12}p` : `${h}a`}
                </div>
              ))}
              {postbirth.nowMins >= startM && postbirth.nowMins <= endM && (
                <div className="timeline-now" style={{ left: `${pct(postbirth.nowMins)}%` }} />
              )}

              <div className="timeline-track">
                {plan.combinedTimeline
                  .filter(e => e.type === 'nap' || e.type === 'bedtime')
                  .map(item => {
                    const left = pct(item.startMins);
                    const dur = Math.max(25, (item.endMins || item.startMins + 35) - item.startMins);
                    const width = Math.max(3.6, pct(item.startMins + dur) - left);
                    const isBed = item.type === 'bedtime';
                    return (
                      <div
                        key={item.id}
                        title={`${item.label} · ${formatClock(item.startMins)}`}
                        className={`timeline-block ${item.predicted ? 'predicted' : ''}`}
                        style={{
                          left: `${left}%`,
                          width: `${width}%`,
                          background: isBed ? 'var(--night-soft)' : 'var(--sleep-soft)',
                          borderColor: isBed ? 'var(--night-border)' : 'var(--sleep-border)',
                          color: isBed ? 'var(--night)' : 'var(--sleep)'
                        }}
                      >
                        {item.label}
                      </div>
                    );
                  })}
              </div>

              <div className="timeline-track">
                {plan.combinedTimeline
                  .filter(e => e.type === 'feed' || e.type === 'solids')
                  .map(item => {
                    const left = pct(item.startMins);
                    const isSolids = item.type === 'solids';
                    return (
                      <div
                        key={item.id}
                        title={`${item.label} · ${formatClock(item.startMins)}`}
                        className={`timeline-block ${item.predicted ? 'predicted' : ''}`}
                        style={{
                          left: `${left}%`,
                          width: '4.2%',
                          minWidth: 24,
                          justifyContent: 'center',
                          background: isSolids ? 'var(--solids-soft)' : 'var(--feed-soft)',
                          borderColor: isSolids ? 'var(--solids-border)' : 'var(--feed-border)',
                          color: isSolids ? 'var(--solids)' : 'var(--feed)'
                        }}
                      >
                        {isSolids ? 'S' : 'M'}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </section>

        {/* Adaptive Full-Day Schedule */}
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Adaptive Full-Day Schedule</h2>
              <p className="muted">Recalculates live when naps run short or long</p>
            </div>
            <div className="row-wrap">
              <button type="button" className="btn" onClick={onResetSample}>
                Reset Sample
              </button>
              <button type="button" className="btn" onClick={onStartFresh}>
                Start Fresh
              </button>
            </div>
          </div>

          <div className="list-divide">
            {plan.combinedTimeline.map(item => {
              const dotCls =
                item.type === 'wake'
                  ? 'dot-wake'
                  : item.type === 'feed'
                    ? 'dot-feed'
                    : item.type === 'solids'
                      ? 'dot-solids'
                      : item.type === 'bedtime'
                        ? 'dot-night'
                        : 'dot-sleep';
              const timeLbl =
                item.type === 'nap' && item.endMins > item.startMins
                  ? `${formatClock(item.startMins)} – ${formatClock(item.endMins)}`
                  : formatClock(item.startMins);

              return (
                <div key={item.id} className={`list-row ${item.predicted ? 'list-row-predicted' : ''}`}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flex: 1 }}>
                    <span className={`dot ${dotCls}`} style={{ marginTop: 6 }} />
                    <div className="stack-sm" style={{ gap: 3 }}>
                      <div className="row-wrap">
                        <strong className="tabular">{timeLbl}</strong>
                        <span>{item.label}</span>
                        <span className="badge" style={{ borderStyle: item.predicted ? 'dashed' : 'solid' }}>
                          {item.predicted ? 'AI Suggested' : 'Logged'}
                        </span>
                      </div>
                      <p className="muted">
                        {item.detail}
                        {item.predicted && item.rationale ? ` — ${item.rationale}` : ''}
                      </p>
                    </div>
                  </div>
                  <div>
                    {item.predicted ? (
                      item.type !== 'bedtime' ? (
                        <button type="button" className="btn" onClick={() => onAcceptPrediction(item)}>
                          Mark Done
                        </button>
                      ) : (
                        <span className="muted tabular" style={{ color: 'var(--night)', fontWeight: 500 }}>
                          Wind-down {formatClock(item.startMins - 25)}
                        </span>
                      )
                    ) : (
                      <button type="button" className="btn btn-ghost" onClick={() => onDeleteLog(item.id)}>
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Developmental Spotlight */}
        <section className="card card-pad stack-sm">
          <div className="row-between">
            <strong>Developmental Spotlight · {bracket.label}</strong>
            <span className="muted tabular">
              24h Sleep: <strong style={{ color: 'var(--ink)' }}>{bracket.totalSleep24h}</strong> · WW:{' '}
              <strong style={{ color: 'var(--ink)' }}>{bracket.wwRangeText}</strong>
            </span>
          </div>
          <p className="muted">{bracket.keyInsight}</p>
        </section>
      </div>
    );
  }

  if (subTab === 'logs') {
    const sorted = [...postbirth.logs].sort((a, b) => a.startMins - b.startMins);
    return (
      <div className="stack-md">
        <div className="grid-4">
          <div className="card card-pad stack-sm" style={{ gap: 4 }}>
            <span className="muted">Logged Day Sleep</span>
            <strong className="tabular" style={{ fontSize: '1.25rem' }}>
              {formatDuration(plan.totalLoggedNapMins)}
            </strong>
            <span className="muted">
              Target {formatDuration(bracket.daySleepTarget[0])}–{formatDuration(bracket.daySleepTarget[1])}
            </span>
          </div>
          <div className="card card-pad stack-sm" style={{ gap: 4 }}>
            <span className="muted">Completed Naps</span>
            <strong className="tabular" style={{ fontSize: '1.25rem' }}>
              {plan.completedNaps.length} / {bracket.targetNaps}
            </strong>
            <span className="muted">Awake now: {formatDuration(plan.awakeSoFarMins)}</span>
          </div>
          <div className="card card-pad stack-sm" style={{ gap: 4 }}>
            <span className="muted">Feeds &amp; Solids</span>
            <strong className="tabular" style={{ fontSize: '1.25rem' }}>
              {plan.completedFeeds.length} milk · {plan.completedSolids.length} solid
            </strong>
            <span className="muted">{bracket.bottleOz}</span>
          </div>
          <div className="card card-pad stack-sm" style={{ gap: 4 }}>
            <span className="muted">Diapers Today</span>
            <strong className="tabular" style={{ fontSize: '1.25rem' }}>
              {postbirth.wetDiapers} wet · {postbirth.dirtyDiapers} dirty
            </strong>
            <span
              className="muted"
              style={{ color: postbirth.wetDiapers >= bracket.wetDiaperMin ? 'var(--success)' : undefined }}
            >
              Target ≥{bracket.wetDiaperMin} wet/24h
            </span>
          </div>
        </div>

        <section className="card">
          <div className="card-header">
            <h2 className="card-title">Today's Logged Entries</h2>
            <button type="button" className="btn btn-primary" onClick={() => onOpenLog('nap')}>
              + Add Entry
            </button>
          </div>
          <div className="list-divide">
            {sorted.map(l => (
              <div key={l.id} className="list-row">
                <div>
                  <strong className="tabular" style={{ marginRight: 8 }}>
                    {l.type === 'nap' && l.endMins > l.startMins
                      ? `${formatClock(l.startMins)} – ${formatClock(l.endMins)}`
                      : formatClock(l.startMins)}
                  </strong>
                  <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{l.type}</span>
                  <div className="muted">{l.detail}</div>
                </div>
                <button type="button" className="btn btn-ghost" onClick={() => onDeleteLog(l.id)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="stack-md">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Wake Windows &amp; Feeding Norms (0 – 24 Months)</h2>
            <p className="muted">
              Highlighted row matches {postbirth.baby.name}'s effective age ({formatAgeText(postbirth.baby)}).
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Age</th>
                <th>Wake Windows</th>
                <th>Naps / Day Sleep</th>
                <th>Milk Cadence</th>
                <th>Solids &amp; Notes</th>
              </tr>
            </thead>
            <tbody>
              {AGE_BRACKETS.map(b => (
                <tr key={b.id} className={b.id === bracket.id ? 'current-row' : ''}>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    {b.label} {b.id === bracket.id && <span className="badge badge-success">Now</span>}
                  </td>
                  <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                    {b.wwRangeText}
                  </td>
                  <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                    {b.targetNaps} ({formatDuration(b.daySleepTarget[0])}–{formatDuration(b.daySleepTarget[1])})
                  </td>
                  <td>{b.feedIntervalText}</td>
                  <td className="muted">{b.solidsNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid-2">
        <section className="card card-pad stack-sm">
          <h3 className="card-title">AAP Safe Sleep ABCs</h3>
          <ul className="muted" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
            <li><strong>Alone</strong> on a firm, flat crib/bassinet mattress with fitted sheet only.</li>
            <li><strong>Back to sleep</strong> for every nap and night through age 1.</li>
            <li><strong>Room-sharing</strong> (not bed-sharing) for ≥6 months; room at 68–72°F (20–22°C).</li>
            <li><strong>Stop swaddling</strong> at the first attempt to roll; move to an arms-free sleep sack.</li>
          </ul>
        </section>

        <section className="card card-pad stack-sm">
          <h3 className="card-title">Reading Cues Early</h3>
          <ul className="muted" style={{ paddingLeft: 18, margin: 0, display: 'grid', gap: 6 }}>
            <li><strong>Early sleepy:</strong> Blank stare, pink eyebrows, calmer movements (start wind-down).</li>
            <li><strong>Overtired:</strong> Arching back, frantic crying, "second wind" — do a 5-min dark reset.</li>
            <li><strong>Early hunger:</strong> Stirring, lip-smacking, rooting (best time to feed calmly).</li>
            <li><strong>Fullness:</strong> Relaxed hands, turning away — practice responsive feeding.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
