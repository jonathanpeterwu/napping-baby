import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';

let webReminderTimeoutId: number | null = null;

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function triggerHaptic(weight: 'light' | 'medium' = 'light'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Haptics.impact({
      style: weight === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light
    });
  } catch {
    // ignore on unsupported devices
  }
}

export async function syncNativeStatusBar(theme: 'light' | 'dark'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: theme === 'dark' ? Style.Dark : Style.Light });
  } catch {
    // ignore
  }
}

async function showWebOrSWNotification(title: string, body: string): Promise<void> {
  if ('serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: './apple-touch-icon.png',
          badge: './apple-touch-icon.png',
          tag: 'nurturerhythm-sweetspot'
        });
        return;
      }
    } catch {
      // fall back to window Notification
    }
  }
  new Notification(title, {
    body,
    icon: './apple-touch-icon.png',
    tag: 'nurturerhythm-sweetspot'
  });
}

export async function scheduleNapReminder(
  babyName: string,
  napLabel: string,
  minutesFromNow: number
): Promise<{ scheduled: boolean; message: string }> {
  const rawLeadMins = Math.round(minutesFromNow - 10);
  const title = `SweetSpot Wind-Down · ${babyName}`;
  const body =
    rawLeadMins <= 0
      ? `${napLabel} window is open now — watch for sleepy cues and start a calm dim wind-down.`
      : `${napLabel} optimal window opens in ~10 minutes. Start a calm dim wind-down.`;

  if (!Capacitor.isNativePlatform()) {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return {
        scheduled: false,
        message: 'Add NurtureRhythm to your Home Screen first to enable iPad/iPhone notifications.'
      };
    }

    try {
      const perm =
        Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm !== 'granted') {
        return {
          scheduled: false,
          message: 'Allow notifications in browser/Home Screen settings to get SweetSpot alerts.'
        };
      }

      if (webReminderTimeoutId !== null) {
        window.clearTimeout(webReminderTimeoutId);
        webReminderTimeoutId = null;
      }

      if (rawLeadMins <= 0) {
        await showWebOrSWNotification(title, body);
        return {
          scheduled: true,
          message: `Window is within 10m — sent a wind-down alert right now.`
        };
      }

      const delayMs = rawLeadMins * 60_000;
      const triggerAt = new Date(Date.now() + delayMs);
      webReminderTimeoutId = window.setTimeout(() => {
        void showWebOrSWNotification(title, body);
        webReminderTimeoutId = null;
      }, delayMs);

      return {
        scheduled: true,
        message: `Reminder set for ${triggerAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} (10m before ${napLabel}).`
      };
    } catch {
      return {
        scheduled: false,
        message: 'Unable to schedule notification in this browser context.'
      };
    }
  }

  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return { scheduled: false, message: 'Notification permission not granted.' };
    }
    const leadMins = Math.max(1, rawLeadMins);
    const triggerAt = new Date(Date.now() + leadMins * 60_000);
    await LocalNotifications.cancel({ notifications: [{ id: 1001 }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 1001,
          title,
          body,
          schedule: { at: triggerAt }
        }
      ]
    });
    return {
      scheduled: true,
      message: `Alert set for ${triggerAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
    };
  } catch (err) {
    return {
      scheduled: false,
      message: err instanceof Error ? err.message : 'Unable to schedule notification.'
    };
  }
}

/** Test Mode: fire a sample SweetSpot notification right away (native: ~5 seconds). */
export async function sendTestNotification(babyName: string): Promise<string> {
  const title = `SweetSpot Wind-Down · ${babyName}`;
  const body = 'Test alert — this is what a nap reminder looks like.';
  if (!Capacitor.isNativePlatform()) {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'This browser has no notifications. On iPhone/iPad, add the app to the Home Screen first.';
    }
    try {
      const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (perm !== 'granted') return 'Notifications are blocked — allow them in browser settings.';
      await showWebOrSWNotification(title, body);
      return 'Sent a test notification.';
    } catch {
      return 'Could not show a notification in this browser.';
    }
  }
  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return 'Notification permission not granted.';
    await LocalNotifications.schedule({
      notifications: [{ id: 1999, title, body, schedule: { at: new Date(Date.now() + 5000) } }]
    });
    return 'Test notification arrives in ~5 seconds — lock the phone to see it on the Lock Screen.';
  } catch (err) {
    return err instanceof Error ? err.message : 'Unable to schedule notification.';
  }
}
