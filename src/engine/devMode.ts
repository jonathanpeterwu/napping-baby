/**
 * Test Mode — hidden developer/QA tools.
 * Turn on with `?dev=1` in the URL (or tap the version label in Profile 7 times).
 * Turn off with `?dev=0` or the "Exit Test Mode" button.
 */
export const APP_VERSION = '1.0.0';

const DEV_KEY = 'nurturerhythm_dev_mode';
const SANDBOX_FLAG_KEY = 'nurturerhythm_sandbox_mode';
export const SANDBOX_STORAGE_KEY = 'nurturerhythm_sandbox_state_v1';

export function readDevMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const param = new URLSearchParams(window.location.search).get('dev');
    if (param === '1' || param === 'true') localStorage.setItem(DEV_KEY, '1');
    if (param === '0' || param === 'false') {
      localStorage.removeItem(DEV_KEY);
      localStorage.removeItem(SANDBOX_FLAG_KEY);
    }
    return localStorage.getItem(DEV_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeDevMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(DEV_KEY, '1');
    else {
      localStorage.removeItem(DEV_KEY);
      localStorage.removeItem(SANDBOX_FLAG_KEY);
    }
  } catch {
    // storage blocked — Test Mode just won't persist
  }
}

export function readSandboxMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(DEV_KEY) === '1' && localStorage.getItem(SANDBOX_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeSandboxMode(on: boolean): void {
  try {
    if (on) localStorage.setItem(SANDBOX_FLAG_KEY, '1');
    else localStorage.removeItem(SANDBOX_FLAG_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearSandboxStorage(): void {
  try {
    localStorage.removeItem(SANDBOX_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
