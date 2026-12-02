import type {
  AppMode,
  AppState,
  BabyProfile,
  ContractionEntry,
  CueModeId,
  FamilySyncConfig,
  FeedingPlan,
  FoodLogStatus,
  GrowthEntry,
  LogEntry,
  TrimesterTask
} from '../types';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DEVICE_ID_KEY = 'nurturerhythm_device_id';
const RELAY_ORIGIN = 'https://ntfy.sh';

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return `dev-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function normalizeRoomCode(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length <= 4) return clean;
  return `${clean.slice(0, 4)}-${clean.slice(4, 8)}`;
}

export function generateFamilyCode(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('');
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}`;
}

export function buildFamilyInviteUrl(roomCode: string): string {
  const code = normalizeRoomCode(roomCode);
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  url.hash = '';
  return url.toString();
}

export interface SyncedFamilySnapshot {
  v: 1;
  senderId: string;
  senderName: string;
  updatedAt: number;
  mode: AppMode;
  postbirth: {
    baby: BabyProfile;
    cueMode: CueModeId;
    wetDiapers: number;
    dirtyDiapers: number;
    logs: LogEntry[];
    activeNapStartMs: number | null;
    activeNapAccumulatedSec: number;
    activeNapPaused: boolean;
    triedFoods: Record<string, FoodLogStatus>;
    isSampleData: boolean;
    growth?: GrowthEntry[];
    vaccinesGiven?: Record<string, string>;
    visitsDone?: Record<string, string>;
  };
  pregnancy: {
    babyNickname: string;
    currentWeek: number;
    dueDate?: string | null;
    feedingPlan: FeedingPlan;
    doneTaskIds: string[];
    customTasks: TrimesterTask[];
    doneBagIds: string[];
    kicks: number[];
    contractions: ContractionEntry[];
    activeContractionStartMs: number | null;
  };
}

export function extractSnapshot(state: AppState, updatedAt = Date.now()): SyncedFamilySnapshot {
  return {
    v: 1,
    senderId: getDeviceId(),
    senderName: state.parentName || 'Family',
    updatedAt,
    mode: state.mode,
    postbirth: {
      baby: state.postbirth.baby,
      cueMode: state.postbirth.cueMode,
      wetDiapers: state.postbirth.wetDiapers,
      dirtyDiapers: state.postbirth.dirtyDiapers,
      logs: state.postbirth.logs.slice(-35),
      activeNapStartMs: state.postbirth.activeNapStartMs,
      activeNapAccumulatedSec: state.postbirth.activeNapAccumulatedSec,
      activeNapPaused: state.postbirth.activeNapPaused,
      triedFoods: state.postbirth.triedFoods || {},
      isSampleData: Boolean(state.postbirth.isSampleData),
      growth: (state.postbirth.growth || []).slice(-60),
      vaccinesGiven: state.postbirth.vaccinesGiven || {},
      visitsDone: state.postbirth.visitsDone || {}
    },
    pregnancy: {
      babyNickname: state.pregnancy.babyNickname,
      currentWeek: state.pregnancy.currentWeek,
      dueDate: state.pregnancy.dueDate ?? null,
      feedingPlan: state.pregnancy.feedingPlan,
      doneTaskIds: state.pregnancy.tasks.filter(t => t.done).map(t => t.id),
      customTasks: state.pregnancy.tasks.filter(t => t.id.startsWith('custom-')).slice(-15),
      doneBagIds: state.pregnancy.hospitalBag.filter(i => i.done).map(i => i.id),
      kicks: state.pregnancy.kicks.slice(-30),
      contractions: state.pregnancy.contractions.slice(-20),
      activeContractionStartMs: state.pregnancy.activeContractionStartMs
    }
  };
}

export function getSyncStateFingerprint(state: AppState): string {
  return JSON.stringify({
    mode: state.mode,
    pb: {
      baby: state.postbirth.baby,
      cueMode: state.postbirth.cueMode,
      wet: state.postbirth.wetDiapers,
      dirty: state.postbirth.dirtyDiapers,
      logs: state.postbirth.logs.slice(-35),
      napStart: state.postbirth.activeNapStartMs,
      napAcc: state.postbirth.activeNapAccumulatedSec,
      napPaused: state.postbirth.activeNapPaused,
      foods: state.postbirth.triedFoods,
      sample: Boolean(state.postbirth.isSampleData),
      growth: (state.postbirth.growth || []).slice(-60),
      vax: state.postbirth.vaccinesGiven || {},
      visits: state.postbirth.visitsDone || {}
    },
    preg: {
      nick: state.pregnancy.babyNickname,
      wk: state.pregnancy.currentWeek,
      due: state.pregnancy.dueDate ?? null,
      fp: state.pregnancy.feedingPlan,
      doneTasks: state.pregnancy.tasks.filter(t => t.done).map(t => t.id),
      customTasks: state.pregnancy.tasks.filter(t => t.id.startsWith('custom-')).slice(-15),
      doneBag: state.pregnancy.hospitalBag.filter(i => i.done).map(i => i.id),
      kicks: state.pregnancy.kicks.slice(-30),
      contractions: state.pregnancy.contractions.slice(-20),
      activeCon: state.pregnancy.activeContractionStartMs
    }
  });
}

