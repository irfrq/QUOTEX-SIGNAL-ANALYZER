import {RotateCcw, Volume2} from 'lucide-react';
import {
  DEFAULT_BASE_URL,
  DEFAULT_SETTINGS,
  LOCAL_PHP_PROXY_URL,
} from '../constants/defaults';
import type {AppSettings} from '../types/quotex';
import {playSignalChime} from '../utils/sound';
import {DiagnosticsPanel} from './DiagnosticsPanel';

interface SettingsViewProps {
  settings: AppSettings;
  pairs: string[];
  diagnosticsPair: string | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetSettings: () => void;
}

export function SettingsView({
  settings,
  pairs,
  diagnosticsPair,
  onUpdateSettings,
  onResetSettings,
}: SettingsViewProps) {
  const cycleDurationSec = settings.pollingIntervalSec * settings.entriesPerCycle;
  const usingLocalProxy = settings.baseUrl.trim() === LOCAL_PHP_PROXY_URL;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* API Configuration */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] p-5 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              API Configuration
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Target endpoint URL and network timeout behavior. Saved automatically.
            </p>
          </div>

          <div className="space-y-3.5 text-sm">
            <div>
              <label
                htmlFor="api-base-url"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                API Base URL
              </label>
              <input
                id="api-base-url"
                type="text"
                value={settings.baseUrl}
                onChange={(e) => onUpdateSettings({baseUrl: e.target.value})}
                placeholder={DEFAULT_SETTINGS.baseUrl}
                className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({baseUrl: DEFAULT_BASE_URL})}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                    !usingLocalProxy
                      ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Direct Upstream URL
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({baseUrl: LOCAL_PHP_PROXY_URL})}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                    usingLocalProxy
                      ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Local PHP Proxy (./proxy.php)
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                Pattern: {'${BASE_URL}?para=${pair.toLowerCase()}'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label
                  htmlFor="request-timeout"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Request Timeout (ms)
                </label>
                <input
                  id="request-timeout"
                  type="number"
                  min={1000}
                  max={30000}
                  step={500}
                  value={settings.requestTimeoutMs}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v)) {
                      onUpdateSettings({
                        requestTimeoutMs: Math.min(30000, Math.max(1000, v)),
                      });
                    }
                  }}
                  className="w-full px-3.5 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50 tabular-nums"
                />
              </div>

              <div className="flex items-end">
                <label className="w-full flex items-center justify-between px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] cursor-pointer">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Cache-Busting Query
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.cacheBusting}
                    onChange={(e) =>
                      onUpdateSettings({cacheBusting: e.target.checked})
                    }
                    className="h-4 w-4 accent-sky-500"
                  />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* Collection Schedule & Preferences */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Collection & Terminal Preferences
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                V1 defaults: 5s polling interval, 12 entries per cycle (60s total).
              </p>
            </div>
            <button
              type="button"
              onClick={onResetSettings}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Settings</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="polling-interval"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Interval (sec)
              </label>
              <input
                id="polling-interval"
                type="number"
                min={2}
                max={60}
                value={settings.pollingIntervalSec}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isNaN(v)) {
                    onUpdateSettings({
                      pollingIntervalSec: Math.min(60, Math.max(2, Math.round(v))),
                    });
                  }
                }}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="entries-per-cycle"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Signals / Cycle
              </label>
              <input
                id="entries-per-cycle"
                type="number"
                min={3}
                max={60}
                value={settings.entriesPerCycle}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isNaN(v)) {
                    onUpdateSettings({
                      entriesPerCycle: Math.min(60, Math.max(3, Math.round(v))),
                    });
                  }
                }}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white tabular-nums"
              />
            </div>

            <div>
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Cycle Duration
              </div>
              <div className="px-3 py-2 text-xs font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-800 dark:text-slate-200 tabular-nums">
                {cycleDurationSec}s
              </div>
            </div>
          </div>

            <div>
              <label
                htmlFor="visible-entries-limit"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Visible Signal Rows in Widget
              </label>
              <select
                id="visible-entries-limit"
                value={String(settings.visibleEntriesLimit)}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateSettings({
                    visibleEntriesLimit:
                      val === 'all' ? 'all' : (Number(val) as 6 | 4 | 0),
                  });
                }}
                className="w-full px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50"
              >
                <option value="all">Show All Entries (No Scrollbar)</option>
                <option value="6">Show Last 6 Entries</option>
                <option value="4">Show Last 4 Entries</option>
                <option value="0">Hide Rows (Analysis &amp; Entry 13 Only)</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <label className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Auto-start on reload
              </span>
              <input
                type="checkbox"
                checked={settings.autoStart}
                onChange={(e) => onUpdateSettings({autoStart: e.target.checked})}
                className="h-4 w-4 accent-sky-500"
              />
            </label>

            <label className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Signal animations
              </span>
              <input
                type="checkbox"
                checked={settings.animationsEnabled}
                onChange={(e) =>
                  onUpdateSettings({animationsEnabled: e.target.checked})
                }
                className="h-4 w-4 accent-sky-500"
              />
            </label>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16]">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer flex-1">
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) =>
                    onUpdateSettings({soundEnabled: e.target.checked})
                  }
                  className="h-4 w-4 accent-sky-500"
                />
                <span>Entry 13 sound alerts</span>
              </label>
              <button
                type="button"
                onClick={() => playSignalChime('ENTER_ON_UP')}
                title="Test chime"
                aria-label="Test notification sound"
                className="p-1 text-slate-500 hover:text-sky-500 transition-colors"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <label className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Dark terminal theme
              </span>
              <input
                type="checkbox"
                checked={settings.theme === 'dark'}
                onChange={(e) =>
                  onUpdateSettings({theme: e.target.checked ? 'dark' : 'light'})
                }
                className="h-4 w-4 accent-sky-500"
              />
            </label>
          </div>
        </section>
      </div>

      {/* Live API Diagnostics & PHP Proxy Guide */}
      <DiagnosticsPanel
        pairs={pairs}
        settings={settings}
        initialPair={diagnosticsPair}
        onUseLocalProxy={() => onUpdateSettings({baseUrl: LOCAL_PHP_PROXY_URL})}
      />
    </div>
  );
}
