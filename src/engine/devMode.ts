/**
 * Test Mode — hidden developer/QA tools.
 * Turn on with `?dev=1` in the URL (or tap the version label in Profile 7 times).
 * Turn off with `?dev=0` or the "Exit Test Mode" button.
 */
export const APP_VERSION = '1.0.0';

const DEV_KEY = 'nurturerhythm_dev_mode';

export function readDevMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const param = new URLSearchParams(window.location.search).get('dev');
    if (param === '1' || param === 'true') localStorage.setItem(DEV_KEY, '1');
    if (param === '0' || param === 'false') localStorage.removeItem(DEV_KEY);
    return localStorage.getItem(DEV_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDevMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(DEV_KEY, '1');
    else localStorage.removeItem(DEV_KEY);
  } catch {
    // storage blocked — Test Mode just won't persist
  }
}