export function mergeSnapshotIntoState(prev: AppState, snap: SyncedFamilySnapshot): AppState {
  const doneTaskSet = new Set(snap.pregnancy.doneTaskIds);
  const doneBagSet = new Set(snap.pregnancy.doneBagIds);
  const baseTasks = prev.pregnancy.tasks
    .filter(t => !t.id.startsWith('custom-'))
    .map(t => ({ ...t, done: doneTaskSet.has(t.id) }));
  const customTasks = (snap.pregnancy.customTasks || []).map(t => ({
    ...t,
    done: doneTaskSet.has(t.id) || t.done
  }));

  return {
    ...prev,
    hasOnboarded: true,
    updatedAt: snap.updatedAt,
    mode: snap.mode,
    postbirth: {
      ...prev.postbirth,
      baby: snap.postbirth.baby,
      cueMode: snap.postbirth.cueMode,
      wetDiapers: snap.postbirth.wetDiapers,
      dirtyDiapers: snap.postbirth.dirtyDiapers,
      logs: snap.postbirth.logs,
      activeNapStartMs: snap.postbirth.activeNapStartMs,
      activeNapAccumulatedSec: snap.postbirth.activeNapAccumulatedSec,
      activeNapPaused: snap.postbirth.activeNapPaused,
      triedFoods: snap.postbirth.triedFoods || {},
      isSampleData: snap.postbirth.isSampleData,
      growth: snap.postbirth.growth ?? prev.postbirth.growth ?? [],
      vaccinesGiven: snap.postbirth.vaccinesGiven ?? prev.postbirth.vaccinesGiven ?? {},
      visitsDone: snap.postbirth.visitsDone ?? prev.postbirth.visitsDone ?? {}
    },
    pregnancy: {
      ...prev.pregnancy,
      babyNickname: snap.pregnancy.babyNickname,
      currentWeek: snap.pregnancy.currentWeek,
      dueDate: snap.pregnancy.dueDate ?? prev.pregnancy.dueDate ?? null,
      feedingPlan: snap.pregnancy.feedingPlan,
      tasks: [...baseTasks, ...customTasks],
      hospitalBag: prev.pregnancy.hospitalBag.map(i => ({ ...i, done: doneBagSet.has(i.id) })),
      kicks: snap.pregnancy.kicks || [],
      contractions: snap.pregnancy.contractions || [],
      activeContractionStartMs: snap.pregnancy.activeContractionStartMs
    },
    familySync: prev.familySync
      ? {
          ...prev.familySync,
          lastSyncedAt: Date.now(),
          lastSyncedBy: snap.senderName
        }
      : prev.familySync
  };
}

// ==================== WEB CRYPTO E2EE (AES-GCM 256) ====================

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function deriveRoomTopic(roomCode: string): Promise<string> {
  const clean = normalizeRoomCode(roomCode).replace(/-/g, '');
  const enc = new TextEncoder().encode(`nurturerhythm-room-v1:${clean}`);
  const hash = await crypto.subtle.digest('SHA-256', enc);
  const hex = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
  return `nr_sync_${hex.slice(0, 28)}`;
}

async function deriveAesKey(roomCode: string): Promise<CryptoKey> {
  const clean = normalizeRoomCode(roomCode).replace(/-/g, '');
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`nurturerhythm-e2ee-key:${clean}`),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: new TextEncoder().encode('nurturerhythm-family-salt-v1'),
      iterations: 60_000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSnapshot(snap: SyncedFamilySnapshot, roomCode: string): Promise<string> {
  const key = await deriveAesKey(roomCode);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(snap));
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain);
  return `NR1.${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(cipherBuf))}`;
}

export async function decryptSnapshot(packet: string, roomCode: string): Promise<SyncedFamilySnapshot | null> {
  if (!packet || !packet.startsWith('NR1.')) return null;
  const parts = packet.trim().split('.');
  if (parts.length !== 3) return null;
  try {
    const key = await deriveAesKey(roomCode);
    const iv = base64ToBytes(parts[1]);
    const cipher = base64ToBytes(parts[2]);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      cipher as BufferSource
    );
    const parsed = JSON.parse(new TextDecoder().decode(plainBuf)) as SyncedFamilySnapshot;
    if (parsed?.v === 1 && parsed.postbirth && parsed.pregnancy) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

// ==================== NETWORK PUSH & CATCH-UP ====================

const ENV_SUPA_URL = ((import.meta.env.VITE_SUPABASE_URL as string | undefined) || '').trim();
const ENV_SUPA_KEY = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '').trim();

export function getDefaultSyncConfig(): FamilySyncConfig {
  return {
    enabled: false,
    roomCode: '',
    provider: ENV_SUPA_URL && ENV_SUPA_KEY ? 'supabase' : 'relay',
    supabaseUrl: ENV_SUPA_URL,
    supabaseAnonKey: ENV_SUPA_KEY,
    lastSyncedAt: null,
    lastSyncedBy: ''
  };
}

