import { useEffect, useState } from 'react';
import { AIChatPanel } from './components/AIChatPanel';
import { Header } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ActionModal, ProfileModal, SummaryModal } from './components/Modals';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PostBirthSide } from './components/PostBirthSide';
import { PregnancySide } from './components/PregnancySide';
import { PricingModal } from './components/PricingModal';
import { DEFAULT_HOSPITAL_BAG, DEFAULT_TRIMESTER_TASKS, getTrimesterForWeek } from './data/pregnancyData';
import { askAdvisor } from './engine/aiAdvisor';
import { syncNativeStatusBar, triggerHaptic } from './engine/nativeBridge';
import { buildSampleLogs, buildVisitSummary, formatClock } from './engine/scheduleEngine';
import type {
  AppMode,
  AppState,
  BabyProfile,
  ChatAction,
  CueModeId,
  LogEventType,
  PostBirthSubTab,
  PregnancySubTab,
  ScheduleItem
} from './types';

const STORAGE_KEY = 'nurturerhythm_react_v2';

const DEFAULT_TRIED_FOODS = {
  avocado: { tried: true, reaction: 'none' as const },
  oats: { tried: true, reaction: 'none' as const },
  egg: { tried: true, reaction: 'none' as const }
};

function createInitialState(): AppState {
  const defaultNow = 11 * 60 + 15; // 11:15 AM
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
    parentName: 'Mama',
    babyPhoto: null,
    theme: 'light',
    mode: 'pregnancy',
    pregnancyTab: 'roadmap',
    postBirthTab: 'plan',
    selectedTrimester: 2,
    pregnancy: {
      babyNickname: 'Baby Maya',
      currentWeek: 24,
      feedingPlan: 'combo',
      tasks: DEFAULT_TRIMESTER_TASKS.map(t => ({ ...t })),
      hospitalBag: DEFAULT_HOSPITAL_BAG.map(i => ({ ...i })),
      kicks: [],
      contractions: [],
      activeContractionStartMs: null
    },
    postbirth: {
      baby,
      nowMins: defaultNow,
      cueMode: 'normal',
      wetDiapers: 3,
      dirtyDiapers: 1,
      logs: buildSampleLogs(baby, defaultNow),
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
        text: `Welcome to **NurtureRhythm**, Mama! All three trimesters of your pregnancy journey and your post-birth nap & feeding companion live peacefully in one place.\n\nAsk anything about milestones, short naps, gentle feeds, or type *"Start nap timer"* or *"Log 5 oz bottle now"*.`,
        actions: [{ label: 'Visit Post-Birth Side', type: 'switch_mode', value: 'postbirth' }]
      }
    ],
    llmConfig: {
      provider: 'builtin',
      apiKey: '',
      model: 'gemini-2.5-flash'
    }
  };
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      return {
        ...parsed,
        hasOnboarded: parsed.hasOnboarded ?? true,
        parentName: parsed.parentName || 'Mama',
        babyPhoto: parsed.babyPhoto ?? null,
        postbirth: {
          ...parsed.postbirth,
          activeNapStartMs: parsed.postbirth.activeNapStartMs ?? null,
          activeNapAccumulatedSec: parsed.postbirth.activeNapAccumulatedSec ?? 0,
          activeNapPaused: parsed.postbirth.activeNapPaused ?? false,
          triedFoods: parsed.postbirth.triedFoods ?? { ...DEFAULT_TRIED_FOODS }
        }
      };
    }
  } catch {
    // ignore storage restriction
  }
  return createInitialState();
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const [actionOpen, setActionOpen] = useState(false);
  const [defaultLogType, setDefaultLogType] = useState<LogEventType>('nap');
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    void syncNativeStatusBar(state.theme);
  }, [state.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota/sandbox error
    }
  }, [state]);

  const setMode = (mode: AppMode) => setState(s => ({ ...s, mode }));

  const handleSendChat = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    const tStamp =
      state.mode === 'pregnancy' ? `Wk ${state.pregnancy.currentWeek}` : formatClock(state.postbirth.nowMins);

    const userMsg = { id: `u-${Date.now()}`, role: 'user' as const, time: tStamp, text };
    const snapshot: AppState = { ...state, messages: [...state.messages, userMsg] };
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
        next = {
          ...next,
          postbirth: {
            ...next.postbirth,
            logs: [...next.postbirth.logs, result.mutation.addLog].sort((a, b) => a.startMins - b.startMins)
          }
        };
      }
      if (result.mutation?.incDiaper) {
        next = {
          ...next,
          postbirth: {
            ...next.postbirth,
            wetDiapers: next.postbirth.wetDiapers + (result.mutation.incDiaper === 'wet' ? 1 : 0),
            dirtyDiapers: next.postbirth.dirtyDiapers + (result.mutation.incDiaper === 'dirty' ? 1 : 0)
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
        const startM = pb.nowMins;
        const endM = Math.min(1439, startM + totalMins);
        next = {
          ...next,
          postbirth: {
            ...pb,
            nowMins: endM,
            activeNapStartMs: null,
            activeNapAccumulatedSec: 0,
            activeNapPaused: false,
            logs: [
              ...pb.logs,
              { id: `log-nap-${Date.now()}`, type: 'nap' as const, startMins: startM, endMins: endM, detail: `Live nap timer (${totalMins}m)` }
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
      return {
        ...s,
        mode: 'postbirth',
        postBirthTab: 'plan',
        postbirth: {
          ...s.postbirth,
          baby: { ...s.postbirth.baby, name: cleanName, feedingType: carriedFeeding }
        }
      };
    });
  };

  const activeSubTab = state.mode === 'pregnancy' ? state.pregnancyTab : state.postBirthTab;

  const chatPanel = (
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
              text: 'Chat cleared! Ask anything about your **3-Trimester Plan** or **Post-Birth Nap & Feeding Schedule**.'
            }
          ]
        }))
      }
      onUpdateLLM={llmConfig => setState(s => ({ ...s, llmConfig }))}
    />
  );

  return (
    <div className="app-shell">
      <Header
        mode={state.mode}
        theme={state.theme}
        babyPhoto={state.babyPhoto}
        pregnancy={state.pregnancy}
        postbirth={state.postbirth}
        onModeChange={setMode}
        onToggleTheme={() => setState(s => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))}
        onOpenProfile={() => setProfileOpen(true)}
        onOpenPricing={() => setPricingOpen(true)}
        onPrimaryAction={() => {
          setDefaultLogType('nap');
          setActionOpen(true);
        }}
      />

      <div className="workspace">
        <main className="main-col">
          <nav className="subtab-bar" aria-label="Section tabs">
            <div className="subtabs" role="tablist">
              {state.mode === 'pregnancy' ? (
                <>
                  {(
                    [
                      ['roadmap', '3-Trimester Journey'],
                      ['prep', 'Nutrition & Nesting'],
                      ['tools', 'Kicks & Contractions']
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={state.pregnancyTab === id}
                      className={`subtab ${state.pregnancyTab === id ? 'active' : ''}`}
                      onClick={() => setState(s => ({ ...s, pregnancyTab: id }))}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.pregnancyTab === 'chat'}
                    className={`subtab mobile-only ${state.pregnancyTab === 'chat' ? 'active' : ''}`}
                    onClick={() => setState(s => ({ ...s, pregnancyTab: 'chat' }))}
                  >
                    Ask Companion
                  </button>
                </>
              ) : (
                <>
                  {(
                    [
                      ['plan', "Today's Rhythm"],
                      ['solids', 'First Tastes'],
                      ['logs', 'Daily Diary'],
                      ['guides', 'Gentle Guides']
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={state.postBirthTab === id}
                      className={`subtab ${state.postBirthTab === id ? 'active' : ''}`}
                      onClick={() => setState(s => ({ ...s, postBirthTab: id }))}
                    >
                      {label}
                    </button>
                  ))}
                  <button
                    type="button"
                    role="tab"
                    aria-selected={state.postBirthTab === 'chat'}
                    className={`subtab mobile-only ${state.postBirthTab === 'chat' ? 'active' : ''}`}
                    onClick={() => setState(s => ({ ...s, postBirthTab: 'chat' }))}
                  >
                    Ask Companion
                  </button>
                </>
              )}
            </div>

            <button id="export-summary-btn" type="button" className="btn" onClick={() => setSummaryOpen(true)}>
              Doctor Notes
            </button>
          </nav>

          {activeSubTab === 'chat' ? (
            chatPanel
          ) : state.mode === 'pregnancy' ? (
            <PregnancySide
              parentName={state.parentName}
              babyPhoto={state.babyPhoto}
              pregnancy={state.pregnancy}
              subTab={state.pregnancyTab}
              selectedTrimester={state.selectedTrimester}
              onSelectTrimester={t => setState(s => ({ ...s, selectedTrimester: t }))}
              onWeekChange={w =>
                setState(s => ({
                  ...s,
                  selectedTrimester: getTrimesterForWeek(w),
                  pregnancy: { ...s.pregnancy, currentWeek: w }
                }))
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
              onAskAI={handleSendChat}
            />
          ) : (
            <PostBirthSide
              parentName={state.parentName}
              babyPhoto={state.babyPhoto}
              postbirth={state.postbirth}
              subTab={state.postBirthTab}
              onChangeCue={cue => setState(s => ({ ...s, postbirth: { ...s.postbirth, cueMode: cue } }))}
              onIncDiaper={kind =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    wetDiapers: s.postbirth.wetDiapers + (kind === 'wet' ? 1 : 0),
                    dirtyDiapers: s.postbirth.dirtyDiapers + (kind === 'dirty' ? 1 : 0)
                  }
                }))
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
                    logs: [
                      ...s.postbirth.logs,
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
                  postbirth: { ...s.postbirth, logs: s.postbirth.logs.filter(l => l.id !== id) }
                }))
              }
              onResetSample={() =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    cueMode: 'normal',
                    logs: buildSampleLogs(s.postbirth.baby, s.postbirth.nowMins)
                  }
                }))
              }
              onStartFresh={() =>
                setState(s => ({
                  ...s,
                  postbirth: {
                    ...s.postbirth,
                    cueMode: 'normal',
                    wetDiapers: 0,
                    dirtyDiapers: 0,
                    logs: [
                      {
                        id: `log-w-${Date.now()}`,
                        type: 'wake',
                        startMins: s.postbirth.baby.wakeTimeMins,
                        endMins: s.postbirth.baby.wakeTimeMins,
                        detail: 'Morning wake-up'
                      }
                    ]
                  }
                }))
              }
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
              onStopAndSaveNapTimer={() =>
                setState(s => {
                  const pb = s.postbirth;
                  const addSec =
                    !pb.activeNapPaused && pb.activeNapStartMs !== null
                      ? Math.max(0, Math.floor((Date.now() - pb.activeNapStartMs) / 1000))
                      : 0;
                  const totalMins = Math.max(1, Math.round((pb.activeNapAccumulatedSec + addSec) / 60));
                  const startM = pb.nowMins;
                  const endM = Math.min(1439, startM + totalMins);
                  return {
                    ...s,
                    postbirth: {
                      ...pb,
                      nowMins: endM,
                      activeNapStartMs: null,
                      activeNapAccumulatedSec: 0,
                      activeNapPaused: false,
                      logs: [
                        ...pb.logs,
                        {
                          id: `log-nap-${Date.now()}`,
                          type: 'nap' as const,
                          startMins: startM,
                          endMins: endM,
                          detail: `Live nap timer (${totalMins}m)`
                        }
                      ].sort((a, b) => a.startMins - b.startMins)
                    }
                  };
                })
              }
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

        <aside className="chat-aside">{chatPanel}</aside>
      </div>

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
          initialBaby={state.postbirth.baby}
          onSkip={() => setState(s => ({ ...s, hasOnboarded: true }))}
          onComplete={payload =>
            setState(s => ({
              ...s,
              hasOnboarded: true,
              mode: payload.mode,
              parentName: payload.parentName,
              babyPhoto: payload.babyPhoto,
              selectedTrimester: getTrimesterForWeek(payload.currentWeek),
              pregnancy: {
                ...s.pregnancy,
                babyNickname: payload.babyName,
                currentWeek: payload.currentWeek,
                feedingPlan: payload.feedingPlan
              },
              postbirth: {
                ...s.postbirth,
                baby: payload.baby,
                logs: buildSampleLogs(payload.baby, s.postbirth.nowMins)
              },
              messages: [
                {
                  id: `m-onboard-${Date.now()}`,
                  role: 'assistant',
                  time: 'Now',
                  text: `Welcome, **${payload.parentName}**! Everything is lovingly personalized for **${payload.babyName}**. Ask anything anytime — I'm right here beside you.`
                }
              ]
            }))
          }
        />
      )}

      {profileOpen && (
        <ProfileModal
          mode={state.mode}
          parentName={state.parentName}
          babyPhoto={state.babyPhoto}
          pregnancy={state.pregnancy}
          postbirth={state.postbirth}
          onClose={() => setProfileOpen(false)}
          onReopenOnboarding={() => setState(s => ({ ...s, hasOnboarded: false }))}
          onUpdateIdentity={(parentName, babyPhoto) => setState(s => ({ ...s, parentName, babyPhoto }))}
          onSavePregnancy={data =>
            setState(s => ({
              ...s,
              selectedTrimester: getTrimesterForWeek(data.currentWeek),
              pregnancy: { ...s.pregnancy, ...data }
            }))
          }
          onSavePostBirth={(baby, nowMins) =>
            setState(s => ({
              ...s,
              postbirth: {
                ...s.postbirth,
                baby,
                nowMins,
                logs: baby.months !== s.postbirth.baby.months ? buildSampleLogs(baby, nowMins) : s.postbirth.logs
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
            setState(s => ({
              ...s,
              postbirth: {
                ...s.postbirth,
                baby: type === 'wake' ? { ...s.postbirth.baby, wakeTimeMins: startMins } : s.postbirth.baby,
                logs: [
                  ...(type === 'wake' ? s.postbirth.logs.filter(l => l.type !== 'wake') : s.postbirth.logs),
                  { id: `log-${Date.now()}`, type, startMins, endMins, detail }
                ].sort((a, b) => a.startMins - b.startMins)
              }
            }))
          }
        />
      )}

      {summaryOpen && (
        <SummaryModal
          title={state.mode === 'pregnancy' ? 'OB / Midwife Visit Summary' : 'Pediatrician / Caregiver Summary'}
          content={buildVisitSummary(state.mode, state.pregnancy, state.postbirth)}
          onClose={() => setSummaryOpen(false)}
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
          setDefaultLogType('nap');
          setActionOpen(true);
        }}
        onStopAndSaveNap={() =>
          setState(s => {
            const pb = s.postbirth;
            const addSec =
              !pb.activeNapPaused && pb.activeNapStartMs !== null
                ? Math.max(0, Math.floor((Date.now() - pb.activeNapStartMs) / 1000))
                : 0;
            const totalMins = Math.max(1, Math.round((pb.activeNapAccumulatedSec + addSec) / 60));
            const startM = pb.nowMins;
            const endM = Math.min(1439, startM + totalMins);
            return {
              ...s,
              postbirth: {
                ...pb,
                nowMins: endM,
                activeNapStartMs: null,
                activeNapAccumulatedSec: 0,
                activeNapPaused: false,
                logs: [
                  ...pb.logs,
                  {
                    id: `log-nap-${Date.now()}`,
                    type: 'nap' as const,
                    startMins: startM,
                    endMins: endM,
                    detail: `Live nap timer (${totalMins}m)`
                  }
                ].sort((a, b) => a.startMins - b.startMins)
              }
            };
          })
        }
      />
    </div>
  );
}
