import { useEffect, useRef, useState } from 'react';
import { AIChatPanel } from './components/AIChatPanel';
import { FamilySyncModal } from './components/FamilySyncModal';
import { Header } from './components/Header';
import { HealthPanel } from './components/HealthPanel';
import { MobileBottomNav } from './components/MobileBottomNav';
import { DevToolsModal, type DevAction } from './components/DevToolsModal';
import { ActionModal, ProfileModal, SummaryModal } from './components/Modals';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PostBirthSide } from './components/PostBirthSide';
import { PregnancySide } from './components/PregnancySide';
import { PricingModal } from './components/PricingModal';
import { DEFAULT_HOSPITAL_BAG, DEFAULT_TRIMESTER_TASKS, getTrimesterForWeek } from './data/pregnancyData';
import { askAdvisor, getDefaultLLMConfig } from './engine/aiAdvisor';
import {
  extractSnapshot,
  fetchLatestFamilySnapshot,
  getDefaultSyncConfig,
  getDeviceId,
  getSyncStateFingerprint,
  mergeSnapshotIntoState,
  normalizeRoomCode,
  publishFamilySnapshot,
  subscribeFamilyStream
} from './engine/familySync';
import {
  SANDBOX_STORAGE_KEY,
  clearSandboxStorage,
  readDevMode,
  readSandboxMode,
  writeDevMode,
  writeSandboxMode
} from './engine/devMode';
import {
  isNativeApp,
  scheduleNapReminder,
  sendTestNotification,
  syncNativeStatusBar,
  triggerHaptic
} from './engine/nativeBridge';
import { buildReportHtml, printReport } from './utils/visitReport';
import { buildSampleLogs, buildVisitSummary, computePostBirthPlan, formatClock } from './engine/scheduleEngine';
import {
  endNapLiveActivity,
  isWidgetPlatform,
  publishWidgetSnapshot,
  resetWidgetDedupe,
  startNapLiveActivity,
  updateNapLiveActivity,
  type WidgetSnapshot
} from './engine/widgetBridge';
import {
  computeDueDateFromWeek,
  computeLiveBabyAge,
  computeLiveGestation,
  toLocalDateInput
} from './utils/gestationCalendar';
import type {
  AppMode,
  AppState,
  BabyProfile,
  ChatAction,
  CueModeId,
  LogEntry,
  LogEventType,
  PostBirthSubTab,
  PregnancySubTab,
  ScheduleItem,
  SyncProvider
} from './types';

const STORAGE_KEY = 'nurturerhythm_mobile_v3';

const DEFAULT_TRIED_FOODS = {
  avocado: { tried: true, reaction: 'none' as const },
  oats: { tried: true, reaction: 'none' as const },
  egg: { tried: true, reaction: 'none' as const }
};

function getCurrentLocalMins(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

function buildFreshDayLogs(baby: BabyProfile, nowMins: number): LogEntry[] {
  if (nowMins >= baby.wakeTimeMins) {
    return [
      {
        id: `log-wake-${Date.now()}`,
        type: 'wake',
        startMins: baby.wakeTimeMins,
        endMins: baby.wakeTimeMins,
        detail: 'Morning wake-up'
      }
    ];
  }
  return [];
}

function createInitialState(): AppState {
  const liveNow = getCurrentLocalMins();
  const baby: BabyProfile = {
    name: 'Maya',
    months: 6,
    weeks: 1,
    preemieWeeks: 0,
    feedingType: 'combo',
    startedSolids: true,
    wakeTimeMins: 420
  };

  return {
    hasOnboarded: false,
    updatedAt: Date.now(),
    parentName: 'Mama',
    babyPhoto: null,
    theme: 'light',
    mode: 'postbirth',
    pregnancyTab: 'roadmap',
    postBirthTab: 'plan',
    selectedTrimester: 2,
    pregnancy: {
      babyNickname: 'Baby Maya',
      currentWeek: 24,
      dueDate: computeDueDateFromWeek(24),
      feedingPlan: 'combo',
      tasks: DEFAULT_TRIMESTER_TASKS.map(t => ({ ...t })),
      hospitalBag: DEFAULT_HOSPITAL_BAG.map(i => ({ ...i })),
      kicks: [],
      contractions: [],
      activeContractionStartMs: null
    },
    postbirth: {
      baby,
      nowMins: liveNow,
      liveClock: true,
      isSampleData: true,
      cueMode: 'normal',
      wetDiapers: 3,
      dirtyDiapers: 1,
      logs: buildSampleLogs(baby, Math.max(liveNow, 675)),
      activeNapStartMs: null,
      activeNapAccumulatedSec: 0,
      activeNapPaused: false,
      triedFoods: { ...DEFAULT_TRIED_FOODS }
    },
    messages: [
      {
        id: 'm-welcome',
        role: 'assistant',
        time: 'Now',
        text: `Hi **Mama**! Ask anything about **Maya's** naps, feeds, AAP safe sleep, or early allergens — or type *"Start nap timer"* or *"Log 5 oz bottle now"*.`,
        actions: [{ label: 'Visit Pregnancy Mode', type: 'switch_mode', value: 'pregnancy' }]
      }
    ],
    llmConfig: getDefaultLLMConfig(),
    familySync: getDefaultSyncConfig()
  };
}

function loadInitialState(storageKey?: string): AppState {
  const key = storageKey ?? (readSandboxMode() ? SANDBOX_STORAGE_KEY : STORAGE_KEY);
  const defaultLLM = getDefaultLLMConfig();
  const defaultSync = getDefaultSyncConfig();
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      const savedLLM = parsed.llmConfig || defaultLLM;
      const useLiveClock = parsed.postbirth.liveClock ?? true;
      const looksLikeSample =
        parsed.postbirth.isSampleData ??
        (parsed.postbirth.logs.length > 1 && parsed.postbirth.logs.every(l => /^log-\d{1,2}$/.test(l.id)));

      return syncLiveCalendar({
        ...parsed,
        updatedAt: parsed.updatedAt || Date.now(),
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        hasOnboarded: parsed.hasOnboarded ?? true,
        parentName: parsed.parentName || 'Mama',
        babyPhoto: parsed.babyPhoto ?? null,
        llmConfig:
          savedLLM.provider === 'builtin' && defaultLLM.provider === 'hosted'
            ? defaultLLM
            : savedLLM,
        familySync: parsed.familySync
          ? { ...defaultSync, ...parsed.familySync }
          : defaultSync,
        pregnancy: {
          ...parsed.pregnancy,
          dueDate: parsed.pregnancy.dueDate ?? null
        },
        postbirth: {
          ...parsed.postbirth,
          liveClock: useLiveClock,
          nowMins: useLiveClock ? getCurrentLocalMins() : parsed.postbirth.nowMins,
          isSampleData: looksLikeSample,
          activeNapStartMs: parsed.postbirth.activeNapStartMs ?? null,
          activeNapAccumulatedSec: parsed.postbirth.activeNapAccumulatedSec ?? 0,
          activeNapPaused: parsed.postbirth.activeNapPaused ?? false,
          triedFoods: parsed.postbirth.triedFoods ?? { ...DEFAULT_TRIED_FOODS }
        }
      });
    }
  } catch {
    // ignore storage restriction
  }
  return createInitialState();
}

/**
 * Keeps pregnancy week (from exact EDD) and baby age (from exact birth date)
 * in step with the real calendar. Returns the same object when nothing changed.
 */
