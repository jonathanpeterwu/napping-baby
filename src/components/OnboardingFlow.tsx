import { useRef, useState } from 'react';
import { getWeekMilestone } from '../data/pregnancyData';
import { triggerHaptic } from '../engine/nativeBridge';
import { minsToTimeInput, timeInputToMins } from '../engine/scheduleEngine';
import type { AppMode, BabyProfile, FeedingPlan, FeedingStyle } from '../types';
import {
  computeDueDateFromWeek,
  computeLiveBabyAge,
  computeLiveGestation
} from '../utils/gestationCalendar';
import { resizePhotoToDataUrl } from '../utils/imageResize';

export interface OnboardingPayload {
  mode: AppMode;
  parentName: string;
  babyName: string;
  babyPhoto: string | null;
  currentWeek: number;
  dueDate: string | null;
  feedingPlan: FeedingPlan;
  baby: BabyProfile;
}

interface OnboardingFlowProps {
  initialMode: AppMode;
  initialParentName: string;
  initialBabyName: string;
  initialPhoto: string | null;
  initialWeek: number;
  initialDueDate?: string | null;
  initialBaby: BabyProfile;
  onComplete: (payload: OnboardingPayload) => void;
  onSkip: () => void;
}

export function OnboardingFlow({
  initialMode,
  initialParentName,
  initialBabyName,
  initialPhoto,
  initialWeek,
  initialDueDate,
  initialBaby,
  onComplete,
  onSkip
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [mode, setMode] = useState<AppMode>(initialMode);
  const [parentName, setParentName] = useState(initialParentName || 'Mama');
  const [babyName, setBabyName] = useState(initialBabyName || 'Maya');
  const [babyPhoto, setBabyPhoto] = useState<string | null>(initialPhoto);
  const [photoError, setPhotoError] = useState('');

  // Pregnancy fields (Exact Due Date default, with week-estimate option)
  const [useDueDate, setUseDueDate] = useState(true);
  const [pregDueDate, setPregDueDate] = useState<string>(
    initialDueDate || computeDueDateFromWeek(initialWeek || 24)
  );
  const [currentWeek, setCurrentWeek] = useState(initialWeek || 24);
  const [feedingPlan, setFeedingPlan] = useState<FeedingPlan>('combo');

  // Post-birth fields (Exact Birth Date + optional Original Due Date, or manual age)
  const [birthDate, setBirthDate] = useState<string>(initialBaby.birthDate || '');
  const [babyDueDate, setBabyDueDate] = useState<string>(initialBaby.dueDate || '');
  const [months, setMonths] = useState(initialBaby.months);
  const [weeks, setWeeks] = useState(initialBaby.weeks);
  const [preemieWeeks, setPreemieWeeks] = useState(initialBaby.preemieWeeks);
  const [wakeTime, setWakeTime] = useState(minsToTimeInput(initialBaby.wakeTimeMins));
  const [feedingType, setFeedingType] = useState<FeedingStyle>(initialBaby.feedingType);
  const [startedSolids, setStartedSolids] = useState(initialBaby.startedSolids);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const baseUrl = import.meta.env.BASE_URL;

  const presets = [
    { label: 'Sleepy Bunny', url: `${baseUrl}illustrations/nap-moon.jpg` },
    { label: 'Peach Blossom', url: `${baseUrl}illustrations/pregnancy-bloom.jpg` },
    { label: 'Cozy Bowl', url: `${baseUrl}illustrations/feeding-cozy.jpg` }
  ];

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');
    try {
      const dataUrl = await resizePhotoToDataUrl(file, 256, 0.85);
      setBabyPhoto(dataUrl);
      void triggerHaptic('light');
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Unable to load that image.');
    }
  };

  const liveGest = computeLiveGestation(useDueDate ? pregDueDate : null, currentWeek);
  const liveBaby = computeLiveBabyAge(birthDate || null, babyDueDate || null);

  const handleFinish = () => {
    void triggerHaptic('medium');
    const cleanBaby = babyName.trim() || 'Baby';
    const cleanParent = parentName.trim() || 'Mama';
    const effectivePregWeek = Math.max(4, Math.min(41, liveGest.week));
    const finalMonths = liveBaby ? liveBaby.months : Math.max(0, Math.min(24, months));
    const finalWeeks = liveBaby ? liveBaby.weeks : Math.max(0, Math.min(3, weeks));
    const finalPreemie =
      liveBaby && liveBaby.autoPreemieWeeks !== null
        ? liveBaby.autoPreemieWeeks
        : Math.max(0, Math.min(16, preemieWeeks));

    onComplete({
      mode,
      parentName: cleanParent,
      babyName: cleanBaby,
      babyPhoto,
      currentWeek: effectivePregWeek,
      dueDate: useDueDate && pregDueDate ? pregDueDate : null,
      feedingPlan,
      baby: {
        name: cleanBaby,
        birthDate: birthDate || null,
        dueDate: babyDueDate || null,
        months: finalMonths,
        weeks: finalWeeks,
        preemieWeeks: finalPreemie,
        wakeTimeMins: timeInputToMins(wakeTime),
        feedingType,
        startedSolids
      }
    });
  };

  const previewAvatar =
    babyPhoto ||
    (mode === 'pregnancy' ? `${baseUrl}illustrations/pregnancy-bloom.jpg` : `${baseUrl}illustrations/nap-moon.jpg`);
  const milestone = getWeekMilestone(liveGest.week);

  return (
    <div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboard-heading">
      <div className="onboarding-card stack-md">
        {/* Top Progress Dots & Skip */}
        <div className="row-between">
          <div className="onboard-dots" aria-label={`Step ${step} of 3`}>
            {[1, 2, 3].map(n => (
              <span key={n} className={`onboard-dot ${step >= n ? 'active' : ''}`} />
            ))}
          </div>
          <button type="button" className="btn btn-ghost" onClick={onSkip}>
            Skip for now
          </button>
        </div>

        {/* STEP 1: Choose Journey Stage */}
        {step === 1 && (
          <div className="stack-md">
            <div style={{ textAlign: 'center' }} className="stack-sm">
              <img
                src={`${baseUrl}illustrations/pregnancy-bloom.jpg`}
                alt="NurtureRhythm peach blossom"
                className="nursery-art-lg"
                style={{ margin: '0 auto' }}
              />
              <h2 id="onboard-heading" style={{ fontSize: '1.55rem', lineHeight: 1.2 }}>
                Welcome to NurtureRhythm
              </h2>
              <p className="muted">
                A calm, evidence-based companion from your first trimester through toddler naps. Where are you today?
              </p>
            </div>

            <div className="stack-sm">
              <button
                type="button"
                className={`onboard-choice ${mode === 'pregnancy' ? 'selected' : ''}`}
                onClick={() => setMode('pregnancy')}
              >
                <img
                  src={`${baseUrl}illustrations/pregnancy-bloom.jpg`}
                  alt="Expecting illustration"
                  className="onboard-choice-art"
                />
                <div className="stack-sm" style={{ gap: 2, textAlign: 'left' }}>
                  <div className="row-wrap">
                    <strong style={{ fontSize: 15 }}>I'm Expecting</strong>
                    <span className="badge badge-success">Free All 3 Trimesters</span>
                  </div>
                  <span className="muted">
                    Live due-date countdown, week-by-week milestones, nutrition, kick counter &amp; birth prep.
                  </span>
                </div>
              </button>

              <button
                type="button"
                className={`onboard-choice ${mode === 'postbirth' ? 'selected' : ''}`}
                onClick={() => setMode('postbirth')}
              >
                <img
                  src={`${baseUrl}illustrations/nap-moon.jpg`}
                  alt="Sleeping bunny illustration"
                  className="onboard-choice-art"
                />
                <div className="stack-sm" style={{ gap: 2, textAlign: 'left' }}>
                  <strong style={{ fontSize: 15 }}>Baby Is Here (0–24 months)</strong>
                  <span className="muted">
                    SweetSpot nap suggestions, live nap timer, feeding rhythm, sleep sounds &amp; first foods.
                  </span>
                </div>
              </button>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', padding: '12px 18px' }}
              onClick={() => setStep(2)}
            >
              Continue →
            </button>
          </div>
        )}

        {/* STEP 2: Baby's Name & Photo Upload */}
        {step === 2 && (
          <div className="stack-md">
            <div style={{ textAlign: 'center' }} className="stack-sm">
              <h2 id="onboard-heading" style={{ fontSize: '1.45rem', lineHeight: 1.2 }}>
                Meet your little one
              </h2>
              <p className="muted">
                Add {mode === 'pregnancy' ? 'a bump/ultrasound photo or pick a keepsake icon' : "your baby's photo"} and
                name so every card feels like home.
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <div className="photo-ring">
                <img src={previewAvatar} alt="Baby preview" className="photo-ring-img" />
              </div>

              <input
                ref={fileRef}
                id="onboard-photo-input"
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handlePhotoUpload}
              />

              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <button type="button" className="btn btn-primary" onClick={() => fileRef.current?.click()}>
                  {babyPhoto ? 'Change Photo' : 'Upload Baby Photo'}
                </button>
                {babyPhoto && (
                  <button type="button" className="btn" onClick={() => setBabyPhoto(null)}>
                    Remove
                  </button>
                )}
              </div>

              <div className="row-wrap" style={{ justifyContent: 'center' }}>
                <span className="muted" style={{ fontSize: 12 }}>
                  Or pick a nursery keepsake:
                </span>
                {presets.map(p => (
                  <button
                    key={p.label}
                    type="button"
                    className={`cue-pill ${babyPhoto === p.url ? 'active' : ''}`}
                    onClick={() => setBabyPhoto(p.url)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              {photoError && <span style={{ color: 'var(--error)', fontSize: 12 }}>{photoError}</span>}
            </div>

            <div className="grid-2">
              <div className="field">
                <label htmlFor="onboard-baby-name">
                  {mode === 'pregnancy' ? "Baby's Name or Nickname" : "Baby's Name"}
                </label>
                <input
                  id="onboard-baby-name"
                  className="input"
                  maxLength={32}
                  placeholder={mode === 'pregnancy' ? 'e.g., Baby Maya or Little Bean' : 'e.g., Maya'}
                  value={babyName}
                  onChange={e => setBabyName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="onboard-parent-name">What should we call you?</label>
                <input
                  id="onboard-parent-name"
                  className="input"
                  maxLength={32}
                  placeholder="e.g., Mama, Dad, Alex"
                  value={parentName}
                  onChange={e => setParentName(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setStep(1)}>
                ← Back
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                Next: Stage Details →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Stage-Specific Live Dates */}
        {step === 3 && (
          <div className="stack-lg">
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
              <img src={previewAvatar} alt="Baby avatar" className="avatar-md" style={{ width: 60, height: 60 }} />
              <h2 id="onboard-heading" style={{ fontSize: '1.42rem', lineHeight: 1.25 }}>
                Personalize for {babyName.trim() || 'Baby'}
              </h2>
              <p className="muted" style={{ maxWidth: 400 }}>
                {mode === 'pregnancy'
                  ? 'Enter your due date so exact weeks & days update live automatically.'
                  : 'Enter birth date (or age) & feeding style so nap windows calibrate live.'}
              </p>
            </div>

            {mode === 'pregnancy' ? (
              <div className="stack-md">
                {useDueDate ? (
                  <div className="field">
                    <div className="row-between">
                      <label htmlFor="onboard-duedate" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-muted)' }}>
                        Estimated Due Date (EDD)
                      </label>
                      <button
                        type="button"
                        className="btn-link"
                        style={{ fontSize: 12 }}
                        onClick={() => setUseDueDate(false)}
                      >
                        Estimate by week instead
                      </button>
                    </div>
                    <input
                      id="onboard-duedate"
                      className="input tabular"
                      type="date"
                      value={pregDueDate}
                      onChange={e => setPregDueDate(e.target.value)}
                    />
                  </div>
                ) : (
                  <div className="stack-sm">
                    <div className="row-between">
                      <label htmlFor="onboard-week" style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-muted)' }}>
                        Rough Gestational Week
                      </label>
                      <button
                        type="button"
                        className="btn-link"
                        style={{ fontSize: 12 }}
                        onClick={() => {
                          setPregDueDate(computeDueDateFromWeek(currentWeek));
                          setUseDueDate(true);
                        }}
                      >
                        Use exact Due Date instead
                      </button>
                    </div>
                    <input
                      id="onboard-week"
                      className="range-input"
                      type="range"
                      min={4}
                      max={41}
                      value={currentWeek}
                      onChange={e => setCurrentWeek(parseInt(e.target.value, 10))}
                    />
                  </div>
                )}

                <div className="tile tile-preg stack-sm" style={{ padding: '14px 16px' }}>
                  <div className="row-between">
                    <strong className="tabular" style={{ fontSize: 14 }}>
                      {liveGest.exactLabel} · Trimester {liveGest.trimester}
                    </strong>
                    <span className="tabular" style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85 }}>
                      {liveGest.countdownLabel}
                    </span>
                  </div>
                  <p style={{ fontSize: 12.5, opacity: 0.88 }}>
                    Size of a <strong>{milestone.size}</strong> — {milestone.dev}
                  </p>
                </div>

                <div className="field">
                  <label htmlFor="onboard-feedplan">Feeding plans after birth (no pressure!)</label>
                  <select
                    id="onboard-feedplan"
                    className="select"
                    value={feedingPlan}
                    onChange={e => setFeedingPlan(e.target.value as FeedingPlan)}
                  >
                    <option value="breast">Breastfeeding</option>
                    <option value="formula">Formula</option>
                    <option value="combo">Combination / Flexible</option>
                    <option value="undecided">Still deciding</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="stack-md">
                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="onboard-dob">Baby's Birth Date (Live Age)</label>
                    <input
                      id="onboard-dob"
                      className="input tabular"
                      type="date"
                      value={birthDate}
                      onChange={e => setBirthDate(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="onboard-orig-due">Original Due Date (Optional / Preemie)</label>
                    <input
                      id="onboard-orig-due"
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
                      <label htmlFor="onboard-mo">Months (0–24)</label>
                      <input
                        id="onboard-mo"
                        className="input tabular"
                        type="number"
                        min={0}
                        max={24}
                        value={months}
                        onChange={e => setMonths(parseInt(e.target.value, 10) || 0)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="onboard-wk">Extra Weeks</label>
                      <input
                        id="onboard-wk"
                        className="input tabular"
                        type="number"
                        min={0}
                        max={3}
                        value={weeks}
                        onChange={e => setWeeks(parseInt(e.target.value, 10) || 0)}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="onboard-pre">Preemie Wks</label>
                      <input
                        id="onboard-pre"
                        className="input tabular"
                        type="number"
                        min={0}
                        max={16}
                        value={preemieWeeks}
                        onChange={e => setPreemieWeeks(parseInt(e.target.value, 10) || 0)}
                      />
                    </div>
                  </div>
                )}

                <div className="grid-2">
                  <div className="field">
                    <label htmlFor="onboard-wake">Usual Morning Wake</label>
                    <input
                      id="onboard-wake"
                      className="input tabular"
                      type="time"
                      value={wakeTime}
                      onChange={e => setWakeTime(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="onboard-feed">Feeding Style</label>
                    <select
                      id="onboard-feed"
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
                    checked={startedSolids}
                    onChange={e => setStartedSolids(e.target.checked)}
                  />
                  <span>We've started solid foods (~6 months+)</span>
                </label>
              </div>
            )}

            <div className="modal-footer">
              <button type="button" className="btn" onClick={() => setStep(2)}>
                ← Back
              </button>
              <button
                id="onboard-finish-btn"
                type="button"
                className="btn btn-primary"
                style={{ padding: '11px 20px' }}
                onClick={handleFinish}
              >
                Start {babyName.trim() || 'Baby'}'s Plan →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
