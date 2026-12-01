import { useRef, useState } from 'react';
import { getTrimesterForWeek, getWeekMilestone } from '../data/pregnancyData';
import { triggerHaptic } from '../engine/nativeBridge';
import { minsToTimeInput, timeInputToMins } from '../engine/scheduleEngine';
import type { AppMode, BabyProfile, FeedingPlan, FeedingStyle } from '../types';
import { resizePhotoToDataUrl } from '../utils/imageResize';

export interface OnboardingPayload {
  mode: AppMode;
  parentName: string;
  babyName: string;
  babyPhoto: string | null;
  currentWeek: number;
  feedingPlan: FeedingPlan;
  baby: BabyProfile;
}

interface OnboardingFlowProps {
  initialMode: AppMode;
  initialParentName: string;
  initialBabyName: string;
  initialPhoto: string | null;
  initialWeek: number;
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

  // Pregnancy fields
  const [currentWeek, setCurrentWeek] = useState(initialWeek || 24);
  const [feedingPlan, setFeedingPlan] = useState<FeedingPlan>('combo');

  // Post-birth fields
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

  const handleFinish = () => {
    void triggerHaptic('medium');
    const cleanBaby = babyName.trim() || 'Baby';
    const cleanParent = parentName.trim() || 'Mama';
    onComplete({
      mode,
      parentName: cleanParent,
      babyName: cleanBaby,
      babyPhoto,
      currentWeek: Math.max(4, Math.min(41, currentWeek)),
      feedingPlan,
      baby: {
        name: cleanBaby,
        months: Math.max(0, Math.min(24, months)),
        weeks: Math.max(0, Math.min(3, weeks)),
        preemieWeeks: Math.max(0, Math.min(16, preemieWeeks)),
        wakeTimeMins: timeInputToMins(wakeTime),
        feedingType,
        startedSolids
      }
    });
  };

  const previewAvatar =
    babyPhoto || (mode === 'pregnancy' ? `${baseUrl}illustrations/pregnancy-bloom.jpg` : `${baseUrl}illustrations/nap-moon.jpg`);
  const milestone = getWeekMilestone(currentWeek);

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
                    Week-by-week milestones, gentle checklists, nutrition, kick counter &amp; birth prep.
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

            <button type="button" className="btn btn-primary" style={{ width: '100%', padding: '12px 18px' }} onClick={() => setStep(2)}>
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

            {/* Photo Upload Circle */}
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
              {photoError && (
                <span style={{ color: 'var(--error)', fontSize: 12 }}>{photoError}</span>
              )}
            </div>

            {/* Name Inputs */}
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

            <div className="row-between">
              <button type="button" className="btn" onClick={() => setStep(1)}>
                ← Back
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep(3)}>
                Next: Stage Details →
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Stage-Specific Details */}
        {step === 3 && (
          <div className="stack-md">
            <div className="row-wrap" style={{ justifyContent: 'center', gap: 12 }}>
              <img src={previewAvatar} alt="Baby avatar" className="avatar-md" />
              <div>
                <h2 id="onboard-heading" style={{ fontSize: '1.35rem', lineHeight: 1.2 }}>
                  Personalize for {babyName.trim() || 'Baby'}
                </h2>
                <p className="muted">
                  {mode === 'pregnancy'
                    ? 'Set your current week so milestones and nutrition match.'
                    : 'Tell us age & feeding style so nap and feed windows calibrate right away.'}
                </p>
              </div>
            </div>

            {mode === 'pregnancy' ? (
              <div className="stack-md">
                <div className="card card-pad stack-sm" style={{ background: 'var(--surface-subtle)' }}>
                  <div className="row-between">
                    <label htmlFor="onboard-week" style={{ fontWeight: 600 }}>
                      Current Week: <span className="tabular">Week {currentWeek} (Trimester {getTrimesterForWeek(currentWeek)})</span>
                    </label>
                    <span className="muted tabular">{Math.max(0, (40 - currentWeek) * 7)} days to go</span>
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
                  <p className="muted">Size of a <strong>{milestone.size}</strong> — {milestone.dev}</p>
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
              <div className="stack-sm">
                <div className="grid-3">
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

                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', paddingTop: 4 }}>
                  <input
                    type="checkbox"
                    checked={startedSolids}
                    onChange={e => setStartedSolids(e.target.checked)}
                    style={{ accentColor: 'var(--primary)' }}
                  />
                  <span>We've started solid foods (~6 months+)</span>
                </label>
              </div>
            )}

            <div className="row-between" style={{ paddingTop: 6 }}>
              <button type="button" className="btn" onClick={() => setStep(2)}>
                ← Back
              </button>
              <button id="onboard-finish-btn" type="button" className="btn btn-primary" onClick={handleFinish}>
                Start {babyName.trim() || 'Baby'}'s Plan →
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