export async function publishFamilySnapshot(
  snap: SyncedFamilySnapshot,
  cfg: FamilySyncConfig
): Promise<boolean> {
  if (!cfg.enabled || !cfg.roomCode.trim()) return false;

  if (typeof BroadcastChannel !== 'undefined') {
    const bc = new BroadcastChannel(`nr_local_${normalizeRoomCode(cfg.roomCode)}`);
    bc.postMessage(snap);
    bc.close();
  }

  const encrypted = await encryptSnapshot(snap, cfg.roomCode);
  const topic = await deriveRoomTopic(cfg.roomCode);

  if (cfg.provider === 'supabase') {
    const url = (cfg.supabaseUrl || ENV_SUPA_URL).replace(/\/+$/, '');
    const key = (cfg.supabaseAnonKey || ENV_SUPA_KEY).trim();
    if (!url || !key) return false;
    const res = await fetch(`${url}/rest/v1/family_rooms?on_conflict=room_id`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: key,
        Authorization: `Bearer ${key}`,
        Prefer: 'resolution=merge-duplicates'
      },
      body: JSON.stringify({
        room_id: topic,
        payload: encrypted,
        updated_at: new Date(snap.updatedAt).toISOString()
      })
    });
    return res.ok;
  }

  const res = await fetch(`${RELAY_ORIGIN}/${topic}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: encrypted
  });
  return res.ok;
}

export async function fetchLatestFamilySnapshot(
  cfg: FamilySyncConfig
): Promise<SyncedFamilySnapshot | null> {
  if (!cfg.enabled || !cfg.roomCode.trim()) return null;
  const topic = await deriveRoomTopic(cfg.roomCode);

  if (cfg.provider === 'supabase') {
    const url = (cfg.supabaseUrl || ENV_SUPA_URL).replace(/\/+$/, '');
    const key = (cfg.supabaseAnonKey || ENV_SUPA_KEY).trim();
    if (!url || !key) return null;
    const res = await fetch(
      `${url}/rest/v1/family_rooms?room_id=eq.${encodeURIComponent(topic)}&select=payload&limit=1`,
      {
        cache: 'no-store',
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`
        }
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ payload?: string }>;
    if (!rows?.[0]?.payload) return null;
    return decryptSnapshot(rows[0].payload, cfg.roomCode);
  }

  const res = await fetch(`${RELAY_ORIGIN}/${topic}/json?poll=1&since=all`, { cache: 'no-store' });
  if (!res.ok) return null;
  const raw = await res.text();
  const lines = raw
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  let newest: SyncedFamilySnapshot | null = null;
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const evt = JSON.parse(lines[i]) as { event?: string; message?: string };
      if (evt.event === 'message' && evt.message?.startsWith('NR1.')) {
        const snap = await decryptSnapshot(evt.message, cfg.roomCode);
        if (snap && (!newest || snap.updatedAt > newest.updatedAt)) {
          newest = snap;
          break;
        }
      }
    } catch {
      // ignore non-JSON line
    }
  }
  return newest;
}

export async function subscribeFamilyStream(
  cfg: FamilySyncConfig,
  onSnapshot: (snap: SyncedFamilySnapshot) => void,
  onConnectionChange?: (connected: boolean) => void
): Promise<() => void> {
  if (!cfg.enabled || !cfg.roomCode.trim()) return () => {};
  let disposed = false;

  // 1. Same-browser BroadcastChannel for instant local tab sync
  let bc: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    bc = new BroadcastChannel(`nr_local_${normalizeRoomCode(cfg.roomCode)}`);
    bc.onmessage = ev => {
      if (!disposed && ev.data?.v === 1) {
        onSnapshot(ev.data as SyncedFamilySnapshot);
      }
    };
  }

  // 2. Supabase poll interval if custom Supabase DB is selected
  if (cfg.provider === 'supabase') {
    onConnectionChange?.(true);
    const pollId = window.setInterval(async () => {
      if (disposed) return;
      const latest = await fetchLatestFamilySnapshot(cfg);
      if (latest && !disposed) onSnapshot(latest);
    }, 5000);
    return () => {
      disposed = true;
      bc?.close();
      window.clearInterval(pollId);
    };
  }

  // 3. Real-time Server-Sent Events (SSE) stream on E2EE Relay
  const topic = await deriveRoomTopic(cfg.roomCode);
  const es = new EventSource(`${RELAY_ORIGIN}/${topic}/json?since=all`);

  es.onopen = () => {
    if (!disposed) onConnectionChange?.(true);
  };
  es.onerror = () => {
    if (!disposed) onConnectionChange?.(false);
  };
  es.onmessage = async ev => {
    if (disposed) return;
    try {
      const parsed = JSON.parse(ev.data) as { event?: string; message?: string };
      if (parsed.event === 'message' && parsed.message?.startsWith('NR1.')) {
        const snap = await decryptSnapshot(parsed.message, cfg.roomCode);
        if (snap && !disposed) {
          onSnapshot(snap);
        }
      }
    } catch {
      // keepalive / open frame
    }
  };

  return () => {
    disposed = true;
    bc?.close();
    es.close();
  };
}
