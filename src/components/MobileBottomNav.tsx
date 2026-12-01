import { useEffect, useState } from 'react';
import { pad2 } from '../engine/scheduleEngine';
import type { AppMode, PostBirthState, PostBirthSubTab, PregnancySubTab } from '../types';

interface MobileBottomNavProps {
  mode: AppMode;
  pregnancyTab: PregnancySubTab;
  postBirthTab: PostBirthSubTab;
  postbirth: PostBirthState;
  onSelectPregnancyTab: (tab: PregnancySubTab) => void;
  onSelectPostBirthTab: (tab: PostBirthSubTab) => void;
  onPrimaryAction: () => void;
  onStopAndSaveNap: () => void;
}

function fmtMMSS(totalSec: number) {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h > 0 ? `${h}:${pad2(m)}:${pad2(r)}` : `${pad2(m)}:${pad2(r)}`;
}

export function MobileBottomNav({
  mode,
  pregnancyTab,
  postBirthTab,
  postbirth,
  onSelectPregnancyTab,
  onSelectPostBirthTab,
  onPrimaryAction,
  onStopAndSaveNap
}: MobileBottomNavProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isTimerRunning = postbirth.activeNapStartMs !== null && !postbirth.activeNapPaused;
  const isTimerActive = postbirth.activeNapStartMs !== null || postbirth.activeNapAccumulatedSec > 0;

  useEffect(() => {
    if (!isTimerRunning) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [isTimerRunning]);

  const elapsedSec =
    (postbirth.activeNapAccumulatedSec || 0) +
    (isTimerRunning && postbirth.activeNapStartMs !== null
      ? Math.max(0, Math.floor((nowMs - postbirth.activeNapStartMs) / 1000))
      : 0);

  const showFloatingNapPill = isTimerActive && (mode !== 'postbirth' || postBirthTab !== 'plan');

  return (
    <div className="mobile-bottom-shell">
      {showFloatingNapPill && (
        <div className="mobile-nap-pill">
          <span className="tabular" style={{ fontWeight: 800, fontSize: 13 }}>
            {postbirth.baby.name} sleeping · {fmtMMSS(elapsedSec)}
          </span>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '6px 12px', fontSize: 12 }}
            onClick={onStopAndSaveNap}
          >
            Wake &amp; Save
          </button>
        </div>
      )}

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {mode === 'pregnancy' ? (
          <>
            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'roadmap' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('roadmap')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
              <span>Today</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'prep' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('prep')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14Z" />
                <path d="M5 19 14 10" />
              </svg>
              <span>Nourish</span>
            </button>

            <button
              type="button"
              className="mbn-fab"
              aria-label="Quick add"
              onClick={onPrimaryAction}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>

            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'tools' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('tools')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
              <span>Kicks</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'chat' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('chat')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>Ask</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'plan' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('plan')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
              <span>Today</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'solids' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('solids')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M12 3a4.5 4.5 0 0 0-4.5 4.5c0 2.5 2 4.5 4.5 4.5s4.5-2 4.5-4.5A4.5 4.5 0 0 0 12 3Z" />
                <path d="M12 12v9" />
              </svg>
              <span>Tastes</span>
            </button>

            <button
              type="button"
              className="mbn-fab"
              aria-label="Quick log"
              onClick={onPrimaryAction}
            >
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>

            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'guides' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('guides')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
              <span>Guides</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'chat' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('chat')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>Ask</span>
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
