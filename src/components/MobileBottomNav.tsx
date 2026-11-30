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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <span className="dot dot-sleep" />
            <span className="tabular" style={{ fontWeight: 600, fontSize: 13 }}>
              {postbirth.baby.name} napping · {fmtMMSS(elapsedSec)}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '5px 10px', fontSize: 12 }}
            onClick={onStopAndSaveNap}
          >
            End &amp; Save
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
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>Roadmap</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'prep' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('prep')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
              <span>Prep</span>
            </button>

            <button
              type="button"
              className="mbn-fab"
              aria-label="Add trimester task"
              onClick={onPrimaryAction}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>

            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'tools' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('tools')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Kicks</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${pregnancyTab === 'chat' ? 'active' : ''}`}
              onClick={() => onSelectPregnancyTab('chat')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>AI Chat</span>
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'plan' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('plan')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
              </svg>
              <span>Today</span>
            </button>

            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'solids' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('solids')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2a5 5 0 0 0-5 5v3a5 5 0 0 0 10 0V7a5 5 0 0 0-5-5Z" />
                <path d="M12 15v7" />
                <path d="M8 22h8" />
              </svg>
              <span>Foods</span>
            </button>

            <button
              type="button"
              className="mbn-fab"
              aria-label="Log nap or feed"
              onClick={onPrimaryAction}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </button>

            <button
              type="button"
              className={`mbn-item ${postBirthTab === 'guides' ? 'active' : ''}`}
              onClick={() => onSelectPostBirthTab('guides')}
            >
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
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
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <span>AI Chat</span>
            </button>
          </>
        )}
      </nav>
    </div>
  );
}
