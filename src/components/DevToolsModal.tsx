import { useState } from 'react';
import { APP_VERSION } from '../engine/devMode';
import { isNativeApp } from '../engine/nativeBridge';
import { formatClock } from '../engine/scheduleEngine';
import { getLastWidgetPayload, isWidgetPlatform } from '../engine/widgetBridge';

export interface DevAction {
  id: string;
  group: string;
  label: string;
  hint: string;
  run: () => Promise<string> | string;
}

interface DevToolsModalProps {
  actions: DevAction[];
  sandboxMode: boolean;
  nowMins: number;
  liveClock: boolean;
  onToggleSandbox: () => void;
  onSetClock: (mins: number) => void;
  onShiftClock: (deltaMins: number) => void;
  onResetClock: () => void;
  onExit: () => void;
  onClose: () => void;
}

const CLOCK_JUMPS = [
  { label: '3:00 AM', mins: 180 },
  { label: '7:30 AM', mins: 450 },
  { label: '1:30 PM', mins: 810 },
  { label: '7:00 PM', mins: 1140 }
];

export function DevToolsModal({
  actions,
  sandboxMode,
  nowMins,
  liveClock,
  onToggleSandbox,
  onSetClock,
  onShiftClock,
  onResetClock,
  onExit,
  onClose
}: DevToolsModalProps) {
  const [log, setLog] = useState<{ t: string; msg: string }[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [showPayload, setShowPayload] = useState(false);

  const platform = isNativeApp() ? (isWidgetPlatform() ? 'iOS app' : 'Android app') : 'Web / PWA';
  const groups = Array.from(new Set(actions.map(a => a.group)));

  const run = async (a: DevAction) => {
    setBusy(a.id);
    let msg: string;
    try {
      msg = await a.run();
    } catch (err) {
      msg = err instanceof Error ? `Error: ${err.message}` : 'Error';
    }
    const t = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
    setLog(l => [{ t, msg: `${a.label} → ${msg}` }, ...l].slice(0, 8));
    setBusy(null);
  };

  const payload = getLastWidgetPayload();

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel stack-md" style={{ maxWidth: 560 }}>
        <div className="row-between">
          <div>
            <h2 className="card-title">🧪 Test Mode</h2>
            <p className="muted" style={{ fontSize: 12.5 }}>
              v{APP_VERSION} · {platform} · {sandboxMode ? 'Sandbox data' : 'Live data'}
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Sandbox storage isolation */}
        <section
          className="row-between"
          style={{
            padding: '12px 14px',
            borderRadius: 16,
            background: sandboxMode ? 'var(--warning-soft)' : 'var(--surface-subtle)',
            gap: 12
          }}
        >
          <div style={{ minWidth: 0 }}>
            <strong style={{ fontSize: 13.5 }}>
              {sandboxMode ? 'Sandbox active (real data protected)' : 'Isolated Sandbox'}
            </strong>
            <div className="muted" style={{ fontSize: 12 }}>
              {sandboxMode
                ? 'Changes stay in temporary storage. Exit to restore your real baby logs.'
                : 'Try scenarios and time travel without touching your real baby data.'}
            </div>
          </div>
          <button
            type="button"
            className={sandboxMode ? 'btn' : 'btn btn-primary'}
            onClick={onToggleSandbox}
            style={{ flexShrink: 0 }}
          >
            {sandboxMode ? 'Exit Sandbox' : 'Enter Sandbox'}
          </button>
        </section>

        {/* Time Travel / Fake Clock */}
        <section className="stack-sm" style={{ padding: '12px 14px', borderRadius: 16, background: 'var(--surface-subtle)' }}>
          <div className="row-between">
            <div>
              <strong style={{ fontSize: 13.5 }}>Time travel</strong>
              <span className="muted tabular" style={{ fontSize: 12.5, marginLeft: 8 }}>
                {formatClock(nowMins)} · {liveClock ? 'Live clock' : 'Fake clock'}
              </span>
            </div>
            {!liveClock && (
              <button type="button" className="btn-link" onClick={onResetClock}>
                Reset to live
              </button>
            )}
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            {CLOCK_JUMPS.map(j => (
              <button
                key={j.label}
                type="button"
                className="soft-pill"
                style={{ background: 'var(--surface)' }}
                onClick={() => onSetClock(j.mins)}
              >
                {j.label}
              </button>
            ))}
            <button type="button" className="soft-pill" style={{ background: 'var(--surface)' }} onClick={() => onShiftClock(-60)}>
              −1h
            </button>
            <button type="button" className="soft-pill" style={{ background: 'var(--surface)' }} onClick={() => onShiftClock(60)}>
              +1h
            </button>
            <button type="button" className="soft-pill" style={{ background: 'var(--surface)' }} onClick={() => onShiftClock(180)}>
              +3h
            </button>
          </div>
        </section>

        {groups.map(g => (
          <section key={g} className="stack-sm">
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>{g}</div>
            <div className="list-divide" style={{ borderRadius: 16, background: 'var(--surface-subtle)' }}>
              {actions
                .filter(a => a.group === g)
                .map(a => (
                  <div key={a.id} className="list-row" style={{ padding: '10px 14px' }}>
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: 13.5 }}>{a.label}</strong>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {a.hint}
                      </div>
                    </div>
                    <button type="button" className="btn" style={{ background: 'var(--surface)' }} disabled={busy !== null} onClick={() => void run(a)}>
                      {busy === a.id ? '…' : 'Run'}
                    </button>
                  </div>
                ))}
            </div>
          </section>
        ))}

        <section className="stack-sm">
          <button type="button" className="btn-link btn" style={{ alignSelf: 'flex-start' }} onClick={() => setShowPayload(v => !v)}>
            {showPayload ? 'Hide widget data' : 'Show last widget data'}
          </button>
          {showPayload && (
            <pre className="summary-pre" style={{ maxHeight: 180, fontSize: 11 }}>
              {payload ? JSON.stringify(payload, null, 2) : 'Nothing published yet.'}
            </pre>
          )}
        </section>

        {log.length > 0 && (
          <section className="stack-sm">
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>Results</div>
            <div className="muted" style={{ display: 'grid', gap: 4, fontSize: 12 }}>
              {log.map((l, i) => (
                <div key={`${l.t}-${i}`}>
                  <span className="tabular" style={{ opacity: 0.7 }}>
                    {l.t}
                  </span>{' '}
                  {l.msg}
                </div>
              ))}
            </div>
          </section>
        )}

        <div className="modal-footer">
          <button type="button" className="btn-link" onClick={onExit}>
            Exit Test Mode
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