function syncLiveCalendar(s: AppState): AppState {
  let next = s;
  if (s.pregnancy.dueDate) {
    const g = computeLiveGestation(s.pregnancy.dueDate, s.pregnancy.currentWeek);
    if (g.week !== s.pregnancy.currentWeek) {
      next = {
        ...next,
        selectedTrimester: s.mode === 'pregnancy' ? g.trimester : next.selectedTrimester,
        pregnancy: { ...next.pregnancy, currentWeek: g.week }
      };
    }
  }
  const baby = s.postbirth.baby;
  if (baby.birthDate) {
    const age = computeLiveBabyAge(baby.birthDate, baby.dueDate);
    if (age) {
      const preemie = age.autoPreemieWeeks ?? baby.preemieWeeks;
      if (age.months !== baby.months || age.weeks !== baby.weeks || preemie !== baby.preemieWeeks) {
        next = {
          ...next,
          postbirth: {
            ...next.postbirth,
            baby: { ...baby, months: age.months, weeks: age.weeks, preemieWeeks: preemie }
          }
        };
      }
    }
  }
  return next;
}

type WidgetSnapshotDraft =
  | { mode: 'pregnancy'; babyName: string; pregnancyLabel: string; pregnancyCountdown: string; pregnancyProgressPct: number }
  | {
      mode: 'postbirth';
      babyName: string;
      nextNapMins: number;
      nextNapLabel: string;
      lastFeedMins: number | null;
      napActiveSinceMs: number | null;
    };

