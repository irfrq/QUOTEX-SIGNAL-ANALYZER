import {DEFAULT_PAIRS, DEFAULT_SETTINGS, STORAGE_KEYS} from '../constants/defaults';
import type {AppSettings, WidgetConfig} from '../types/quotex';

export function loadStoredPairs(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PAIRS);
    if (!raw) return [...DEFAULT_PAIRS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_PAIRS];
    const normalized = Array.from(
      new Set(
        parsed
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim().toUpperCase())
          .filter((item) => item.length >= 3 && /^[A-Z0-9/_-]+$/.test(item))
      )
    );
    return normalized;
  } catch {
    return [...DEFAULT_PAIRS];
  }
}

export function saveStoredPairs(pairs: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.PAIRS, JSON.stringify(pairs));
  } catch {
    // Ignore quota/storage access errors gracefully
  }
}

export function loadStoredWidgets(): WidgetConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WIDGETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seenPairs = new Set<string>();
    const valid: WidgetConfig[] = [];

    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.pair === 'string'
      ) {
        const pair = item.pair.trim().toUpperCase();
        if (!pair || seenPairs.has(pair)) continue;
        seenPairs.add(pair);
        valid.push({
          id: item.id,
          pair,
          minimized: Boolean(item.minimized),
          createdAt: typeof item.createdAt === 'number' ? item.createdAt : Date.now(),
        });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function saveStoredWidgets(widgets: WidgetConfig[]): void {
  try {
    // Persist ONLY widget configuration (never stale or incomplete signal entries)
    const configs: WidgetConfig[] = widgets.map((w) => ({
      id: w.id,
      pair: w.pair,
      minimized: w.minimized,
      createdAt: w.createdAt,
    }));
    localStorage.setItem(STORAGE_KEYS.WIDGETS, JSON.stringify(configs));
  } catch {
    // Ignore quota/storage access errors gracefully
  }
}

export function loadStoredSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return {...DEFAULT_SETTINGS};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {...DEFAULT_SETTINGS};

    return {
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim()
          ? parsed.baseUrl.trim()
          : DEFAULT_SETTINGS.baseUrl,
      requestTimeoutMs:
        typeof parsed.requestTimeoutMs === 'number' &&
        parsed.requestTimeoutMs >= 1000 &&
        parsed.requestTimeoutMs <= 30000
          ? parsed.requestTimeoutMs
          : DEFAULT_SETTINGS.requestTimeoutMs,
      cacheBusting:
        typeof parsed.cacheBusting === 'boolean'
          ? parsed.cacheBusting
          : DEFAULT_SETTINGS.cacheBusting,
      pollingIntervalSec:
        typeof parsed.pollingIntervalSec === 'number' &&
        parsed.pollingIntervalSec >= 2 &&
        parsed.pollingIntervalSec <= 60
          ? Math.round(parsed.pollingIntervalSec)
          : DEFAULT_SETTINGS.pollingIntervalSec,
      entriesPerCycle:
        typeof parsed.entriesPerCycle === 'number' &&
        parsed.entriesPerCycle >= 3 &&
        parsed.entriesPerCycle <= 60
          ? Math.round(parsed.entriesPerCycle)
          : DEFAULT_SETTINGS.entriesPerCycle,
      visibleEntriesLimit:
        parsed.visibleEntriesLimit === 'all' ||
        parsed.visibleEntriesLimit === 6 ||
        parsed.visibleEntriesLimit === 4 ||
        parsed.visibleEntriesLimit === 0
          ? parsed.visibleEntriesLimit
          : DEFAULT_SETTINGS.visibleEntriesLimit,
      soundEnabled:
        typeof parsed.soundEnabled === 'boolean'
          ? parsed.soundEnabled
          : DEFAULT_SETTINGS.soundEnabled,
      animationsEnabled:
        typeof parsed.animationsEnabled === 'boolean'
          ? parsed.animationsEnabled
          : DEFAULT_SETTINGS.animationsEnabled,
      autoStart:
        typeof parsed.autoStart === 'boolean'
          ? parsed.autoStart
          : DEFAULT_SETTINGS.autoStart,
      theme: parsed.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return {...DEFAULT_SETTINGS};
  }
}

export function saveStoredSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore quota/storage access errors gracefully
  }
}
