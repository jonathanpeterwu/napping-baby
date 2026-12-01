import { useEffect, useRef, useState } from 'react';
import { hasHostedAIConfigured } from '../engine/aiAdvisor';
import { formatAgeText, formatClock } from '../engine/scheduleEngine';
import type { AppMode, ChatAction, ChatMessage, LiveLLMConfig, LLMProvider, PostBirthState, PregnancyState } from '../types';
import { computeLiveGestation } from '../utils/gestationCalendar';

interface AIChatPanelProps {
  mode: AppMode;
  pregnancy: PregnancyState;
  postbirth: PostBirthState;
  messages: ChatMessage[];
  llmConfig: LiveLLMConfig;
  isSending: boolean;
  onSend: (text: string) => void;
  onAction: (action: ChatAction) => void;
  onClear: () => void;
  onUpdateLLM: (cfg: LiveLLMConfig) => void;
}

function renderInlineTokens(line: string) {
  return line.split(/(\*\*.*?\*\*|\*[^*]+\*)/g).map((seg, j) => {
    if (seg.startsWith('**') && seg.endsWith('**')) {
      return <strong key={j}>{seg.slice(2, -2)}</strong>;
    }
    if (seg.startsWith('*') && seg.endsWith('*') && seg.length > 2) {
      return <em key={j}>{seg.slice(1, -1)}</em>;
    }
    return seg;
  });
}

function renderFormattedLines(text: string) {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} style={{ height: 6 }} />;
    if (/^#{1,4}\s+/.test(trimmed)) {
      const heading = trimmed.replace(/^#{1,4}\s+/, '');
      return (
        <div key={i} style={{ fontWeight: 800, marginTop: i > 0 ? 6 : 0 }}>
          {renderInlineTokens(heading)}
        </div>
      );
    }
    if (/^[-•*]\s+/.test(trimmed)) {
      const clean = trimmed.replace(/^[-•*]\s+/, '');
      return (
        <div key={i} style={{ paddingLeft: 14, textIndent: -10 }}>
          • {renderInlineTokens(clean)}
        </div>
      );
    }
    return <p key={i}>{renderInlineTokens(line)}</p>;
  });
}

const DEFAULT_MODEL_BY_PROVIDER: Record<LLMProvider, string> = {
  builtin: 'gemini-2.5-flash',
  hosted: 'gemini-2.5-flash',
  gemini: 'gemini-2.5-flash',
  anthropic: 'claude-sonnet-4-20250514',
  openai: 'gpt-4o-mini'
};

const PROVIDER_BADGE: Record<LLMProvider, string> = {
  builtin: 'Built-in AI',
  hosted: 'Hosted AI',
  gemini: 'Gemini',
  anthropic: 'Claude',
  openai: 'OpenAI'
};

