import { useRef, useState } from 'react';
import { minsToTimeInput, timeInputToMins } from '../engine/scheduleEngine';
import { APP_VERSION } from '../engine/devMode';
import { isNativeApp } from '../engine/nativeBridge';
import { buildReportHtml, printReport, shareReport } from '../utils/visitReport';
import type {
  AppMode,
  BabyProfile,
  FeedingPlan,
  FeedingStyle,
  LogEventType,
  PostBirthState,
  PregnancyState
} from '../types';
import { computeLiveBabyAge, computeLiveGestation } from '../utils/gestationCalendar';
import { resizePhotoToDataUrl } from '../utils/imageResize';

interface ProfileModalProps {
  mode: AppMode;
  parentName: string;
  babyPhoto: string | null;
  pregnancy: PregnancyState;
  postbirth: PostBirthState;
  isStandalone?: boolean;
  canPromptInstall?: boolean;
  onTriggerInstall?: () => void;
  onClose: () => void;
  onOpenSync?: () => void;
  onReopenOnboarding: () => void;
  onUpdateIdentity: (parentName: string, babyPhoto: string | null) => void;
  onSavePregnancy: (data: {
    babyNickname: string;
    currentWeek: number;
    dueDate: string | null;
    feedingPlan: FeedingPlan;
  }) => void;
  onSavePostBirth: (baby: BabyProfile, nowMins: number, liveClock: boolean) => void;
  devMode?: boolean;
  onToggleDevMode?: () => void;
}

