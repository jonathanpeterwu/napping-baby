import { useState } from 'react';
import { APP_VERSION } from '../engine/devMode';
import { isNativeApp } from '../engine/nativeBridge';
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
  onExit: () => void;
  onClose: () => void;
}

export function DevToolsModal({ actions, onExit, onClose }: DevToolsModalProps) {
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
              v{APP_VERSION} · {platform}
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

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
