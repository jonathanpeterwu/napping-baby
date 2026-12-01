import { formatAgeText } from '../engine/scheduleEngine';
import type { AppMode, PostBirthState, PregnancyState } from '../types';

interface HeaderProps {
  mode: AppMode;
  theme: 'light' | 'dark';
  parentName: string;
  babyPhoto: string | null;
  pregnancy: PregnancyState;
  postbirth: PostBirthState;
  onModeChange: (mode: AppMode) => void;
  onToggleTheme: () => void;
  onOpenProfile: () => void;
  onOpenPricing: () => void;
}

export function Header({
  mode,
  theme,
  parentName,
  babyPhoto,
  pregnancy,
  postbirth,
  onModeChange,
  onToggleTheme,
  onOpenProfile,
  onOpenPricing
}: HeaderProps) {
  const isPreg = mode === 'pregnancy';
  const baseUrl = import.meta.env.BASE_URL;
  const avatarSrc =
    babyPhoto || (isPreg ? `${baseUrl}illustrations/pregnancy-bloom.jpg` : `${baseUrl}illustrations/nap-moon.jpg`);

  const title = isPreg
    ? `${pregnancy.babyNickname} · Wk ${pregnancy.currentWeek}`
    : `${postbirth.baby.name} · ${formatAgeText(postbirth.baby)}`;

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
            <div className="profile-greeting-sub">Good morning, {parentName}</div>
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
