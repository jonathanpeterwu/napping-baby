import { useState } from 'react';
import {
  buildFamilyInviteUrl,
  generateFamilyCode,
  normalizeRoomCode
} from '../engine/familySync';
import type { FamilySyncConfig, SyncProvider } from '../types';

interface FamilySyncModalProps {
  babyName: string;
  syncConfig: FamilySyncConfig;
  isLiveConnected: boolean;
  onClose: () => void;
  onStartNewRoom: (code: string, provider: SyncProvider, supaUrl: string, supaKey: string) => Promise<void>;
  onJoinRoom: (code: string, provider: SyncProvider, supaUrl: string, supaKey: string) => Promise<boolean>;
  onSyncNow: () => Promise<void>;
  onDisconnect: () => void;
}

const SUPABASE_SQL = `create table if not exists public.family_rooms (
  room_id text primary key,
  payload text not null,
  updated_at timestamptz not null default now()
);
alter table public.family_rooms enable row level security;
create policy "Public E2EE rooms" on public.family_rooms
  for all using (true) with check (true);`;

export function FamilySyncModal({
  babyName,
  syncConfig,
  isLiveConnected,
  onClose,
  onStartNewRoom,
  onJoinRoom,
  onSyncNow,
  onDisconnect
}: FamilySyncModalProps) {
  const [joinInput, setJoinInput] = useState('');
  const [provider, setProvider] = useState<SyncProvider>(syncConfig.provider || 'relay');
  const [supaUrl, setSupaUrl] = useState(syncConfig.supabaseUrl || '');
  const [supaKey, setSupaKey] = useState(syncConfig.supabaseAnonKey || '');
  const [showAdvanced, setShowAdvanced] = useState(syncConfig.provider === 'supabase');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const handleCreate = async () => {
    setBusy(true);
    setFeedback('');
    const code = generateFamilyCode();
    await onStartNewRoom(code, provider, supaUrl.trim(), supaKey.trim());
    setBusy(false);
    setFeedback(`Created room ${code} — share this code or link with your iPad or partner!`);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = normalizeRoomCode(joinInput);
    if (clean.replace(/-/g, '').length < 6) {
      setFeedback('Enter your 8-character Family Code (for example, NR7K-9P4X).');
      return;
    }
    setBusy(true);
    setFeedback('');
    const pulled = await onJoinRoom(clean, provider, supaUrl.trim(), supaKey.trim());
    setBusy(false);
    setJoinInput('');
    setFeedback(
      pulled
        ? `Connected and synced ${babyName}'s latest logs!`
        : `Connected to ${clean} — ready to sync across devices.`
    );
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(syncConfig.roomCode);
      setFeedback('Copied Family Code to clipboard!');
    } catch {
      setFeedback(`Family Code: ${syncConfig.roomCode}`);
    }
  };

  const handleShareLink = async () => {
    const inviteUrl = buildFamilyInviteUrl(syncConfig.roomCode);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Join ${babyName} on NurtureRhythm`,
          text: `Tap to sync ${babyName}'s live naps, feeds, and diapers (Code: ${syncConfig.roomCode}):`,
          url: inviteUrl
        });
        return;
      } catch {
        // user canceled share sheet; fall back to copy
      }
    }
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setFeedback('Copied 1-tap invite link! AirDrop or text it to your other device.');
    } catch {
      setFeedback(inviteUrl);
    }
  };

  const lastSyncText = syncConfig.lastSyncedAt
    ? `${new Date(syncConfig.lastSyncedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${
        syncConfig.lastSyncedBy ? ` · ${syncConfig.lastSyncedBy}` : ''
      }`
    : 'Waiting for partner device';

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel stack-md">
        <div className="row-between">
          <div>
            <h2 className="card-title" style={{ fontSize: '1.2rem' }}>
              Family Sync · iPhone ↔ Nursery iPad
            </h2>
            <p className="muted">
              Start a nap on the Nursery iPad and end it from your phone. End-to-end encrypted (AES-256).
            </p>
          </div>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        {syncConfig.enabled && syncConfig.roomCode ? (
          <div className="stack-md">
            <div className="tile tile-diaper stack-md">
              <div className="row-between">
                <span style={{ fontSize: 12.5, fontWeight: 800 }}>
                  {isLiveConnected ? '● Live Family Sync Active' : '◌ Reconnecting Sync Stream…'}
                </span>
                <span style={{ fontSize: 12, opacity: 0.82 }}>{lastSyncText}</span>
              </div>

              <div
                className="tabular"
                style={{
                  fontSize: '1.75rem',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textAlign: 'center',
                  padding: '12px 16px',
                  borderRadius: 18,
                  background: 'var(--tile-icon-bg)'
                }}
              >
                {syncConfig.roomCode}
              </div>

              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-primary" onClick={handleShareLink}>
                  Share Invite Link (AirDrop / Text)
                </button>
                <button type="button" className="soft-pill" onClick={handleCopyCode}>
                  Copy Code
                </button>
                <button
                  type="button"
                  className="soft-pill"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    await onSyncNow();
                    setBusy(false);
                    setFeedback('Synced latest snapshot!');
                  }}
                >
                  Sync Now
                </button>
              </div>
            </div>

            {feedback && (
              <div className="muted" style={{ fontSize: 12.5, textAlign: 'center', color: 'var(--success)', fontWeight: 700 }}>
                {feedback}
              </div>
            )}

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-ghost"
                style={{ color: 'var(--error)' }}
                onClick={() => {
                  onDisconnect();
                  setFeedback('Disconnected from family room on this device.');
                }}
              >
                Disconnect Room
              </button>
              <button type="button" className="btn btn-primary" onClick={onClose}>
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="stack-md">
            {/* Option A: Create New Room */}
            <div className="tile tile-sleep stack-sm">
              <strong style={{ fontSize: 15 }}>1. Setting up your first device?</strong>
              <p style={{ fontSize: 13, opacity: 0.86 }}>
                Generate a private Family Code in one tap, then AirDrop or text the link to your iPad or partner.
              </p>
              <div style={{ paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={handleCreate}
                >
                  {busy ? 'Creating…' : 'Create Family Sync Code'}
                </button>
              </div>
            </div>

            {/* Option B: Join Existing Room */}
            <form className="tile-card card-pad stack-md" style={{ background: 'var(--surface-subtle)', boxShadow: 'none' }} onSubmit={handleJoin}>
              <div className="field">
                <label htmlFor="join-family-code">2. Have a code from your partner or iPad?</label>
                <input
                  id="join-family-code"
                  className="input tabular"
                  placeholder="e.g., NR7K-9P4X"
                  maxLength={12}
                  value={joinInput}
                  onChange={e => setJoinInput(normalizeRoomCode(e.target.value))}
                />
              </div>
              <button type="submit" className="btn" style={{ background: 'var(--surface)', alignSelf: 'flex-start' }} disabled={busy}>
                {busy ? 'Connecting…' : 'Join Family Room →'}
              </button>
            </form>

            {/* Optional Advanced Supabase Backend */}
            <div>
              <button type="button" className="btn-link" onClick={() => setShowAdvanced(s => !s)}>
                {showAdvanced ? 'Hide cloud backend options ↑' : 'Advanced: Use custom Supabase Postgres DB ↓'}
              </button>

              {showAdvanced && (
                <div className="stack-md" style={{ marginTop: 12 }}>
                  <div className="field">
                    <label htmlFor="sync-provider-sel">Sync Transport</label>
                    <select
                      id="sync-provider-sel"
                      className="select"
                      value={provider}
                      onChange={e => setProvider(e.target.value as SyncProvider)}
                    >
                      <option value="relay">Instant E2EE Relay (Zero Setup — Recommended)</option>
                      <option value="supabase">Custom Supabase Project (Permanent Postgres)</option>
                    </select>
                  </div>

                  {provider === 'supabase' && (
                    <>
                      <div className="field">
                        <label htmlFor="supa-url-in">Supabase Project URL</label>
                        <input
                          id="supa-url-in"
                          className="input"
                          type="url"
                          placeholder="https://xyzcompany.supabase.co"
                          value={supaUrl}
                          onChange={e => setSupaUrl(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="supa-key-in">Supabase Publishable / Anon Key</label>
                        <input
                          id="supa-key-in"
                          className="input"
                          type="password"
                          placeholder="eyJhbGciOi..."
                          value={supaKey}
                          onChange={e => setSupaKey(e.target.value)}
                        />
                      </div>
                      <div className="stack-sm">
                        <div className="row-between">
                          <span className="muted" style={{ fontSize: 12 }}>Run once in Supabase SQL Editor:</span>
                          <button
                            type="button"
                            className="btn-link"
                            onClick={() => {
                              void navigator.clipboard.writeText(SUPABASE_SQL);
                              setFeedback('Copied Supabase SQL!');
                            }}
                          >
                            Copy SQL
                          </button>
                        </div>
                        <pre className="summary-pre" style={{ fontSize: 11.5, padding: 12 }}>
                          {SUPABASE_SQL}
                        </pre>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {feedback && (
              <div className="muted" style={{ fontSize: 12.5, color: 'var(--primary)', fontWeight: 700 }}>
                {feedback}
              </div>
            )}

            <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={onClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
