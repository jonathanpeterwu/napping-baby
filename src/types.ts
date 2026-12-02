export type AppMode = 'pregnancy' | 'postbirth';

export type PregnancySubTab = 'roadmap' | 'prep' | 'tools' | 'chat';
export type PostBirthSubTab = 'plan' | 'solids' | 'logs' | 'health' | 'guides' | 'chat';
export type BabySex = 'girl' | 'boy';
export type UnitSystem = 'imperial' | 'metric';

export type FeedingStyle = 'breast' | 'formula' | 'combo';
export type FeedingPlan = FeedingStyle | 'undecided';
export type CueModeId = 'normal' | 'early_sleepy' | 'overtired' | 'growth_spurt';
export type LogEventType = 'wake' | 'nap' | 'feed' | 'solids';

export interface FoodLogStatus {
  tried: boolean;
  reaction: 'none' | 'watch';
}

export interface TrimesterTask {
  id: string;
  trimester: 1 | 2 | 3;
  timing: string;
  category: string;
  title: string;
  done: boolean;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface ContractionEntry {
  startMs: number;
  endMs: number;
  durationSec: number;
}

export interface PregnancyState {
  babyNickname: string;
  currentWeek: number;
  dueDate?: string | null;
  feedingPlan: FeedingPlan;
  tasks: TrimesterTask[];
  hospitalBag: ChecklistItem[];
  kicks: number[];
  contractions: ContractionEntry[];
  activeContractionStartMs: number | null;
}

export interface BabyProfile {
  name: string;
  birthDate?: string | null;
  dueDate?: string | null;
  sex?: BabySex | null;
  months: number;
  weeks: number;
  preemieWeeks: number;
  feedingType: FeedingStyle;
  startedSolids: boolean;
  wakeTimeMins: number;
}

export interface GrowthEntry {
  id: string;
  date: string; // YYYY-MM-DD (local)
  weightKg?: number | null;
  lengthCm?: number | null;
  headCm?: number | null;
}

export interface MilestoneEntry {
  id: string;
  date: string; // YYYY-MM-DD (local)
  tag: string;
  note: string;
  photo?: string | null;
}

export interface LogEntry {
  id: string;
  type: LogEventType;
  startMins: number;
  endMins: number;
  detail: string;
}

export interface ScheduleItem {
  id: string;
  type: LogEventType | 'bedtime';
  predicted: boolean;
  label: string;
  startMins: number;
  endMins: number;
  wakeWindowMins?: number;
  detail: string;
  rationale?: string;
}

export interface PostBirthState {
  baby: BabyProfile;
  nowMins: number;
  liveClock?: boolean;
  isSampleData?: boolean;
  cueMode: CueModeId;
  wetDiapers: number;
  dirtyDiapers: number;
  logs: LogEntry[];
  activeNapStartMs: number | null;
  activeNapAccumulatedSec: number;
  activeNapPaused: boolean;
  triedFoods: Record<string, FoodLogStatus>;
  growth?: GrowthEntry[];
  /** immunization dose id -> YYYY-MM-DD given */
  vaccinesGiven?: Record<string, string>;
  /** well-visit id -> YYYY-MM-DD attended */
  visitsDone?: Record<string, string>;
  /** milestone photo keepsakes */
  milestones?: MilestoneEntry[];
}

export interface ChatAction {
  label: string;
  type: 'switch_mode' | 'set_subtab' | 'set_cue';
  value: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  time: string;
  text: string;
  actions?: ChatAction[];
}

export type LLMProvider = 'builtin' | 'hosted' | 'gemini' | 'anthropic' | 'openai';

export interface LiveLLMConfig {
  provider: LLMProvider;
  apiKey: string;
  model: string;
  proxyUrl?: string;
}

export type SyncProvider = 'relay' | 'supabase';

export interface FamilySyncConfig {
  enabled: boolean;
  roomCode: string;
  provider: SyncProvider;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  lastSyncedAt?: number | null;
  lastSyncedBy?: string;
}

export interface AppState {
  hasOnboarded: boolean;
  updatedAt?: number;
  parentName: string;
  babyPhoto: string | null;
  theme: 'light' | 'dark';
  autoNightMode?: boolean;
  units?: UnitSystem;
  mode: AppMode;
  pregnancyTab: PregnancySubTab;
  postBirthTab: PostBirthSubTab;
  selectedTrimester: 1 | 2 | 3;
  pregnancy: PregnancyState;
  postbirth: PostBirthState;
  messages: ChatMessage[];
  llmConfig: LiveLLMConfig;
  familySync?: FamilySyncConfig;
}
