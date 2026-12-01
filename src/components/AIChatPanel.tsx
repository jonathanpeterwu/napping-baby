import { useEffect, useRef, useState } from 'react';
import { getTrimesterForWeek } from '../data/pregnancyData';
import { formatAgeText, formatClock } from '../engine/scheduleEngine';
import type { AppMode, ChatAction, ChatMessage, LiveLLMConfig, PostBirthState, PregnancyState } from '../types';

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

function renderFormattedLines(text: string) {
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} style={{ height: 6 }} />;
    const parts = line.split(/(\*\*.*?\*\*)/g).map((seg, j) => {
      if (seg.startsWith('**') && seg.endsWith('**')) {
        return <strong key={j}>{seg.slice(2, -2)}</strong>;
      }
      return seg;
    });
    if (/^[-•]\s+/.test(trimmed)) {
      return (
        <div key={i} style={{ paddingLeft: 12, textIndent: -10 }}>
          • {parts.map((p, j) => (typeof p === 'string' && j === 0 ? p.replace(/^\s*[-•]\s+/, '') : p))}
        </div>
      );
    }
    return <p key={i}>{parts}</p>;
  });
}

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

  const contextLine =
    mode === 'pregnancy'
      ? `Pregnancy · Week ${pregnancy.currentWeek} (Trimester ${getTrimesterForWeek(pregnancy.currentWeek)})`
      : `Post-Birth · ${postbirth.baby.name} (${formatAgeText(postbirth.baby)}) · ${formatClock(postbirth.nowMins)}`;

  const quickChips =
    mode === 'pregnancy'
      ? [
          `Week ${pregnancy.currentWeek} tests & scans?`,
          'Nutrition & foods to avoid',
          'How do newborn shifts work?',
          'Braxton Hicks vs labor',
          'Add pack swaddles to T3'
        ]
      : [
          'Start nap timer',
          'Only slept 30 min — now what?',
          'Feeding & solids timing?',
          'Safe sleep checklist',
          'Log 5 oz bottle now'
        ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || isSending) return;
    const text = draft;
    setDraft('');
    onSend(text);
  };

  return (
    <div className="card chat-card">
      <div className="card-header" style={{ padding: '14px 18px' }}>
        <div style={{ minWidth: 0 }}>
          <div className="font-serif" style={{ fontWeight: 600, fontSize: 16 }}>Your Caring Companion</div>
          <div className="muted" style={{ fontSize: 12 }}>
            {contextLine}
          </div>
        </div>
        <div className="row-wrap" style={{ gap: 4 }}>
          <button
            type="button"
            className="btn btn-ghost"
            title="Configure optional live Gemini/OpenAI key"
            onClick={() => setShowLLMSettings(s => !s)}
          >
            {llmConfig.provider === 'builtin' ? 'Built-in AI' : llmConfig.provider.toUpperCase()}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClear}>
            Clear
          </button>
        </div>
      </div>

      {showLLMSettings && (
        <div
          className="stack-sm"
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--surface-subtle)',
            fontSize: 12.5
          }}
        >
          <div className="row-between">
            <strong>Advisor Engine</strong>
            <button type="button" className="btn-link" onClick={() => setShowLLMSettings(false)}>
              Done
            </button>
          </div>
          <select
            className="select"
            value={llmConfig.provider}
            onChange={e =>
              onUpdateLLM({
                ...llmConfig,
                provider: e.target.value as LiveLLMConfig['provider'],
                model: e.target.value === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash'
              })
            }
          >
            <option value="builtin">Built-in Clinical Guidelines Engine (Free, Offline)</option>
            <option value="gemini">Live Google Gemini API (BYOK)</option>
            <option value="openai">Live OpenAI API (BYOK)</option>
          </select>
          {llmConfig.provider !== 'builtin' && (
            <>
              <input
                className="input"
                type="password"
                placeholder={`Enter ${llmConfig.provider === 'gemini' ? 'Gemini' : 'OpenAI'} API key (stored locally)`}
                value={llmConfig.apiKey}
                onChange={e => onUpdateLLM({ ...llmConfig, apiKey: e.target.value })}
              />
              <input
                className="input"
                type="text"
                placeholder="Model name"
                value={llmConfig.model}
                onChange={e => onUpdateLLM({ ...llmConfig, model: e.target.value })}
              />
            </>
          )}
        </div>
      )}

      <div ref={feedRef} className="chat-messages">
        {messages.map(m => (
          <div
            key={m.id}
            className={`chat-bubble ${m.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-ai'}`}
          >
            <div className="stack-sm" style={{ gap: 4 }}>
              {m.role === 'user' ? <p>{m.text}</p> : renderFormattedLines(m.text)}
            </div>
            {m.actions && m.actions.length > 0 && (
              <div className="row-wrap" style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                {m.actions.map((act, idx) => (
                  <button key={idx} type="button" className="btn btn-primary" onClick={() => onAction(act)}>
                    {act.label}
                  </button>
                ))}
              </div>
            )}
            {m.role === 'assistant' && (
              <div className="muted tabular" style={{ marginTop: 6, fontSize: 11.5 }}>
                {m.time}
              </div>
            )}
          </div>
        ))}
        {isSending && <div className="chat-bubble chat-bubble-ai muted">Thinking…</div>}
      </div>

      <div className="chat-chips">
        {quickChips.map(chip => (
          <button key={chip} type="button" className="cue-pill" onClick={() => onSend(chip)}>
            {chip}
          </button>
        ))}
      </div>

      <form className="chat-form" onSubmit={handleSubmit}>
        <div className="chat-input-box">
          <textarea
            id="ai-chat-input"
            className="chat-textarea"
            rows={1}
            value={draft}
            placeholder={
              mode === 'pregnancy'
                ? 'Ask about milestones, nutrition, kicks, or "Add buy swaddles to T3"...'
                : 'Ask about naps/feeds or log ("Nap 9:30-10:15", "Log 5 oz bottle now")...'
            }
            onChange={e => setDraft(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSending || !draft.trim()}
            aria-label="Send message"
            style={{ padding: '6px 10px' }}
          >
            Send
          </button>
        </div>
        <span className="muted" style={{ fontSize: 11.5 }}>
          Evidence-based ACOG/AAP/WHO/AASM guidance. Not a substitute for medical advice.
        </span>
      </form>
    </div>
  );
}