export function ProfileModal({
  mode,
  parentName: initParentName,
  babyPhoto: initPhoto,
  pregnancy,
  postbirth,
  isStandalone = false,
  canPromptInstall = false,
  onTriggerInstall,
  onClose,
  onOpenSync,
  onReopenOnboarding,
  onUpdateIdentity,
  onSavePregnancy,
  onSavePostBirth,
  devMode = false,
  onToggleDevMode
}: ProfileModalProps) {
  const [parentName, setParentName] = useState(initParentName || 'Mama');
  const [versionTaps, setVersionTaps] = useState(0);
  const [photo, setPhoto] = useState<string | null>(initPhoto);
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Pregnancy fields
  const [nick, setNick] = useState(pregnancy.babyNickname);
  const [dueDate, setDueDate] = useState<string>(pregnancy.dueDate || '');
  const [week, setWeek] = useState(pregnancy.currentWeek);
  const [feedPlan, setFeedPlan] = useState<FeedingPlan>(pregnancy.feedingPlan);

  // Post-Birth fields
  const [name, setName] = useState(postbirth.baby.name);
  const [birthDate, setBirthDate] = useState<string>(postbirth.baby.birthDate || '');
  const [babyDueDate, setBabyDueDate] = useState<string>(postbirth.baby.dueDate || '');
  const [months, setMonths] = useState(postbirth.baby.months);
  const [weeks, setWeeks] = useState(postbirth.baby.weeks);
  const [preemie, setPreemie] = useState(postbirth.baby.preemieWeeks);
  const [wake, setWake] = useState(minsToTimeInput(postbirth.baby.wakeTimeMins));
  const [liveClock, setLiveClock] = useState(postbirth.liveClock !== false);
  const [nowTime, setNowTime] = useState(minsToTimeInput(postbirth.nowMins));
  const [feedingType, setFeedingType] = useState<FeedingStyle>(postbirth.baby.feedingType);
  const [startedSolids, setStartedSolids] = useState(postbirth.baby.startedSolids);

  const baseUrl = import.meta.env.BASE_URL;
  const avatarPreview =
    photo || (mode === 'pregnancy' ? `${baseUrl}illustrations/pregnancy-bloom.jpg` : `${baseUrl}illustrations/nap-moon.jpg`);

  const liveGest = computeLiveGestation(dueDate || null, week);
  const liveBaby = computeLiveBabyAge(birthDate || null, babyDueDate || null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const url = await resizePhotoToDataUrl(f, 256, 0.85);
      setPhoto(url);
    } catch {
      // ignore invalid file
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateIdentity(parentName.trim() || 'Mama', photo);
    if (mode === 'pregnancy') {
      onSavePregnancy({
        babyNickname: nick.trim() || 'Baby',
        currentWeek: Math.max(4, Math.min(41, liveGest.week)),
        dueDate: dueDate || null,
        feedingPlan: feedPlan
      });
    } else {
      const nowD = new Date();
      const effectiveNow = liveClock ? nowD.getHours() * 60 + nowD.getMinutes() : timeInputToMins(nowTime);
      onSavePostBirth(
        {
          name: name.trim() || 'Baby',
          birthDate: birthDate || null,
          dueDate: babyDueDate || null,
          months: liveBaby ? liveBaby.months : Math.max(0, Math.min(24, months || 0)),
          weeks: liveBaby ? liveBaby.weeks : Math.max(0, Math.min(3, weeks || 0)),
          preemieWeeks:
            liveBaby && liveBaby.autoPreemieWeeks !== null
              ? liveBaby.autoPreemieWeeks
              : Math.max(0, Math.min(16, preemie || 0)),
          wakeTimeMins: timeInputToMins(wake),
          feedingType,
          startedSolids
        },
        effectiveNow,
        liveClock
      );
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel stack-md">
        <div className="row-between">
          <h2 className="card-title">
            {mode === 'pregnancy' ? 'Pregnancy & Due Date Profile' : "Baby's Profile & Dates"}
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Baby Photo Picker */}
        <div className="row-between" style={{ padding: '12px 14px', borderRadius: 18, background: 'var(--surface-subtle)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <img src={avatarPreview} alt="Baby preview" className="avatar-md" />
            <div>
              <strong style={{ fontSize: 13 }}>Baby Photo</strong>
              <div className="muted" style={{ fontSize: 12 }}>Saved privately on this device</div>
            </div>
          </div>
          <div className="row-wrap">
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleFileChange} />
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              {photo ? 'Change' : 'Upload'}
            </button>
            {photo && (
              <button type="button" className="btn btn-ghost" onClick={() => setPhoto(null)}>
                Remove
              </button>
            )}
          </div>
        </div>

        {/* Fullscreen Home Screen PWA + Family Sync Row */}
        <div className="row-between" style={{ padding: '12px 14px', borderRadius: 18, background: 'var(--tile-sleep-bg)', color: 'var(--tile-sleep-ink)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <img src={`${baseUrl}apple-touch-icon.png`} alt="Little Lull icon" style={{ width: 42, height: 42, borderRadius: 12, flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <strong style={{ fontSize: 13 }}>
                {isStandalone ? '✓ Running Fullscreen App' : 'Fullscreen App & Family Sync'}
              </strong>
              <div style={{ fontSize: 12, opacity: 0.85 }}>
                {isStandalone
                  ? 'Offline nursery mode active'
                  : canPromptInstall
                    ? 'Install fullscreen & sync devices'
                    : 'Safari: Share (↑) → Add to Home Screen'}
              </div>
            </div>
          </div>
          <div className="row-wrap">
            {onOpenSync && (
              <button
                type="button"
                className="soft-pill"
                onClick={() => {
                  onClose();
                  onOpenSync();
                }}
              >
                ⇄ Family Sync
              </button>
            )}
            {canPromptInstall && !isStandalone && onTriggerInstall && (
              <button type="button" className="btn btn-primary" onClick={onTriggerInstall}>
                Install
              </button>
            )}
          </div>
        </div>

        <form className="stack-md" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="prof-parent">Your Name / Role</label>
            <input id="prof-parent" className="input" value={parentName} onChange={e => setParentName(e.target.value)} required />
          </div>

          {mode === 'pregnancy' ? (
            <>
              <div className="field">
                <label htmlFor="prof-nick">Baby Nickname / Name</label>
                <input id="prof-nick" className="input" value={nick} onChange={e => setNick(e.target.value)} required />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="prof-duedate">Estimated Due Date (Live)</label>
                  <input
                    id="prof-duedate"
                    className="input tabular"
                    type="date"
                    value={dueDate}
                    onChange={e => setDueDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="prof-fp">Feeding Plan</label>
                  <select
                    id="prof-fp"
                    className="select"
                    value={feedPlan}
                    onChange={e => setFeedPlan(e.target.value as FeedingPlan)}
                  >
                    <option value="breast">Breastfeeding</option>
                    <option value="formula">Formula</option>
                    <option value="combo">Combo / Flexible</option>
                    <option value="undecided">Still deciding</option>
                  </select>
                </div>
              </div>

              {dueDate ? (
                <div className="row-between" style={{ padding: '10px 14px', borderRadius: 14, background: 'var(--tile-preg-bg)', color: 'var(--tile-preg-ink)', fontSize: 12.5 }}>
                  <span className="tabular" style={{ fontWeight: 700 }}>
                    ● Live: {liveGest.exactLabel} · Trimester {liveGest.trimester} ({liveGest.countdownLabel})
                  </span>
                  <button type="button" className="btn-link" style={{ fontSize: 12 }} onClick={() => setDueDate('')}>
                    Clear date
                  </button>
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="prof-wk">Or Rough Gestational Week (4–41)</label>
                  <input
                    id="prof-wk"
                    className="input tabular"
                    type="number"
                    min={4}
                    max={41}
                    value={week}
                    onChange={e => setWeek(parseInt(e.target.value, 10) || 4)}
                    required
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="field">
                <label htmlFor="pb-name">Baby's Name</label>
                <input id="pb-name" className="input" value={name} onChange={e => setName(e.target.value)} required />
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="pb-dob">Birth Date (Live Age)</label>
                  <input
                    id="pb-dob"
                    className="input tabular"
                    type="date"
                    value={birthDate}
                    onChange={e => setBirthDate(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label htmlFor="pb-duedate">Original Due Date (Optional / Preemie)</label>
                  <input
                    id="pb-duedate"
                    className="input tabular"
                    type="date"
                    value={babyDueDate}
                    onChange={e => setBabyDueDate(e.target.value)}
                  />
                </div>
              </div>

              {liveBaby ? (
                <div className="row-between" style={{ padding: '10px 14px', borderRadius: 14, background: 'var(--tile-sleep-bg)', color: 'var(--tile-sleep-ink)', fontSize: 12.5 }}>
                  <span className="tabular" style={{ fontWeight: 700 }}>
                    ● Live Age: {liveBaby.months}m {liveBaby.weeks}w {liveBaby.extraDays}d
                    {liveBaby.autoPreemieWeeks ? ` · ${liveBaby.autoPreemieWeeks}w preemie adjusted` : ''}
                  </span>
                  <button
                    type="button"
                    className="btn-link"
                    style={{ fontSize: 12 }}
                    onClick={() => {
                      setBirthDate('');
                      setBabyDueDate('');
                    }}
                  >
                    Enter manually
                  </button>
                </div>
              ) : (
                <div className="grid-3-compact">
                  <div className="field">
                    <label htmlFor="pb-mo">Months (0–24)</label>
                    <input
                      id="pb-mo"
                      className="input tabular"
                      type="number"
                      min={0}
                      max={24}
                      value={months}
                      onChange={e => setMonths(parseInt(e.target.value, 10) || 0)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pb-wk">Extra Weeks</label>
                    <input
                      id="pb-wk"
                      className="input tabular"
                      type="number"
                      min={0}
                      max={3}
                      value={weeks}
                      onChange={e => setWeeks(parseInt(e.target.value, 10) || 0)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="pb-pre">Preemie Wks</label>
                    <input
                      id="pb-pre"
                      className="input tabular"
                      type="number"
                      min={0}
                      max={16}
                      value={preemie}
                      onChange={e => setPreemie(parseInt(e.target.value, 10) || 0)}
                    />
                  </div>
                </div>
              )}

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="pb-wake">Morning Wake</label>
                  <input id="pb-wake" className="input tabular" type="time" value={wake} onChange={e => setWake(e.target.value)} required />
                </div>
                <div className="field">
                  <label htmlFor="pb-feed">Feeding Style</label>
                  <select
                    id="pb-feed"
                    className="select"
                    value={feedingType}
                    onChange={e => setFeedingType(e.target.value as FeedingStyle)}
                  >
                    <option value="breast">Breastfed</option>
                    <option value="formula">Formula</option>
                    <option value="combo">Combination</option>
                  </select>
                </div>
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={liveClock}
                  onChange={e => setLiveClock(e.target.checked)}
                />
                <span>Follow live local device clock (recommended)</span>
              </label>

              {!liveClock && (
                <div className="field">
                  <label htmlFor="pb-now">Custom Reference Clock (Preview Mode)</label>
                  <input id="pb-now" className="input tabular" type="time" value={nowTime} onChange={e => setNowTime(e.target.value)} required />
                </div>
              )}

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={startedSolids}
                  onChange={e => setStartedSolids(e.target.checked)}
                />
                <span>Started solid foods (recommended around 6 months+)</span>
              </label>
            </>
          )}

          <div className="modal-footer">
            <button
              type="button"
              className="btn-link"
              onClick={() => {
                onClose();
                onReopenOnboarding();
              }}
            >
              Re-open Welcome Onboarding
            </button>
            <div className="row-wrap">
              <button type="button" className="btn" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Changes
              </button>
            </div>
          </div>
        </form>

        <div style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="btn-link"
            style={{ fontSize: 11.5, color: 'var(--ink-soft)' }}
            onClick={() => {
              if (devMode) {
                onToggleDevMode?.();
                return;
              }
              const n = versionTaps + 1;
              setVersionTaps(n >= 7 ? 0 : n);
              if (n >= 7) onToggleDevMode?.();
            }}
          >
            Little Lull v{APP_VERSION}
            {devMode ? ' · Test Mode on (tap to turn off)' : versionTaps >= 3 ? ` · ${7 - versionTaps} more taps for Test Mode` : ''}
          </button>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 14, marginTop: 6, fontSize: 12 }}>
            <a
              href="https://jonathanpeterwu.github.io/napping-baby/privacy.html"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--ink-muted)' }}
            >
              Privacy Policy
            </a>
            <span style={{ color: 'var(--border-strong)' }}>·</span>
            <a
              href="https://jonathanpeterwu.github.io/napping-baby/support.html"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--ink-muted)' }}
            >
              Support
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ActionModalProps {
  mode: AppMode;
  selectedTrimester: 1 | 2 | 3;
  currentWeek: number;
  nowMins: number;
  defaultLogType: LogEventType;
  onClose: () => void;
  onAddTask: (trimester: 1 | 2 | 3, timing: string, title: string) => void;
  onAddLog: (type: LogEventType, startMins: number, endMins: number, detail: string) => void;
}

export function ActionModal({
  mode,
  selectedTrimester,
  currentWeek,
  nowMins,
  defaultLogType,
  onClose,
  onAddTask,
  onAddLog
}: ActionModalProps) {
  const [taskTitle, setTaskTitle] = useState('');
  const [taskTri, setTaskTri] = useState<1 | 2 | 3>(selectedTrimester);
  const [taskTiming, setTaskTiming] = useState(`Wk ${currentWeek}+`);

  const [logType, setLogType] = useState<LogEventType>(defaultLogType);
  const [startTime, setStartTime] = useState(
    minsToTimeInput(defaultLogType === 'nap' ? Math.max(0, nowMins - 45) : nowMins)
  );
  const [endTime, setEndTime] = useState(minsToTimeInput(nowMins));
  const [detail, setDetail] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'pregnancy') {
      if (taskTitle.trim()) onAddTask(taskTri, taskTiming.trim() || `Wk ${currentWeek}+`, taskTitle.trim());
    } else {
      const s = timeInputToMins(startTime);
      let en = s;
      if (logType === 'nap') {
        en = timeInputToMins(endTime);
        if (en <= s) en = s + 30;
      } else if (logType === 'feed' || logType === 'solids') {
        en = s + 20;
      }
      const note =
        detail.trim() ||
        (logType === 'nap'
          ? 'Logged nap'
          : logType === 'solids'
            ? 'Solid meal'
            : logType === 'wake'
              ? 'Morning wake-up'
              : 'Milk feed');
      onAddLog(logType, s, en, note);
    }
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel stack-md">
        <div className="row-between">
          <h2 className="card-title">
            {mode === 'pregnancy' ? 'Add Custom Trimester Task' : 'Log Nap, Feed, Solids, or Wake'}
          </h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>

        <form className="stack-md" onSubmit={handleSubmit}>
          {mode === 'pregnancy' ? (
            <>
              <div className="field">
                <label htmlFor="task-title-in">Task or Milestone</label>
                <input
                  id="task-title-in"
                  className="input"
                  placeholder="e.g., Tour birth center or wash newborn sleep sacks"
                  value={taskTitle}
                  onChange={e => setTaskTitle(e.target.value)}
                  required
                />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="task-tri-in">Trimester</label>
                  <select
                    id="task-tri-in"
                    className="select"
                    value={taskTri}
                    onChange={e => setTaskTri(parseInt(e.target.value, 10) as 1 | 2 | 3)}
                  >
                    <option value={1}>Trimester 1 (Wks 1–13)</option>
                    <option value={2}>Trimester 2 (Wks 14–27)</option>
                    <option value={3}>Trimester 3 (Wks 28–40)</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="task-time-in">Timing</label>
                  <input
                    id="task-time-in"
                    className="input"
                    value={taskTiming}
                    onChange={e => setTaskTiming(e.target.value)}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="field">
                <label htmlFor="log-type-in">Event Type</label>
                <select
                  id="log-type-in"
                  className="select"
                  value={logType}
                  onChange={e => setLogType(e.target.value as LogEventType)}
                >
                  <option value="nap">Nap</option>
                  <option value="feed">Milk Feed</option>
                  <option value="solids">Solid Meal</option>
                  <option value="wake">Morning Wake-Up</option>
                </select>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label htmlFor="log-start-in">Start Time</label>
                  <input
                    id="log-start-in"
                    className="input tabular"
                    type="time"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    required
                  />
                </div>
                {logType === 'nap' && (
                  <div className="field">
                    <label htmlFor="log-end-in">End Time</label>
                    <input
                      id="log-end-in"
                      className="input tabular"
                      type="time"
                      value={endTime}
                      onChange={e => setEndTime(e.target.value)}
                    />
                  </div>
                )}
              </div>
              <div className="field">
                <label htmlFor="log-note-in">Notes / Amount</label>
                <input
                  id="log-note-in"
                  className="input"
                  placeholder="e.g., 5 oz bottle, 18 min nursing, or crib nap"
                  value={detail}
                  onChange={e => setDetail(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="modal-footer" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              {mode === 'pregnancy' ? 'Add to Roadmap' : 'Add to Schedule'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SummaryModalProps {
  title: string;
  content: string;
  babyName?: string;
  onClose: () => void;
}

export function SummaryModal({ title, content, babyName = 'Baby', onClose }: SummaryModalProps) {
  const [status, setStatus] = useState('');
  const canPrint = !isNativeApp() && typeof window !== 'undefined' && typeof window.print === 'function';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setStatus('Copied to clipboard!');
    } catch {
      setStatus('');
    }
  };

  const handlePrint = () => {
    const ok = printReport(buildReportHtml(title, babyName, content));
    setStatus(ok ? 'Choose “Save as PDF” in the print dialog to keep a copy.' : 'Printing isn’t available here — try Share.');
  };

  const handleShare = async () => {
    const result = await shareReport(`${title} — ${babyName}`, content);
    setStatus(result === 'copied' ? 'Copied to clipboard — paste into a text or email.' : '');
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal-panel stack-md" style={{ maxWidth: 560 }}>
        <div className="row-between">
          <h2 className="card-title">{title}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            ✕
          </button>
        </div>
        <pre className="summary-pre">{content}</pre>
        <div className="modal-footer">
          <span style={{ color: 'var(--success)', fontSize: 12.5 }}>{status}</span>
          <div className="row-wrap">
            <button type="button" className="btn" onClick={handleCopy}>
              Copy
            </button>
            <button type="button" className="btn" onClick={handleShare}>
              Share
            </button>
            {canPrint && (
              <button type="button" className="btn btn-primary" onClick={handlePrint}>
                Print / PDF
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
