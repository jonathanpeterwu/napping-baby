import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';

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

export async function scheduleNapReminder(
  babyName: string,
  napLabel: string,
  minutesFromNow: number
): Promise<{ scheduled: boolean; message: string }> {
  const leadMins = Math.max(1, Math.round(minutesFromNow - 10));
  if (!Capacitor.isNativePlatform()) {
    return {
      scheduled: false,
      message: `Web preview: On iOS/Android this schedules a native alert for ${babyName}'s ${napLabel} (~10 min before window).`
    };
  }

  try {
    const perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') {
      return { scheduled: false, message: 'Notification permission not granted.' };
    }
    const triggerAt = new Date(Date.now() + leadMins * 60_000);
    await LocalNotifications.cancel({ notifications: [{ id: 1001 }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: 1001,
          title: `SweetSpot Wind-Down · ${babyName}`,
          body: `${napLabel} optimal window opens in ~10 minutes. Start a calm dim wind-down.`,
          schedule: { at: triggerAt }
        }
      ]
    });
    return {
      scheduled: true,
      message: `Native alert scheduled for ${triggerAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`
    };
  } catch (err) {
    return {
      scheduled: false,
      message: err instanceof Error ? err.message : 'Unable to schedule notification.'
    };
  }
}