/** Converts the render-safe widget draft (minutes since midnight) into the native payload (epoch ms). */
function widgetPayloadFromKey(key: string): WidgetSnapshot {
  const snap = JSON.parse(key) as WidgetSnapshotDraft;
  if (snap.mode === 'pregnancy') return { ...snap, updatedAtMs: Date.now() };
  const midnight = new Date();
  midnight.setHours(0, 0, 0, 0);
  const toMs = (mins: number) => midnight.getTime() + mins * 60_000;
  return {
    mode: 'postbirth',
    babyName: snap.babyName,
    nextNapAtMs: toMs(snap.nextNapMins),
    nextNapLabel: snap.nextNapLabel,
    lastFeedAtMs: snap.lastFeedMins === null ? null : toMs(snap.lastFeedMins),
    napActiveSinceMs: snap.napActiveSinceMs,
    updatedAtMs: Date.now()
  };
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [profileOpen, setProfileOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncConnected, setSyncConnected] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const [defaultLogType, setDefaultLogType] = useState<LogEventType>('feed');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [deferredInstall, setDeferredInstall] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(checkIsStandalone);
  const [devMode, setDevMode] = useState<boolean>(readDevMode);
  const [sandboxMode, setSandboxMode] = useState<boolean>(readSandboxMode);
  const [devOpen, setDevOpen] = useState(false);

  const isApplyingRemoteRef = useRef(false);
  const lastPublishedFingerprintRef = useRef<string>('');
  const latestAppliedTimestampRef = useRef<number>(state.updatedAt || 0);

  // Sync theme attribute & fullscreen PWA status bar color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'dark' ? '#191514' : '#fbf8f3');
    }
    void syncNativeStatusBar(state.theme);
  }, [state.theme]);

  // PWA install prompt listener
  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredInstall(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredInstall(null);
      setIsStandalone(true);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  // #2: Live Local Wall Clock — keep nowMins synced to device clock every 15s & on wake
  useEffect(() => {
    if (state.postbirth.liveClock === false) return;

    const syncClock = () => {
      const current = getCurrentLocalMins();
      setState(s => {
        if (s.postbirth.liveClock === false || s.postbirth.nowMins === current) return s;
        return {
          ...s,
          postbirth: { ...s.postbirth, nowMins: current }
        };
      });
    };

    syncClock();
    const timerId = window.setInterval(syncClock, 15_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncClock();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [state.postbirth.liveClock]);

  // Live calendar — roll pregnancy week (from EDD) & baby age (from birth date) over at midnight / on wake
  useEffect(() => {
    const tick = () => setState(syncLiveCalendar);
    const timerId = window.setInterval(tick, 60_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // #6: iOS Home/Lock Screen widgets — publish a compact snapshot (deduped inside the bridge)
  const widgetSnapshot = ((): WidgetSnapshotDraft => {
    if (state.mode === 'pregnancy') {
      const g = computeLiveGestation(state.pregnancy.dueDate, state.pregnancy.currentWeek);
      return {
        mode: 'pregnancy' as const,
        babyName: state.pregnancy.babyNickname,
        pregnancyLabel: g.shortLabel,
        pregnancyCountdown: g.countdownLabel,
        pregnancyProgressPct: g.progressPct
      };
    }
    const pb = state.postbirth;
    const plan = computePostBirthPlan(pb);
    const lastFeed = [...pb.logs].reverse().find(l => l.type === 'feed');
    return {
      mode: 'postbirth' as const,
      babyName: pb.baby.name,
      nextNapMins: plan.nextSleep.startMins,
      nextNapLabel: formatClock(plan.nextSleep.startMins),
      lastFeedMins: lastFeed ? lastFeed.startMins : null,
      napActiveSinceMs:
        pb.activeNapStartMs !== null && !pb.activeNapPaused
          ? pb.activeNapStartMs - (pb.activeNapAccumulatedSec || 0) * 1000
          : null
    };
  })();
  const widgetKey = JSON.stringify(widgetSnapshot);

  useEffect(() => {
    void publishWidgetSnapshot(widgetPayloadFromKey(widgetKey));
  }, [widgetKey]);

  // #6: Nap-timer Live Activity (Lock Screen + Dynamic Island)
  const napStartMs = state.postbirth.activeNapStartMs;
  const napAccSec = state.postbirth.activeNapAccumulatedSec || 0;
  const napPaused = state.postbirth.activeNapPaused;
  const napBabyName = state.postbirth.baby.name;
  const napTargetMins = (() => {
    const next = computePostBirthPlan(state.postbirth).nextSleep;
    const d = next.endMins - next.startMins;
    return d >= 20 && d <= 180 ? d : 60;
  })();
  const liveActivityOnRef = useRef(false);
  useEffect(() => {
    const active = napStartMs !== null || napAccSec > 0;
    if (!active) {
      if (liveActivityOnRef.current) {
        liveActivityOnRef.current = false;
        void endNapLiveActivity();
      }
      return;
    }
    const effectiveStart = napStartMs !== null ? napStartMs - napAccSec * 1000 : Date.now() - napAccSec * 1000;
    const targetEndMs = effectiveStart + napTargetMins * 60_000;
    if (!liveActivityOnRef.current) {
      liveActivityOnRef.current = true;
      void startNapLiveActivity({ babyName: napBabyName, startedAtMs: effectiveStart, targetEndMs });
    } else {
      void updateNapLiveActivity({ paused: napPaused, startedAtMs: effectiveStart, targetEndMs });
    }
  }, [napStartMs, napAccSec, napPaused, napBabyName, napTargetMins]);

  // Persist state locally (isolated in sandbox storage when Sandbox Mode is active)
  useEffect(() => {
    try {
      localStorage.setItem(sandboxMode ? SANDBOX_STORAGE_KEY : STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota/sandbox error
    }
  }, [state, sandboxMode]);

  // #3: Auto-join Family Sync room if opened via ?room=XXXX-XXXX invite link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const invitedRoom = params.get('room');
    if (!invitedRoom) return;

    const cleanCode = normalizeRoomCode(invitedRoom);
    params.delete('room');
    const cleanSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    if (cleanCode.replace(/-/g, '').length >= 6) {
      void (async () => {
        const cfg = {
          ...(state.familySync || getDefaultSyncConfig()),
          enabled: true,
          roomCode: cleanCode
        };
        const latest = await fetchLatestFamilySnapshot(cfg);
        isApplyingRemoteRef.current = true;
        setState(prev => {
          const withSync: AppState = { ...prev, hasOnboarded: true, familySync: cfg };
          if (latest) {
            latestAppliedTimestampRef.current = latest.updatedAt;
            const merged = mergeSnapshotIntoState(withSync, latest);
            lastPublishedFingerprintRef.current = getSyncStateFingerprint(merged);
            return merged;
          }
          return withSync;
        });
        window.setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 120);
        setSyncOpen(true);
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // #3: Subscribe to real-time E2EE Family Sync stream & wake catch-up
  const syncEnabledFlag = Boolean(state.familySync?.enabled);
  const syncRoomCode = (state.familySync?.roomCode || '').trim();
  const syncProvider = state.familySync?.provider || 'relay';
  const syncSupaUrl = state.familySync?.supabaseUrl || '';
  const syncSupaKey = state.familySync?.supabaseAnonKey || '';

  useEffect(() => {
    if (!syncEnabledFlag || !syncRoomCode) {
      return;
    }

    const streamCfg = {
      enabled: true,
      roomCode: syncRoomCode,
      provider: syncProvider,
      supabaseUrl: syncSupaUrl,
      supabaseAnonKey: syncSupaKey
    };

    let cleanup: (() => void) | null = null;
    let active = true;
    const myDeviceId = getDeviceId();

    const applyIncoming = (snap: ReturnType<typeof extractSnapshot>) => {
      if (!active) return;
      if (snap.senderId === myDeviceId) return;
      if (snap.updatedAt <= latestAppliedTimestampRef.current) return;

      latestAppliedTimestampRef.current = snap.updatedAt;
      isApplyingRemoteRef.current = true;
      setState(prev => {
        const merged = mergeSnapshotIntoState(prev, snap);
        lastPublishedFingerprintRef.current = getSyncStateFingerprint(merged);
        return merged;
      });
      window.setTimeout(() => {
        isApplyingRemoteRef.current = false;
      }, 120);
    };

    void subscribeFamilyStream(streamCfg, applyIncoming, connected => {
      if (active) setSyncConnected(connected);
    }).then(unsub => {
      if (active) cleanup = unsub;
      else unsub();
    });

    const onWakeCatchUp = () => {
      if (document.visibilityState === 'visible') {
        void fetchLatestFamilySnapshot(streamCfg).then(snap => {
          if (snap) applyIncoming(snap);
        });
      }
    };
    document.addEventListener('visibilitychange', onWakeCatchUp);

    return () => {
      active = false;
      cleanup?.();
      document.removeEventListener('visibilitychange', onWakeCatchUp);
    };
  }, [syncEnabledFlag, syncRoomCode, syncProvider, syncSupaUrl, syncSupaKey]);

  // #3: Debounced push when shared family state changes locally
  const syncFingerprint = getSyncStateFingerprint(state);
  useEffect(() => {
    const cfg = state.familySync;
    if (!cfg?.enabled || !cfg.roomCode.trim()) return;
    if (isApplyingRemoteRef.current) return;
    if (syncFingerprint === lastPublishedFingerprintRef.current) return;

    const timer = window.setTimeout(async () => {
      const nowTs = Date.now();
      latestAppliedTimestampRef.current = Math.max(latestAppliedTimestampRef.current, nowTs);
      lastPublishedFingerprintRef.current = syncFingerprint;
      const snap = extractSnapshot(state, nowTs);
      const ok = await publishFamilySnapshot(snap, cfg);
      if (ok) {
        setState(prev =>
          prev.familySync
            ? {
                ...prev,
                updatedAt: nowTs,
                familySync: {
                  ...prev.familySync,
                  lastSyncedAt: nowTs,
                  lastSyncedBy: prev.parentName
                }
              }
            : prev
        );
      }
    }, 650);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncFingerprint, state.familySync?.enabled, state.familySync?.roomCode]);

  const setMode = (mode: AppMode) =>
    setState(s => ({
      ...s,
      mode,
      pregnancyTab: mode === 'pregnancy' ? 'roadmap' : s.pregnancyTab,
      postBirthTab: mode === 'postbirth' ? 'plan' : s.postBirthTab
    }));

  const handleStopAndSaveNap = () => {
    setState(s => {
      const pb = s.postbirth;
      const addSec =
        !pb.activeNapPaused && pb.activeNapStartMs !== null
          ? Math.max(0, Math.floor((Date.now() - pb.activeNapStartMs) / 1000))
          : 0;
      const totalMins = Math.max(1, Math.round((pb.activeNapAccumulatedSec + addSec) / 60));
      const useLive = pb.liveClock !== false;
      const endM = useLive ? getCurrentLocalMins() : Math.min(1439, pb.nowMins + totalMins);
      const startM = useLive ? Math.max(0, endM - totalMins) : pb.nowMins;

      return {
        ...s,
        postbirth: {
          ...pb,
          isSampleData: false,
          nowMins: endM,
          activeNapStartMs: null,
          activeNapAccumulatedSec: 0,
          activeNapPaused: false,
          logs: [
            ...pb.logs.filter(l => !pb.isSampleData || l.type === 'wake'),
            {
              id: `log-nap-${Date.now()}`,
              type: 'nap' as const,
              startMins: startM,
              endMins: endM,
              detail: `${totalMins}m nap`
            }
          ].sort((a, b) => a.startMins - b.startMins)
        }
      };
    });
  };

  const handleStartFreshDay = () => {
    void triggerHaptic('light');
    setState(s => {
      const nowM = s.postbirth.liveClock !== false ? getCurrentLocalMins() : s.postbirth.nowMins;
      return {
        ...s,
        postbirth: {
          ...s.postbirth,
          nowMins: nowM,
          isSampleData: false,
          cueMode: 'normal',
          wetDiapers: 0,
          dirtyDiapers: 0,
          activeNapStartMs: null,
          activeNapAccumulatedSec: 0,
          activeNapPaused: false,
          logs: buildFreshDayLogs(s.postbirth.baby, nowM)
        }
      };
    });
  };

  const handleSendChat = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    const tStamp =
      state.mode === 'pregnancy'
        ? computeLiveGestation(state.pregnancy.dueDate, state.pregnancy.currentWeek).shortLabel
        : formatClock(state.postbirth.nowMins);

    const userMsg = { id: `u-${Date.now()}`, role: 'user' as const, time: tStamp, text };
    const snapshot: AppState = {
      ...state,
      pregnancyTab: state.mode === 'pregnancy' ? 'chat' : state.pregnancyTab,
      postBirthTab: state.mode === 'postbirth' ? 'chat' : state.postBirthTab,
      messages: [...state.messages, userMsg]
    };
    setState(snapshot);
    setIsSending(true);

    const result = await askAdvisor(text, snapshot);
    const aiMsg = {
      id: `a-${Date.now() + 1}`,
      role: 'assistant' as const,
      time: tStamp,
      text: result.text,
      actions: result.actions
    };

    setState(prev => {
      let next: AppState = { ...prev, messages: [...prev.messages, aiMsg] };
      if (result.mutation?.addTask) {
        next = {
          ...next,
          selectedTrimester: result.mutation.addTask.trimester,
          pregnancy: {
            ...next.pregnancy,
            tasks: [...next.pregnancy.tasks, result.mutation.addTask]
          }
        };
      }
      if (result.mutation?.logKick) {
        next = {
          ...next,
          pregnancy: { ...next.pregnancy, kicks: [...next.pregnancy.kicks, Date.now()] }
        };
      }
      if (result.mutation?.addLog) {
        const baseLogs = next.postbirth.isSampleData
          ? next.postbirth.logs.filter(l => l.type === 'wake')
          : next.postbirth.logs;
        next = {
          ...next,
          postbirth: {
            ...next.postbirth,
            isSampleData: false,
            logs: [...baseLogs, result.mutation.addLog].sort((a, b) => a.startMins - b.startMins)
          }
        };
      }
      if (result.mutation?.incDiaper) {
        const baseWet = next.postbirth.isSampleData ? 0 : next.postbirth.wetDiapers;
        const baseDirty = next.postbirth.isSampleData ? 0 : next.postbirth.dirtyDiapers;
        next = {
          ...next,
          postbirth: {
            ...next.postbirth,
            isSampleData: false,
            wetDiapers: baseWet + (result.mutation.incDiaper === 'wet' ? 1 : 0),
            dirtyDiapers: baseDirty + (result.mutation.incDiaper === 'dirty' ? 1 : 0)
          }
        };
      }
      if (result.mutation?.napTimer === 'start') {
        next = {
          ...next,
          postbirth: {
            ...next.postbirth,
            activeNapStartMs: Date.now(),
            activeNapAccumulatedSec: 0,
            activeNapPaused: false
          }
        };
      } else if (result.mutation?.napTimer === 'stop') {
        const pb = next.postbirth;
        const extraSec =
          !pb.activeNapPaused && pb.activeNapStartMs !== null
            ? Math.max(0, Math.floor((Date.now() - pb.activeNapStartMs) / 1000))
            : 0;
        const totalMins = Math.max(1, Math.round((pb.activeNapAccumulatedSec + extraSec) / 60));
        const useLive = pb.liveClock !== false;
        const endM = useLive ? getCurrentLocalMins() : Math.min(1439, pb.nowMins + totalMins);
        const startM = useLive ? Math.max(0, endM - totalMins) : pb.nowMins;

        next = {
          ...next,
          postbirth: {
            ...pb,
            isSampleData: false,
            nowMins: endM,
            activeNapStartMs: null,
            activeNapAccumulatedSec: 0,
            activeNapPaused: false,
            logs: [
              ...pb.logs.filter(l => !pb.isSampleData || l.type === 'wake'),
              {
                id: `log-nap-${Date.now()}`,
                type: 'nap' as const,
                startMins: startM,
                endMins: endM,
                detail: `${totalMins}m nap`
              }
            ].sort((a, b) => a.startMins - b.startMins)
          }
        };
      }
      return next;
    });
    setIsSending(false);
  };

  const handleChatAction = (action: ChatAction) => {
    if (action.type === 'switch_mode') {
      setMode(action.value as AppMode);
    } else if (action.type === 'set_subtab') {
      setState(s =>
        s.mode === 'pregnancy'
          ? { ...s, pregnancyTab: action.value as PregnancySubTab }
          : { ...s, postBirthTab: action.value as PostBirthSubTab }
      );
    } else if (action.type === 'set_cue') {
      setState(s => ({ ...s, postbirth: { ...s.postbirth, cueMode: action.value as CueModeId } }));
    }
  };

  const handleBabyArrived = () => {
    setState(s => {
      const cleanName = s.pregnancy.babyNickname.replace(/^Baby\s+/i, '').trim() || 'Baby';
      const carriedFeeding =
        s.pregnancy.feedingPlan === 'undecided' ? s.postbirth.baby.feedingType : s.pregnancy.feedingPlan;
      const nowM = getCurrentLocalMins();
      const birthDate = toLocalDateInput(new Date());
      const dueDate = s.pregnancy.dueDate ?? null;
      const age = computeLiveBabyAge(birthDate, dueDate);
      const updatedBaby = {
        ...s.postbirth.baby,
        name: cleanName,
        feedingType: carriedFeeding,
        birthDate,
        dueDate,
        months: 0,
        weeks: 0,
        preemieWeeks: age?.autoPreemieWeeks ?? 0
      };
      return {
        ...s,
        mode: 'postbirth',
        postBirthTab: 'plan',
        postbirth: {
          ...s.postbirth,
          nowMins: nowM,
          liveClock: true,
          isSampleData: false,
          wetDiapers: 0,
          dirtyDiapers: 0,
          baby: updatedBaby,
          logs: buildFreshDayLogs(updatedBaby, nowM)
        }
      };
    });
  };

  const handleToggleSandbox = () => {
    if (!sandboxMode) {
      try {
        localStorage.setItem(SANDBOX_STORAGE_KEY, JSON.stringify(state));
      } catch {
        // ignore storage errors
      }
      writeSandboxMode(true);
      setSandboxMode(true);
    } else {
      clearSandboxStorage();
      writeSandboxMode(false);
      setSandboxMode(false);
      setState(loadInitialState(STORAGE_KEY));
    }
  };

  const handleSetClock = (mins: number) => {
    const wrapped = ((mins % 1440) + 1440) % 1440;
    const isNight = wrapped >= 21 * 60 || wrapped < 6 * 60;
    setState(s => ({
      ...s,
      theme: isNight ? 'dark' : 'light',
      postbirth: { ...s.postbirth, nowMins: wrapped, liveClock: false }
    }));
  };

  const handleShiftClock = (deltaMins: number) => {
    handleSetClock(state.postbirth.nowMins + deltaMins);
  };

  const handleResetClock = () => {
    const live = getCurrentLocalMins();
    const isNight = live >= 21 * 60 || live < 6 * 60;
    setState(s => ({
      ...s,
      theme: isNight ? 'dark' : 'light',
      postbirth: { ...s.postbirth, nowMins: live, liveClock: true }
    }));
  };

  // Test Mode trigger buttons
  const devBabyName = state.mode === 'pregnancy' ? state.pregnancy.babyNickname : state.postbirth.baby.name;
  const iosOnly = (done: string) =>
    isWidgetPlatform() ? done : 'iOS app only — nothing happens on web/Android (call was a safe no-op).';
  const daysAgoIso = (days: number) => toLocalDateInput(new Date(Date.now() - days * 86_400_000));
  const devActions: DevAction[] = [
    {
      id: 'scenario-newborn-3am',
      group: 'Scenarios',
      label: 'Newborn 3:00 AM (3 wks)',
      hint: 'Dark night-feed mode, 3-week-old baby, short wake windows',
      run: () => {
        const bDate = daysAgoIso(21);
        const baby: BabyProfile = {
          name: 'Leo',
          birthDate: bDate,
          sex: 'boy',
          months: 0,
          weeks: 3,
          preemieWeeks: 0,
          feedingType: 'breast',
          startedSolids: false,
          wakeTimeMins: 390
        };
        setState(s => ({
          ...s,
          hasOnboarded: true,
          mode: 'postbirth',
          postBirthTab: 'plan',
          theme: 'dark',
          postbirth: {
            ...s.postbirth,
            baby,
            nowMins: 180,
            liveClock: false,
            isSampleData: true,
            cueMode: 'normal',
            wetDiapers: 2,
            dirtyDiapers: 1,
            logs: [
              { id: 'sc-nb-1', type: 'feed', startMins: 30, endMins: 50, detail: 'Breastfeed · 20m' },
              { id: 'sc-nb-2', type: 'nap', startMins: 65, endMins: 165, detail: 'Night sleep stretch' }
            ]
          }
        }));
        return 'Loaded 3-week newborn at 3:00 AM (dark mode).';
      }
    },
    {
      id: 'scenario-4mo-day',
      group: 'Scenarios',
      label: '4-Month 3-Nap Day (1:30 PM)',
      hint: 'Midday schedule with 2 naps logged and next nap prediction',
      run: () => {
        const bDate = daysAgoIso(126);
        const baby: BabyProfile = {
          name: 'Maya',
          birthDate: bDate,
          sex: 'girl',
          months: 4,
          weeks: 1,
          preemieWeeks: 0,
          feedingType: 'combo',
          startedSolids: false,
          wakeTimeMins: 420
        };
        setState(s => ({
          ...s,
          hasOnboarded: true,
          mode: 'postbirth',
          postBirthTab: 'plan',
          theme: 'light',
          postbirth: {
            ...s.postbirth,
            baby,
            nowMins: 810,
            liveClock: false,
            isSampleData: true,
            cueMode: 'normal',
            wetDiapers: 4,
            dirtyDiapers: 1,
            logs: buildSampleLogs(baby, 810)
          }
        }));
        return 'Loaded 4-month 3-nap day at 1:30 PM.';
      }
    },
    {
      id: 'scenario-9mo-solids',
      group: 'Scenarios',
      label: '9-Month Solids & Keepsakes',
      hint: 'Solids log, WHO growth points, and sample milestone memories',
      run: () => {
        const bDate = daysAgoIso(275);
        const baby: BabyProfile = {
          name: 'Maya',
          birthDate: bDate,
          sex: 'girl',
          months: 9,
          weeks: 0,
          preemieWeeks: 0,
          feedingType: 'combo',
          startedSolids: true,
          wakeTimeMins: 420
        };
        setState(s => ({
          ...s,
          hasOnboarded: true,
          mode: 'postbirth',
          postBirthTab: 'health',
          theme: 'light',
          postbirth: {
            ...s.postbirth,
            baby,
            nowMins: 660,
            liveClock: false,
            isSampleData: true,
            cueMode: 'normal',
            wetDiapers: 3,
            dirtyDiapers: 1,
            logs: buildSampleLogs(baby, 660),
            triedFoods: {
              avocado: { tried: true, reaction: 'none' },
              oats: { tried: true, reaction: 'none' },
              egg: { tried: true, reaction: 'none' },
              peanut: { tried: true, reaction: 'none' }
            },
            growth: [
              { id: 'sc-g1', date: daysAgoIso(210), weightKg: 5.2, lengthCm: 58, headCm: 39 },
              { id: 'sc-g2', date: daysAgoIso(90), weightKg: 7.4, lengthCm: 66, headCm: 43 },
              { id: 'sc-g3', date: daysAgoIso(5), weightKg: 8.5, lengthCm: 71, headCm: 44.8 }
            ],
            milestones: [
              { id: 'sc-m1', date: daysAgoIso(120), tag: 'First laugh', note: 'Belly laugh during peek-a-boo!' },
              { id: 'sc-m2', date: daysAgoIso(14), tag: 'First puree', note: 'Loved mashed avocado with oats.' }
            ]
          }
        }));
        return 'Loaded 9-month baby with growth chart & keepsakes.';
      }
    },
    {
      id: 'scenario-preg-34w',
      group: 'Scenarios',
      label: '34-Week Pregnancy',
      hint: '3rd trimester checklist, hospital bag, and kick counter',
      run: () => {
        setState(s => ({
          ...s,
          hasOnboarded: true,
          mode: 'pregnancy',
          pregnancyTab: 'roadmap',
          selectedTrimester: 3,
          theme: 'light',
          pregnancy: {
            ...s.pregnancy,
            currentWeek: 34,
            dueDate: computeDueDateFromWeek(34)
          }
        }));
        return 'Switched to 34-week pregnancy (3rd trimester).';
      }
    },
    {
      id: 'notif-test',
      group: 'Notifications',
      label: 'Send test notification',
      hint: 'Fires a sample nap alert right away',
      run: () => sendTestNotification(devBabyName)
    },
    {
      id: 'notif-real',
      group: 'Notifications',
      label: 'Run real nap-reminder flow',
      hint: 'Same code path as the Today tab, with the window open now',
      run: async () => (await scheduleNapReminder(devBabyName, 'Next nap', 0)).message
    },
    {
      id: 'widget-push',
      group: 'Widgets & Live Activity',
      label: 'Push widget update now',
      hint: 'Skips the duplicate check and reloads Home/Lock Screen widgets',
      run: async () => {
        resetWidgetDedupe();
        await publishWidgetSnapshot(widgetPayloadFromKey(widgetKey));
        return iosOnly('Published — check your Home Screen widget.');
      }
    },
    {
      id: 'la-start',
      group: 'Widgets & Live Activity',
      label: 'Start test Live Activity',
      hint: 'Nap that started 5 min ago, 40 min target',
      run: async () => {
        const now = Date.now();
        await startNapLiveActivity({ babyName: devBabyName, startedAtMs: now - 5 * 60_000, targetEndMs: now + 40 * 60_000 });
        return iosOnly('Started — lock the phone or look at the Dynamic Island (iOS 16.2+).');
      }
    },
    {
      id: 'la-pause',
      group: 'Widgets & Live Activity',
      label: 'Pause Live Activity',
      hint: 'Shows the paused state',
      run: async () => {
        await updateNapLiveActivity({ paused: true, startedAtMs: Date.now() - 5 * 60_000, targetEndMs: null });
        return iosOnly('Paused.');
      }
    },
    {
      id: 'la-end',
      group: 'Widgets & Live Activity',
      label: 'End Live Activity',
      hint: 'Removes it from the Lock Screen',
      run: async () => {
        await endNapLiveActivity();
        return iosOnly('Ended.');
      }
    },
    {
      id: 'report-open',
      group: 'Visit report',
      label: 'Open visit report',
      hint: 'The same Doctor Notes sheet parents see',
      run: () => {
        setDevOpen(false);
        setSummaryOpen(true);
        return 'Opened.';
      }
    },
    {
      id: 'report-print',
      group: 'Visit report',
      label: 'Print / PDF now',
      hint: 'Web only — opens the print dialog directly',
      run: () => {
        if (isNativeApp()) return 'Printing is web-only; use Share in the report on iPhone.';
        const content = buildVisitSummary(state.mode, state.pregnancy, state.postbirth, state.units || 'imperial');
        const title = state.mode === 'pregnancy' ? 'OB / Midwife Visit Summary' : 'Pediatrician / Caregiver Summary';
        return printReport(buildReportHtml(title, devBabyName, content)) ? 'Print dialog opened.' : 'Printing not available here.';
      }
    },
    {
      id: 'sync-sim',
      group: 'Family sync',
      label: 'Simulate partner update',
      hint: 'Applies a fake incoming change: a 4 oz bottle logged from "Partner"',
      run: () => {
        const base = extractSnapshot(state, Date.now());
        const nowM = getCurrentLocalMins();
        const snap = {
          ...base,
          senderId: 'dev-partner-device',
          senderName: 'Partner (test)',
          postbirth: {
            ...base.postbirth,
            isSampleData: false,
            logs: [
              ...base.postbirth.logs,
              { id: `devsync-${Date.now()}`, type: 'feed' as const, startMins: nowM, endMins: nowM, detail: '4 oz bottle · from Partner (simulated sync)' }
            ]
          }
        };
        isApplyingRemoteRef.current = true;
        setState(prev => {
          const merged = mergeSnapshotIntoState(prev, snap);
          lastPublishedFingerprintRef.current = getSyncStateFingerprint(merged);
          return {
            ...merged,
            familySync: prev.familySync ? { ...prev.familySync, lastSyncedAt: Date.now(), lastSyncedBy: 'Partner (test)' } : prev.familySync
          };
        });
        window.setTimeout(() => {
          isApplyingRemoteRef.current = false;
        }, 120);
        return 'Applied locally (not sent to your real family room). See Today / Diary.';
      }
    },
    {
      id: 'sync-clear',
      group: 'Family sync',
      label: 'Remove simulated entries',
      hint: 'Deletes every entry created by "Simulate partner update"',
      run: () => {
        const count = state.postbirth.logs.filter(l => l.id.startsWith('devsync-')).length;
        setState(s => ({ ...s, postbirth: { ...s.postbirth, logs: s.postbirth.logs.filter(l => !l.id.startsWith('devsync-')) } }));
        return `Removed ${count} entr${count === 1 ? 'y' : 'ies'}.`;
      }
    }
  ];

  const activeSubTab = state.mode === 'pregnancy' ? state.pregnancyTab : state.postBirthTab;
  const syncCfg = state.familySync || getDefaultSyncConfig();
  const liveSyncConnected = Boolean(syncCfg.enabled && syncCfg.roomCode) && syncConnected;

  return (
    <div className="app-shell">
      <Header
        mode={state.mode}
        theme={state.theme}
        parentName={state.parentName}
        babyPhoto={state.babyPhoto}
        pregnancy={state.pregnancy}
        postbirth={state.postbirth}
        syncEnabled={Boolean(syncCfg.enabled && syncCfg.roomCode)}
        syncConnected={liveSyncConnected}
        onModeChange={setMode}
        onToggleTheme={() => setState(s => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenSync={() => setSyncOpen(true)}
        onOpenPricing={() => setPricingOpen(true)}
      />

      <div className="app-container" style={{ flex: 1, paddingTop: 4 }}>
        {/* Clean Tablet/Desktop Pill Navigation (Mobile uses Thumb-Zone Bottom Bar) */}
        <nav className="desktop-tab-strip" aria-label="Section tabs">
          <div className="pill-tabs" role="tablist">
            {state.mode === 'pregnancy' ? (
              (
                [
                  ['roadmap', 'Today'],
                  ['prep', 'Nourish'],
                  ['tools', 'Kicks & 5-1-1'],
                  ['chat', 'Ask']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={state.pregnancyTab === id}
                  className={`pill-tab ${state.pregnancyTab === id ? 'active' : ''}`}
                  onClick={() => setState(s => ({ ...s, pregnancyTab: id }))}
                >
                  {label}
                </button>
              ))
            ) : (
              (
                [
                  ['plan', 'Today'],
                  ['solids', 'First Tastes'],
                  ['logs', 'Diary'],
                  ['health', 'Growth'],
                  ['guides', 'Guides'],
                  ['chat', 'Ask']
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={state.postBirthTab === id}
                  className={`pill-tab ${state.postBirthTab === id ? 'active' : ''}`}
                  onClick={() => setState(s => ({ ...s, postBirthTab: id }))}
                >
                  {label}
                </button>
              ))
            )}
          </div>

          <div className="row-wrap">
            <button type="button" className="btn btn-ghost" onClick={() => setSyncOpen(true)}>
              {syncCfg.enabled && syncCfg.roomCode ? `● Sync (${syncCfg.roomCode})` : '⇄ Family Sync'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setSummaryOpen(true)}>
              Doctor Notes
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setPricingOpen(true)}>
              Plans
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setDefaultLogType('feed');
                setActionOpen(true);
              }}
            >
              + Log
            </button>
          </div>
        </nav>

        <main>
          {activeSubTab === 'chat' ? (
            <AIChatPanel
              mode={state.mode}
              pregnancy={state.pregnancy}
              postbirth={state.postbirth}
              messages={state.messages}
              llmConfig={state.llmConfig}
              isSending={isSending}
              onSend={handleSendChat}
              onAction={handleChatAction}
              onClear={() =>
                setState(s => ({
                  ...s,
                  messages: [
                    {
                      id: `m-clr-${Date.now()}`,
                      role: 'assistant',
                      time: 'Now',
                      text: `I'm right here whenever you need me, **${s.parentName}**.`
                    }
                  ]
                }))
              }
              onUpdateLLM={llmConfig => setState(s => ({ ...s, llmConfig }))}
            />
          ) : state.mode === 'pregnancy' ? (
            <PregnancySide
              babyPhoto={state.babyPhoto}
              pregnancy={state.pregnancy}
              subTab={state.pregnancyTab}
              selectedTrimester={state.selectedTrimester}
              onSelectTrimester={t => setState(s => ({ ...s, selectedTrimester: t }))}
              onSelectSubTab={tab => setState(s => ({ ...s, pregnancyTab: tab }))}
              onWeekChange={w =>
                setState(s => ({
                  ...s,
                  selectedTrimester: getTrimesterForWeek(w),
                  pregnancy: { ...s.pregnancy, currentWeek: w }
                }))
              }
              onDueDateChange={dueDate =>
                setState(s => {
                  const g = computeLiveGestation(dueDate, s.pregnancy.currentWeek);
                  return {
                    ...s,
                    selectedTrimester: g.trimester,
                    pregnancy: { ...s.pregnancy, dueDate, currentWeek: g.week }
                  };
                })
              }
              onToggleTask={id =>
                setState(s => ({
                  ...s,
                  pregnancy: {
                    ...s.pregnancy,
                    tasks: s.pregnancy.tasks.map(t => (t.id === id ? { ...t, done: !t.done } : t))
                  }
                }))
              }
              onToggleBagItem={id =>
                setState(s => ({
                  ...s,
                  pregnancy: {
                    ...s.pregnancy,
                    hospitalBag: s.pregnancy.hospitalBag.map(i => (i.id === id ? { ...i, done: !i.done } : i))
                  }
                }))
              }
              onLogKick={() =>
                setState(s => ({ ...s, pregnancy: { ...s.pregnancy, kicks: [...s.pregnancy.kicks, Date.now()] } }))
              }
              onResetKicks={() => setState(s => ({ ...s, pregnancy: { ...s.pregnancy, kicks: [] } }))}
              onToggleContraction={() =>
                setState(s => {
                  const p = s.pregnancy;
                  if (p.activeContractionStartMs === null) {
                    return { ...s, pregnancy: { ...p, activeContractionStartMs: Date.now() } };
                  }
                  const endMs = Date.now();
                  const durationSec = Math.max(1, Math.round((endMs - p.activeContractionStartMs) / 1000));
                  return {
                    ...s,
                    pregnancy: {
                      ...p,
                      activeContractionStartMs: null,
                      contractions: [...p.contractions, { startMs: p.activeContractionStartMs, endMs, durationSec }]
                    }
                  };
                })
              }
              onResetContractions={() =>
                setState(s => ({
                  ...s,
                  pregnancy: { ...s.pregnancy, contractions: [], activeContractionStartMs: null }
                }))
              }
              onOpenAddTask={() => setActionOpen(true)}
              onBabyArrived={handleBabyArrived}
            />
          ) : state.postBirthTab === 'health' ? (
            <HealthPanel
              postbirth={state.postbirth}
              units={state.units || 'imperial'}
              onSetUnits={units => setState(s => ({ ...s, units }))}
              onSetSex={sex =>
                setState(s => ({ ...s, postbirth: { ...s.postbirth, baby: { ...s.postbirth.baby, sex } } }))
              }
              onSetBirthDate={birthDate =>
                setState(s =>
                  syncLiveCalendar({
                    ...s,
                    postbirth: { ...s.postbirth, baby: { ...s.postbirth.baby, birthDate } }
                  })
                )
              }
              onAddGrowth={entry =>
                setState(s => ({
                  ...s,
                  postbirth: { ...s.postbirth, growth: [...(s.postbirth.growth || []), entry] }
                }))
              }
              onDeleteGrowth={id =>
                setState(s => ({
                  ...s,
                  postbirth: { ...s.postbirth, growth: (s.postbirth.growth || []).filter(g => g.id !== id) }
                }))
              }
              onToggleVaccine={doseId =>
                setState(s => {
                  const next = { ...(s.postbirth.vaccinesGiven || {}) };
                  if (next[doseId]) delete next[doseId];
                  else next[doseId] = toLocalDateInput(new Date());
                  return { ...s, postbirth: { ...s.postbirth, vaccinesGiven: next } };
                })
              }
              onToggleVisit={visitId =>
                setState(s => {
                  const next = { ...(s.postbirth.visitsDone || {}) };
                  if (next[visitId]) delete next[visitId];
                  else next[visitId] = toLocalDateInput(new Date());
                  return { ...s, postbirth: { ...s.postbirth, visitsDone: next } };
                })
              }
              onAddMilestone={entry =>
                setState(s => ({
                  ...s,
                  postbirth: { ...s.postbirth, milestones: [...(s.postbirth.milestones || []), entry] }
                }))
              }
              onDeleteMilestone={id =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    milestones: (s.postbirth.milestones || []).filter(m => m.id !== id)
                  }
                }))
              }
              onImportMilestones={entries =>
                setState(s => {
                  const existing = s.postbirth.milestones || [];
                  const seen = new Set(existing.map(m => m.id));
                  const merged = [...existing];
                  for (const item of entries) {
                    if (!seen.has(item.id)) {
                      seen.add(item.id);
                      merged.push(item);
                    }
                  }
                  return { ...s, postbirth: { ...s.postbirth, milestones: merged } };
                })
              }
              onOpenGuides={() => setState(s => ({ ...s, postBirthTab: 'guides' }))}
              onOpenReport={() => setSummaryOpen(true)}
            />
          ) : (
            <PostBirthSide
              postbirth={state.postbirth}
              subTab={state.postBirthTab}
              onSelectTab={tab => setState(s => ({ ...s, postBirthTab: tab }))}
              onChangeCue={cue => setState(s => ({ ...s, postbirth: { ...s.postbirth, cueMode: cue } }))}
              onIncDiaper={kind =>
                setState(s => {
                  const baseWet = s.postbirth.isSampleData ? 0 : s.postbirth.wetDiapers;
                  const baseDirty = s.postbirth.isSampleData ? 0 : s.postbirth.dirtyDiapers;
                  return {
                    ...s,
                    postbirth: {
                      ...s.postbirth,
                      isSampleData: false,
                      logs: s.postbirth.isSampleData
                        ? s.postbirth.logs.filter(l => l.type === 'wake')
                        : s.postbirth.logs,
                      wetDiapers: baseWet + (kind === 'wet' ? 1 : 0),
                      dirtyDiapers: baseDirty + (kind === 'dirty' ? 1 : 0)
                    }
                  };
                })
              }
              onOpenLog={type => {
                setDefaultLogType(type);
                setActionOpen(true);
              }}
              onAcceptPrediction={(item: ScheduleItem) =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    isSampleData: false,
                    logs: [
                      ...(s.postbirth.isSampleData ? s.postbirth.logs.filter(l => l.type === 'wake') : s.postbirth.logs),
                      {
                        id: `log-${Date.now()}`,
                        type: item.type === 'bedtime' ? 'nap' : item.type,
                        startMins: item.startMins,
                        endMins: item.endMins,
                        detail: item.detail
                      }
                    ].sort((a, b) => a.startMins - b.startMins)
                  }
                }))
              }
              onDeleteLog={id =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    isSampleData: false,
                    logs: s.postbirth.logs.filter(l => l.id !== id)
                  }
                }))
              }
              onResetSample={() =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    isSampleData: true,
                    cueMode: 'normal',
                    logs: buildSampleLogs(s.postbirth.baby, Math.max(s.postbirth.nowMins, 675))
                  }
                }))
              }
              onStartFreshDay={handleStartFreshDay}
              onStartNapTimer={() =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    activeNapStartMs: Date.now(),
                    activeNapAccumulatedSec: 0,
                    activeNapPaused: false
                  }
                }))
              }
              onTogglePauseNapTimer={() =>
                setState(s => {
                  const pb = s.postbirth;
                  if (pb.activeNapPaused) {
                    return {
                      ...s,
                      postbirth: { ...pb, activeNapPaused: false, activeNapStartMs: Date.now() }
                    };
                  }
                  const addSec =
                    pb.activeNapStartMs !== null ? Math.max(0, Math.floor((Date.now() - pb.activeNapStartMs) / 1000)) : 0;
                  return {
                    ...s,
                    postbirth: {
                      ...pb,
                      activeNapPaused: true,
                      activeNapStartMs: null,
                      activeNapAccumulatedSec: pb.activeNapAccumulatedSec + addSec
                    }
                  };
                })
              }
              onStopAndSaveNapTimer={handleStopAndSaveNap}
              onDiscardNapTimer={() =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    activeNapStartMs: null,
                    activeNapAccumulatedSec: 0,
                    activeNapPaused: false
                  }
                }))
              }
              onToggleFood={foodId =>
                setState(s => {
                  const cur = s.postbirth.triedFoods?.[foodId] || { tried: false, reaction: 'none' as const };
                  return {
                    ...s,
                    postbirth: {
                      ...s.postbirth,
                      triedFoods: {
                        ...(s.postbirth.triedFoods || {}),
                        [foodId]: { tried: !cur.tried, reaction: !cur.tried ? cur.reaction : 'none' }
                      }
                    }
                  };
                })
              }
              onToggleFoodReaction={foodId =>
                setState(s => {
                  const cur = s.postbirth.triedFoods?.[foodId] || { tried: true, reaction: 'none' as const };
                  return {
                    ...s,
                    postbirth: {
                      ...s.postbirth,
                      triedFoods: {
                        ...(s.postbirth.triedFoods || {}),
                        [foodId]: { tried: true, reaction: cur.reaction === 'watch' ? 'none' : 'watch' }
                      }
                    }
                  };
                })
              }
              onAskAI={handleSendChat}
            />
          )}
        </main>
      </div>

      {syncOpen && (
        <FamilySyncModal
          babyName={state.mode === 'pregnancy' ? state.pregnancy.babyNickname : state.postbirth.baby.name}
          syncConfig={syncCfg}
          isLiveConnected={liveSyncConnected}
          onClose={() => setSyncOpen(false)}
          onStartNewRoom={async (code, provider: SyncProvider, supabaseUrl, supabaseAnonKey) => {
            const nowTs = Date.now();
            const nextCfg = {
              enabled: true,
              roomCode: code,
              provider,
              supabaseUrl,
              supabaseAnonKey,
              lastSyncedAt: nowTs,
              lastSyncedBy: state.parentName
            };
            const nextState: AppState = { ...state, updatedAt: nowTs, familySync: nextCfg };
            latestAppliedTimestampRef.current = nowTs;
            lastPublishedFingerprintRef.current = getSyncStateFingerprint(nextState);
            setState(nextState);
            const snap = extractSnapshot(nextState, nowTs);
            await publishFamilySnapshot(snap, nextCfg);
          }}
          onJoinRoom={async (code, provider: SyncProvider, supabaseUrl, supabaseAnonKey) => {
            const nextCfg = {
              enabled: true,
              roomCode: code,
              provider,
              supabaseUrl,
              supabaseAnonKey,
              lastSyncedAt: Date.now(),
              lastSyncedBy: state.parentName
            };
            const latest = await fetchLatestFamilySnapshot(nextCfg);
            if (latest) {
              isApplyingRemoteRef.current = true;
              latestAppliedTimestampRef.current = latest.updatedAt;
              setState(prev => {
                const merged = mergeSnapshotIntoState({ ...prev, familySync: nextCfg }, latest);
                lastPublishedFingerprintRef.current = getSyncStateFingerprint(merged);
                return merged;
              });
              window.setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 120);
              return true;
            }
            const nowTs = Date.now();
            const nextState: AppState = { ...state, updatedAt: nowTs, familySync: nextCfg };
            latestAppliedTimestampRef.current = nowTs;
            lastPublishedFingerprintRef.current = getSyncStateFingerprint(nextState);
            setState(nextState);
            await publishFamilySnapshot(extractSnapshot(nextState, nowTs), nextCfg);
            return false;
          }}
          onSyncNow={async () => {
            if (!syncCfg.enabled || !syncCfg.roomCode) return;
            const remote = await fetchLatestFamilySnapshot(syncCfg);
            if (remote && remote.updatedAt > latestAppliedTimestampRef.current) {
              isApplyingRemoteRef.current = true;
              latestAppliedTimestampRef.current = remote.updatedAt;
              setState(prev => {
                const merged = mergeSnapshotIntoState(prev, remote);
                lastPublishedFingerprintRef.current = getSyncStateFingerprint(merged);
                return merged;
              });
              window.setTimeout(() => {
                isApplyingRemoteRef.current = false;
              }, 120);
            } else {
              const nowTs = Date.now();
              latestAppliedTimestampRef.current = nowTs;
              const snap = extractSnapshot(state, nowTs);
              await publishFamilySnapshot(snap, syncCfg);
              setState(prev =>
                prev.familySync
                  ? {
                      ...prev,
                      updatedAt: nowTs,
                      familySync: { ...prev.familySync, lastSyncedAt: nowTs, lastSyncedBy: prev.parentName }
                    }
                  : prev
              );
            }
          }}
          onDisconnect={() => {
            setSyncConnected(false);
            setState(prev => ({
              ...prev,
              familySync: {
                ...(prev.familySync || getDefaultSyncConfig()),
                enabled: false,
                roomCode: '',
                lastSyncedAt: null
              }
            }));
          }}
        />
      )}

      {pricingOpen && (
        <PricingModal
          onClose={() => setPricingOpen(false)}
          onDeleteAllData={() => {
            void triggerHaptic('medium');
            try {
              localStorage.removeItem(STORAGE_KEY);
            } catch {
              // ignore
            }
            setState(createInitialState());
          }}
        />
      )}

      {!state.hasOnboarded && (
        <OnboardingFlow
          initialMode={state.mode}
          initialParentName={state.parentName}
          initialBabyName={state.postbirth.baby.name}
          initialPhoto={state.babyPhoto}
          initialWeek={state.pregnancy.currentWeek}
          initialDueDate={state.pregnancy.dueDate}
          initialBaby={state.postbirth.baby}
          onSkip={() => setState(s => ({ ...s, hasOnboarded: true }))}
          onComplete={payload => {
            const nowM = getCurrentLocalMins();
            const g = computeLiveGestation(payload.dueDate, payload.currentWeek);
            setState(s => ({
              ...s,
              hasOnboarded: true,
              mode: payload.mode,
              parentName: payload.parentName,
              babyPhoto: payload.babyPhoto,
              selectedTrimester: g.trimester,
              pregnancy: {
                ...s.pregnancy,
                babyNickname: payload.babyName,
                currentWeek: g.week,
                dueDate: payload.dueDate,
                feedingPlan: payload.feedingPlan
              },
              postbirth: {
                ...s.postbirth,
                nowMins: nowM,
                liveClock: true,
                isSampleData: false,
                wetDiapers: 0,
                dirtyDiapers: 0,
                triedFoods: {},
                baby: payload.baby,
                logs: buildFreshDayLogs(payload.baby, nowM)
              },
              messages: [
                {
                  id: `m-onboard-${Date.now()}`,
                  role: 'assistant',
                  time: 'Now',
                  text: `Welcome, **${payload.parentName}**! Everything is personalized for **${payload.babyName}** and synced to your live local clock.`
                }
              ]
            }));
          }}
        />
      )}

      {profileOpen && (
        <ProfileModal
          mode={state.mode}
          parentName={state.parentName}
          babyPhoto={state.babyPhoto}
          pregnancy={state.pregnancy}
          postbirth={state.postbirth}
          isStandalone={isStandalone}
          canPromptInstall={Boolean(deferredInstall)}
          onTriggerInstall={async () => {
            if (!deferredInstall) return;
            await deferredInstall.prompt();
            const choice = await deferredInstall.userChoice;
            if (choice.outcome === 'accepted') {
              setDeferredInstall(null);
              setIsStandalone(true);
            }
          }}
          onClose={() => setProfileOpen(false)}
          onOpenSync={() => setSyncOpen(true)}
          onReopenOnboarding={() => setState(s => ({ ...s, hasOnboarded: false }))}
          devMode={devMode}
          onToggleDevMode={() => {
            const next = !devMode;
            writeDevMode(next);
            setDevMode(next);
            if (next) {
              setProfileOpen(false);
              setDevOpen(true);
            }
          }}
          onUpdateIdentity={(parentName, babyPhoto) => setState(s => ({ ...s, parentName, babyPhoto }))}
          onSavePregnancy={data =>
            setState(s => {
              const g = computeLiveGestation(data.dueDate, data.currentWeek);
              return {
                ...s,
                selectedTrimester: g.trimester,
                pregnancy: { ...s.pregnancy, ...data, currentWeek: g.week }
              };
            })
          }
          onSavePostBirth={(baby, nowMins, liveClock) =>
            setState(s => ({
              ...s,
              postbirth: {
                ...s.postbirth,
                baby,
                nowMins,
                liveClock
              }
            }))
          }
        />
      )}

      {actionOpen && (
        <ActionModal
          mode={state.mode}
          selectedTrimester={state.selectedTrimester}
          currentWeek={state.pregnancy.currentWeek}
          nowMins={state.postbirth.nowMins}
          defaultLogType={defaultLogType}
          onClose={() => setActionOpen(false)}
          onAddTask={(trimester, timing, title) =>
            setState(s => ({
              ...s,
              selectedTrimester: trimester,
              pregnancy: {
                ...s.pregnancy,
                tasks: [
                  ...s.pregnancy.tasks,
                  { id: `custom-${Date.now()}`, trimester, timing, category: 'Custom', title, done: false }
                ]
              }
            }))
          }
          onAddLog={(type, startMins, endMins, detail) =>
            setState(s => {
              const baseLogs = s.postbirth.isSampleData
                ? s.postbirth.logs.filter(l => l.type === 'wake')
                : s.postbirth.logs;
              return {
                ...s,
                postbirth: {
                  ...s.postbirth,
                  isSampleData: false,
                  baby: type === 'wake' ? { ...s.postbirth.baby, wakeTimeMins: startMins } : s.postbirth.baby,
                  logs: [
                    ...(type === 'wake' ? baseLogs.filter(l => l.type !== 'wake') : baseLogs),
                    { id: `log-${Date.now()}`, type, startMins, endMins, detail }
                  ].sort((a, b) => a.startMins - b.startMins)
                }
              };
            })
          }
        />
      )}

      {summaryOpen && (
        <SummaryModal
          title={state.mode === 'pregnancy' ? 'OB / Midwife Visit Summary' : 'Pediatrician / Caregiver Summary'}
          content={buildVisitSummary(state.mode, state.pregnancy, state.postbirth, state.units || 'imperial')}
          babyName={state.mode === 'pregnancy' ? state.pregnancy.babyNickname : state.postbirth.baby.name}
          onClose={() => setSummaryOpen(false)}
        />
      )}

      {devMode && (
        <button
          type="button"
          className="soft-pill"
          onClick={() => setDevOpen(true)}
          aria-label="Open Test Mode"
          style={{
            position: 'fixed',
            left: 12,
            bottom: 'calc(env(safe-area-inset-bottom, 0px) + 92px)',
            zIndex: 60,
            background: sandboxMode ? 'var(--warning-soft)' : 'var(--surface)',
            boxShadow: 'var(--shadow-float)'
          }}
        >
          {sandboxMode ? '🧪 Sandbox' : '🧪 Test'}
        </button>
      )}

      {devMode && devOpen && (
        <DevToolsModal
          actions={devActions}
          sandboxMode={sandboxMode}
          nowMins={state.postbirth.nowMins}
          liveClock={state.postbirth.liveClock !== false}
          onToggleSandbox={handleToggleSandbox}
          onSetClock={handleSetClock}
          onShiftClock={handleShiftClock}
          onResetClock={handleResetClock}
          onClose={() => setDevOpen(false)}
          onExit={() => {
            if (sandboxMode) {
              clearSandboxStorage();
              writeSandboxMode(false);
              setSandboxMode(false);
              setState(loadInitialState(STORAGE_KEY));
            }
            writeDevMode(false);
            setDevMode(false);
            setDevOpen(false);
          }}
        />
      )}

      <MobileBottomNav
        mode={state.mode}
        pregnancyTab={state.pregnancyTab}
        postBirthTab={state.postBirthTab}
        postbirth={state.postbirth}
        onSelectPregnancyTab={tab => setState(s => ({ ...s, pregnancyTab: tab }))}
        onSelectPostBirthTab={tab => setState(s => ({ ...s, postBirthTab: tab }))}
        onPrimaryAction={() => {
          setDefaultLogType('feed');
          setActionOpen(true);
        }}
        onStopAndSaveNap={handleStopAndSaveNap}
      />
    </div>
  );
}