export function AIChatPanel({
  mode,
  pregnancy,
  postbirth,
  messages,
  llmConfig,
  isSending,
  onSend,
  onAction,
  onClear,
  onUpdateLLM
}: AIChatPanelProps) {
  const [draft, setDraft] = useState('');
  const [showLLMSettings, setShowLLMSettings] = useState(false);
  const feedRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages, isSending]);

  const gest = computeLiveGestation(pregnancy.dueDate, pregnancy.currentWeek);
  const contextLine =
    mode === 'pregnancy'
      ? `Pregnancy · ${gest.exactLabel} (Trimester ${gest.trimester} · ${gest.countdownLabel})`
      : `${postbirth.baby.name} · ${formatAgeText(postbirth.baby)} · ${formatClock(postbirth.nowMins)}`;

  const quickChips =
    mode === 'pregnancy'
      ? [
          `Week ${gest.week} scans?`,
          'Foods to avoid',
          'Overnight shifts',
          'Kick counts & 5-1-1'
        ]
      : [
          'Start nap timer',
          'Short 30m nap?',
          'AAP safe sleep',
          'Log 5 oz bottle now'
        ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isSending) return;
    const text = draft;
    setDraft('');
    onSend(text);
  };

  const hostedReady = hasHostedAIConfigured(llmConfig.proxyUrl);

  return (
    <div className="tile-card chat-card">
      <div className="card-header" style={{ padding: '16px 20px 12px', borderBottom: '1px solid var(--border)' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>Ask Your Companion</div>
          <div className="muted" style={{ fontSize: 12 }}>
            {contextLine}
          </div>
        </div>
        <div className="row-wrap" style={{ gap: 6 }}>
          <button
            type="button"
            className="btn"
            style={{ padding: '6px 12px', fontSize: 12 }}
            onClick={() => setShowLLMSettings(s => !s)}
          >
            ✦ {PROVIDER_BADGE[llmConfig.provider]}
          </button>
          <button type="button" className="btn btn-ghost" style={{ fontSize: 12 }} onClick={onClear}>
            Clear
          </button>
        </div>
      </div>

      {showLLMSettings && (
        <div
          className="stack-sm"
          style={{
            padding: '14px 20px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-subtle)',
            fontSize: 12.5
          }}
        >
          <div className="row-between">
            <strong>AI Connection (Gemini / Anthropic / Hosted)</strong>
            <button type="button" className="btn-link" onClick={() => setShowLLMSettings(false)}>
              Done
            </button>
          </div>

          <select
            className="select"
            value={llmConfig.provider}
            onChange={e => {
              const p = e.target.value as LLMProvider;
              onUpdateLLM({
                ...llmConfig,
                provider: p,
                model: DEFAULT_MODEL_BY_PROVIDER[p]
              });
            }}
          >
            <option value="hosted">Hosted AI (Cloudflare Proxy or VITE_GEMINI_API_KEY)</option>
            <option value="gemini">Google Gemini API Key (gemini-2.5-flash)</option>
            <option value="anthropic">Anthropic Claude API Key (claude-sonnet-4)</option>
            <option value="openai">OpenAI API Key (gpt-4o-mini)</option>
            <option value="builtin">Built-in Clinical Engine (Free, Offline)</option>
          </select>

          {llmConfig.provider === 'hosted' && (
            <>
              <input
                className="input"
                type="url"
                placeholder="Optional Hosted Proxy URL (https://nurture-ai.<you>.workers.dev)"
                value={llmConfig.proxyUrl || ''}
                onChange={e => onUpdateLLM({ ...llmConfig, proxyUrl: e.target.value })}
              />
              <div className="muted" style={{ fontSize: 11.5 }}>
                {hostedReady
                  ? '✓ Hosted AI endpoint/key detected and ready.'
                  : 'Deploy cloudflare-worker/ai-proxy.js (with ANTHROPIC_API_KEY or GEMINI_API_KEY) or set VITE_GEMINI_API_KEY in GitHub Secrets.'}
              </div>
            </>
          )}

          {(llmConfig.provider === 'gemini' ||
            llmConfig.provider === 'anthropic' ||
            llmConfig.provider === 'openai') && (
            <>
              <input
                className="input"
                type="password"
                placeholder={`Paste ${PROVIDER_BADGE[llmConfig.provider]} API key (saved privately on device)`}
                value={llmConfig.apiKey}
                onChange={e => onUpdateLLM({ ...llmConfig, apiKey: e.target.value })}
              />
              <input
                className="input"
                type="text"
                placeholder="Model ID"
                value={llmConfig.model}
                onChange={e => onUpdateLLM({ ...llmConfig, model: e.target.value })}
              />
            </>
          )}
        </div>
      )}

      <div ref={feedRef} className="chat-messages">
        {messages.map(m => (
          <div key={m.id} className={`msg-row ${m.role}`}>
            <div className="msg-bubble">
              <div className="stack-sm" style={{ gap: 4 }}>
                {m.role === 'user' ? <p>{m.text}</p> : renderFormattedLines(m.text)}
              </div>
              {m.actions && m.actions.length > 0 && (
                <div className="row-wrap" style={{ marginTop: 10 }}>
                  {m.actions.map((act, idx) => (
                    <button key={idx} type="button" className="btn btn-primary" style={{ padding: '6px 12px', fontSize: 12 }} onClick={() => onAction(act)}>
                      {act.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {isSending && (
          <div className="msg-row assistant">
            <div className="msg-bubble muted">Thinking…</div>
          </div>
        )}
      </div>

      <div className="chat-chips">
        {quickChips.map(chip => (
          <button key={chip} type="button" className="cue-pill" onClick={() => onSend(chip)}>
            {chip}
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit} style={{ padding: '6px 16px 16px' }} className="stack-sm">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: 999,
            padding: '6px 6px 6px 16px'
          }}
        >
          <input
            id="ai-chat-input"
            type="text"
            value={draft}
            placeholder={
              mode === 'pregnancy'
                ? 'Ask about milestones, nutrition, or kicks...'
                : 'Ask anything or type "Log 5 oz bottle now"...'
            }
            onChange={e => setDraft(e.target.value)}
            style={{
              flex: 1,
              border: 0,
              background: 'transparent',
              outline: 'none',
              fontSize: 14,
              minWidth: 0
            }}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSending || !draft.trim()}
            style={{ padding: '8px 16px' }}
          >
            Send
          </button>
        </div>
        <div className="muted" style={{ fontSize: 11.5, paddingLeft: 6 }}>
          Grounded in AAP 2022, AASM, LEAP/NIAID &amp; ACOG guidelines. Not medical advice.
        </div>
      </form>
    </div>
  );
}
