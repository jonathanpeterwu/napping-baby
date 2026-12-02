/**
 * widgetBridge — JS side of the iOS Home Screen / Lock Screen widgets and the
 * nap-timer Live Activity (Lock Screen + Dynamic Island).
 *
 * Native counterpart: ios/App/App/WidgetBridgePlugin.swift (jsName "WidgetBridge").
 * Every exported function is a safe no-op on web/Android and never throws.
 */
import { Capacitor, registerPlugin } from '@capacitor/core';

export interface WidgetSnapshot {
  mode: 'pregnancy' | 'postbirth';
  babyName: string;
  // pregnancy
  pregnancyLabel?: string; // e.g. 'Wk 24+3'
  pregnancyCountdown?: string; // e.g. '109d to Mar 20'
  pregnancyProgressPct?: number; // 0-100
  // postbirth
  nextNapAtMs?: number | null; // epoch ms of next suggested nap start
  nextNapLabel?: string; // e.g. '2:15 PM'
  lastFeedAtMs?: number | null;
  napActiveSinceMs?: number | null;
  updatedAtMs: number;
}

interface WidgetBridgeNative {
  publishSnapshot(options: { json: string }): Promise<void>;
  startNapActivity(options: { babyName: string; startedAtMs: number; targetEndMs: number | null }): Promise<void>;
  updateNapActivity(options: { paused: boolean; startedAtMs: number; targetEndMs: number | null }): Promise<void>;
  endNapActivity(): Promise<void>;
}

const WidgetBridge = registerPlugin<WidgetBridgeNative>('WidgetBridge');

function isIOSNative(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  } catch {
    return false;
  }
}

let lastPublishedKey: string | null = null;
let lastPayload: WidgetSnapshot | null = null;

/** Test Mode helpers */
export function isWidgetPlatform(): boolean {
  return isIOSNative();
}
export function getLastWidgetPayload(): WidgetSnapshot | null {
  return lastPayload;
}
export function resetWidgetDedupe(): void {
  lastPublishedKey = null;
}

/** Writes the snapshot to the shared App Group and reloads widget timelines. Deduped. */
export async function publishWidgetSnapshot(s: WidgetSnapshot): Promise<void> {
  lastPayload = s;
  if (!isIOSNative()) return;
  try {
    const { updatedAtMs: _ignored, ...rest } = s;
    const key = JSON.stringify(rest);
    if (key === lastPublishedKey) return;
    await WidgetBridge.publishSnapshot({ json: JSON.stringify(s) });
    lastPublishedKey = key;
  } catch {
    // Widgets are best-effort; never surface native errors to the UI.
  }
}

export async function startNapLiveActivity(p: {
  babyName: string;
  startedAtMs: number;
  targetEndMs: number | null;
}): Promise<void> {
  if (!isIOSNative()) return;
  try {
    await WidgetBridge.startNapActivity({
      babyName: p.babyName,
      startedAtMs: p.startedAtMs,
      targetEndMs: p.targetEndMs ?? null,
    });
  } catch {
    // Live Activities may be disabled by the user or unsupported (< iOS 16.2).
  }
}

export async function updateNapLiveActivity(p: {
  paused: boolean;
  startedAtMs: number;
  targetEndMs: number | null;
}): Promise<void> {
  if (!isIOSNative()) return;
  try {
    await WidgetBridge.updateNapActivity({
      paused: p.paused,
      startedAtMs: p.startedAtMs,
      targetEndMs: p.targetEndMs ?? null,
    });
  } catch {
    // best-effort
  }
}

export async function endNapLiveActivity(): Promise<void> {
  if (!isIOSNative()) return;
  try {
    await WidgetBridge.endNapActivity();
  } catch {
    // best-effort
  }
}
