import { getTrimesterForWeek } from '../data/pregnancyData';
import { formatAgeText, formatClock } from '../engine/scheduleEngine';
import type { AppMode, PostBirthState, PregnancyState } from '../types';

interface HeaderProps {
  mode: AppMode;
  theme: 'light' | 'dark';
  babyPhoto: string | null;
  pregnancy: PregnancyState;
  postbirth: PostBirthState;
  onModeChange: (mode: AppMode) => void;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onOpenPricing: () => void;
  onPrimaryAction: () => void;
}

export function Header({
  mode,
  theme,
  babyPhoto,
  pregnancy,
  postbirth,
  onModeChange,
  onToggleTheme,
  onOpenProfile,
  onOpenPricing,
  onPrimaryAction
}: HeaderProps) {
  const isPreg = mode === 'pregnancy';
  const tri = getTrimesterForWeek(pregnancy.currentWeek);
  const daysLeft = Math.max(0, (40 - pregnancy.currentWeek) * 7);
  const baseUrl = import.meta.env.BASE_URL;
  const avatarSrc =
    babyPhoto || (isPreg ? `${baseUrl}illustrations/pregnancy-bloom.jpg` : `${baseUrl}illustrations/nap-moon.jpg`);

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
            </svg>
          </div>
          <div>
            <h1 className="brand-title">NurtureRhythm</h1>
            <div className="brand-sub">Free 3-Trimester &amp; Post-Birth AI Planner</div>
          </div>
        </div>

        <div className="mode-switch" role="tablist" aria-label="Journey stage">
          <button
            id="mode-pregnancy-tab"
            type="button"
            role="tab"
            aria-selected={isPreg}
            className={`mode-btn ${isPreg ? 'active' : ''}`}
            onClick={() => onModeChange('pregnancy')}
          >
            3-Trimester Plan · Free
          </button>
          <button
            id="mode-postbirth-tab"
            type="button"
            role="tab"
            aria-selected={!isPreg}
            className={`mode-btn ${!isPreg ? 'active' : ''}`}
            onClick={() => onModeChange('postbirth')}
          >
            Post-Birth · 0–24m
          </button>
        </div>

        <div className="header-actions">
          <button
            id="profile-pill-btn"
            type="button"
            className="btn btn-pill tabular"
            style={{ paddingLeft: 6 }}
            onClick={onOpenProfile}
          >
            <img src={avatarSrc} alt="Baby avatar" className="avatar-sm" />
            <span>
              {isPreg
                ? `Week ${pregnancy.currentWeek} · T${tri} · ${daysLeft === 0 ? 'Due' : `${daysLeft}d left`}`
                : `${postbirth.baby.name} · ${formatAgeText(postbirth.baby)} · ${formatClock(postbirth.nowMins)}`}
            </span>
          </button>

          <button id="plans-btn" type="button" className="btn btn-ghost" onClick={onOpenPricing}>
            Plans
          </button>

          <button
            id="theme-toggle-btn"
            type="button"
            className="btn btn-ghost"
            title="Switch light/dark theme"
            aria-label="Switch light or dark theme"
            onClick={onToggleTheme}
          >
            {theme === 'dark' ? '☀' : '☾'}
          </button>

          <button id="header-primary-btn" type="button" className="btn btn-primary" onClick={onPrimaryAction}>
            + {isPreg ? 'Add Task' : 'Log Event'}
          </button>
        </div>
      </div>
    </header>
  );
}
