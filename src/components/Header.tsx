import { formatAgeText, formatClock } from '../engine/scheduleEngine';
import type { AppMode, PostBirthState, PregnancyState } from '../types';
import { computeLiveGestation } from '../utils/gestationCalendar';

interface HeaderProps {
  mode: AppMode;
  theme: 'light' | 'dark';
  parentName: string;
  babyPhoto: string | null;
  pregnancy: PregnancyState;
  postbirth: PostBirthState;
  syncEnabled: boolean;
  syncConnected: boolean;
  onModeChange: (mode: AppMode) => void;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onOpenSync: () => void;
  onOpenPricing: () => void;
}

function getWarmGreeting(mins: number, parentName: string): string {
  const hour = Math.floor((((mins % 1440) + 1440) % 1440) / 60);
  if (hour >= 4 && hour < 12) return `Good morning, ${parentName}`;
  if (hour >= 12 && hour < 17) return `Good afternoon, ${parentName}`;
  if (hour >= 17 && hour < 21) return `Good evening, ${parentName}`;
  return `You're doing great tonight, ${parentName}`;
}

export function Header({
  mode,
  theme,
  parentName,
  babyPhoto,
  pregnancy,
  postbirth,
  syncEnabled,
  syncConnected,
  onModeChange,
  onToggleTheme,
  onOpenProfile,
  onOpenSync,
  onOpenPricing
}: HeaderProps) {
  const isPreg = mode === 'pregnancy';
  const baseUrl = import.meta.env.BASE_URL;
  const avatarSrc =
    babyPhoto || (isPreg ? `${baseUrl}illustrations/pregnancy-bloom.jpg` : `${baseUrl}illustrations/nap-moon.jpg`);

  const gest = computeLiveGestation(pregnancy.dueDate, pregnancy.currentWeek);
  const title = isPreg
    ? `${pregnancy.babyNickname} · ${gest.shortLabel}`
    : `${postbirth.baby.name} · ${formatAgeText(postbirth.baby)}`;

  const greeting = getWarmGreeting(postbirth.nowMins, parentName);
  const subText = !isPreg && postbirth.liveClock !== false
    ? `${greeting} · ${formatClock(postbirth.nowMins)}`
    : greeting;

  return (
    <header className="app-container">
      <div className="airy-header">
        <button
          id="profile-pill-btn"
          type="button"
          className="profile-hero-btn"
          onClick={onOpenProfile}
          title="Edit baby name & photo"
        >
          <img src={avatarSrc} alt="Baby portrait" className="profile-hero-avatar" />
          <div style={{ minWidth: 0 }}>
            <div className="profile-greeting-sub tabular">{subText}</div>
            <h1 className="profile-greeting-title tabular">{title}</h1>
          </div>
        </button>

        <div className="header-right">
          <div className="mode-switch" role="tablist" aria-label="Stage">
            <button
              id="mode-postbirth-tab"
              type="button"
              role="tab"
              aria-selected={!isPreg}
              className={`mode-btn ${!isPreg ? 'active' : ''}`}
              onClick={() => onModeChange('postbirth')}
            >
              Baby
            </button>
            <button
              id="mode-pregnancy-tab"
              type="button"
              role="tab"
              aria-selected={isPreg}
              className={`mode-btn ${isPreg ? 'active' : ''}`}
              onClick={() => onModeChange('pregnancy')}
            >
              Pregnancy
            </button>
          </div>

          <button
            id="family-sync-btn"
            type="button"
            className="icon-circle-btn"
            style={{ position: 'relative' }}
            title={syncEnabled ? 'Family Sync active' : 'Sync with partner or Nursery iPad'}
            aria-label="Family Sync"
            onClick={onOpenSync}
          >
            ⇄
            {syncEnabled && (
              <span
                style={{
                  position: 'absolute',
                  top: 5,
                  right: 5,
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: syncConnected ? 'var(--success)' : 'var(--warning)'
                }}
              />
            )}
          </button>

          <button
            id="theme-toggle-btn"
            type="button"
            className="icon-circle-btn"
            title="Toggle 3 AM night mode"
            aria-label="Toggle 3 AM night mode"
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>

          <button
            id="plans-btn"
            type="button"
            className="btn btn-ghost"
            style={{ display: 'none' }}
            onClick={onOpenPricing}
          >
            Plans
          </button>
        </div>
      </div>
    </header>
  );
}
