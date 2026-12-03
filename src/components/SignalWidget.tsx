import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Minus,
  Pause,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {SignalEntry, VisibleEntriesLimit, WidgetRuntimeState} from '../types/quotex';
import {formatTimeOffset} from '../utils/analyzer';

interface SignalWidgetProps {
  widget: WidgetRuntimeState;
  entriesPerCycle: number;
  pollingIntervalSec: number;
  visibleEntriesLimit: VisibleEntriesLimit;
  animationsEnabled: boolean;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onReset: (id: string) => void;
  onToggleMinimize: (id: string) => void;
  onRemove: (id: string) => void;
  onOpenDiagnostics: (pair: string) => void;
}

function getConnectionStatusText(widget: WidgetRuntimeState): {
  label: string;
  tone: string;
} {
  if (widget.status === 'paused') {
    return {label: 'Paused', tone: 'text-slate-500 dark:text-slate-400'};
  }
  switch (widget.connectionHealth) {
    case 'FETCHING':
      return {label: 'Requesting', tone: 'text-sky-600 dark:text-sky-400'};
    case 'CONNECTED':
      return {label: 'Connected', tone: 'text-emerald-600 dark:text-emerald-400'};
    case 'CORS_BLOCKED':
      return {label: 'CORS Blocked', tone: 'text-rose-600 dark:text-rose-400'};
    case 'ERROR':
      return {label: 'Error (N/A)', tone: 'text-amber-600 dark:text-amber-400'};
    default:
      return {label: 'Monitoring', tone: 'text-sky-600 dark:text-sky-400'};
  }
}

function getRequestStatusLabel(entry: SignalEntry): {text: string; cls: string} {
  switch (entry.requestStatus) {
    case 'OK':
      return {text: 'OK', cls: 'text-emerald-600 dark:text-emerald-400'};
    case 'CORS_OR_NETWORK':
      return {text: 'CORS/NET', cls: 'text-rose-600 dark:text-rose-400'};
    case 'TIMEOUT':
      return {text: 'TIMEOUT', cls: 'text-amber-600 dark:text-amber-400'};
    case 'HTTP_ERROR':
      return {
        text: entry.httpStatus ? `HTTP ${entry.httpStatus}` : 'HTTP ERR',
        cls: 'text-rose-600 dark:text-rose-400',
      };
    case 'INVALID_RESPONSE':
      return {text: 'INVALID', cls: 'text-amber-600 dark:text-amber-400'};
    default:
      return {text: 'PENDING', cls: 'text-slate-400'};
  }
}

export function SignalWidget({
  widget,
  entriesPerCycle,
  pollingIntervalSec,
  visibleEntriesLimit,
  animationsEnabled,
  onPause,
  onResume,
  onReset,
  onToggleMinimize,
  onRemove,
  onOpenDiagnostics,
}: SignalWidgetProps) {
  const {analysis, finalRecommendation, previousRecommendation} = widget;
  const collectedCount = widget.entries.length;
  const progressPercent = Math.min(100, (collectedCount / entriesPerCycle) * 100);
  const conn = getConnectionStatusText(widget);

  const entryByNumber = new Map<number, SignalEntry>();
  for (const entry of widget.entries) {
    entryByNumber.set(entry.entryNumber, entry);
  }

  const allSlots = Array.from({length: entriesPerCycle}, (_, idx) => idx + 1);
  let visibleSlots = allSlots;
  if (visibleEntriesLimit === 0) {
    visibleSlots = [];
  } else if (visibleEntriesLimit !== 'all' && entriesPerCycle > visibleEntriesLimit) {
    const endSlot = Math.max(
      visibleEntriesLimit,
      Math.min(
        entriesPerCycle,
        collectedCount + (widget.inFlightEntryNumber !== null ? 1 : 0)
      )
    );
    const startSlot = Math.max(1, endSlot - visibleEntriesLimit + 1);
    visibleSlots = allSlots.slice(startSlot - 1, endSlot);
  }

  return (
    <article
      aria-label={`${widget.pair} Signal Analyzer Widget`}
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] flex flex-col overflow-hidden"
    >
      {/* Widget Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            {widget.status === 'running' && (
              <span
                className={`h-2 w-2 rounded-full shrink-0 ${
                  widget.connectionHealth === 'CORS_BLOCKED'
                    ? 'bg-rose-500'
                    : 'bg-emerald-500'
                }`}
                aria-hidden="true"
              />
            )}
            <h3 className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white font-mono">
              {widget.pair}
            </h3>
            <span className="text-xs font-mono text-slate-400 dark:text-slate-500">
              Cycle #{widget.cycleNumber}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-xs tabular-nums">
            <span className={`font-medium ${conn.tone}`}>{conn.label}</span>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span className="font-mono text-slate-500 dark:text-slate-400">
              {widget.status === 'paused'
                ? 'Timer paused'
                : widget.phase === 'cycle_complete_hold'
                  ? `Next cycle in ${widget.countdownSeconds}s`
                  : widget.inFlightEntryNumber !== null
                    ? `Fetching #${String(widget.inFlightEntryNumber).padStart(2, '0')}...`
                    : `Next request in ${widget.countdownSeconds}s`}
            </span>
            {widget.lastRequestDurationMs !== null && (
              <>
                <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400">
                  {widget.lastRequestDurationMs}ms
                </span>
              </>
            )}
          </div>
        </div>

        {/* Widget Action Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {widget.status === 'running' ? (
            <button
              type="button"
              onClick={() => onPause(widget.id)}
              title="Pause monitoring"
              aria-label={`Pause ${widget.pair}`}
              className="p-2 rounded-lg text-slate-500 hover:text-amber-600 dark:text-slate-400 dark:hover:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
            >
              <Pause className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onResume(widget.id)}
              title="Resume monitoring"
              aria-label={`Resume ${widget.pair}`}
              className="p-2 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 transition-colors"
            >
              <Play className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onReset(widget.id)}
            title="Reset and refresh widget cycle"
            aria-label={`Reset and refresh ${widget.pair}`}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleMinimize(widget.id)}
            title={widget.minimized ? 'Expand widget' : 'Minimize widget'}
            aria-label={widget.minimized ? `Expand ${widget.pair}` : `Minimize ${widget.pair}`}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors"
          >
            {widget.minimized ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onRemove(widget.id)}
            title="Remove widget"
            aria-label={`Remove ${widget.pair}`}
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar Strip */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0B101B]">
        <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
          <span className="text-slate-600 dark:text-slate-400 font-medium">
            Collection Progress
          </span>
          <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
            {collectedCount}/{entriesPerCycle}
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              finalRecommendation?.type === 'ENTER_ON_UP'
                ? 'bg-emerald-500'
                : finalRecommendation?.type === 'ENTER_ON_DOWN'
                  ? 'bg-rose-500'
                  : finalRecommendation
                    ? 'bg-amber-500'
                    : 'bg-sky-500'
            }`}
            style={{width: `${progressPercent}%`}}
          />
        </div>
      </div>

      {/* Minimized Summary vs Full Terminal */}
      {widget.minimized ? (
        <div className="px-4 py-3 flex items-center justify-between gap-4 text-xs tabular-nums">
          <div className="flex items-center gap-3 font-mono">
            <span className="text-emerald-600 dark:text-emerald-400">
              UP {analysis.upCount} ({analysis.upPercentage.toFixed(1)}%)
            </span>
            <span className="text-rose-600 dark:text-rose-400">
              DOWN {analysis.downCount} ({analysis.downPercentage.toFixed(1)}%)
            </span>
            <span className="text-amber-600 dark:text-amber-400">
              N/A {analysis.naCount}
            </span>
          </div>
          <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
            {finalRecommendation
              ? finalRecommendation.label
              : `Provisional: ${analysis.provisionalDirection.replace(/_/g, ' ')}`}
          </span>
        </div>
      ) : (
        <>
          {/* CORS / Error Alert Strip (transparent real-error reporting) */}
          {widget.lastError && (
            <div className="px-4 py-2.5 border-b border-rose-500/20 bg-rose-500/5 text-xs text-rose-700 dark:text-rose-300 flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
                <p className="leading-relaxed break-words">{widget.lastError}</p>
              </div>
              {widget.isCorsSuspected && (
                <button
                  type="button"
                  onClick={() => onOpenDiagnostics(widget.pair)}
                  className="shrink-0 text-xs font-semibold underline underline-offset-2 text-rose-700 dark:text-rose-200 hover:text-rose-900 dark:hover:text-white whitespace-nowrap"
                >
                  PHP Proxy Guide
                </button>
              )}
            </div>
          )}

          {/* Signal Entries Table (No Scrollbar — All Selected Slots Visible) */}
          {visibleSlots.length === 0 ? (
            <div className="px-4 py-2.5 text-xs text-slate-500 dark:text-slate-400 font-mono">
              Individual signal rows hidden (adjust in Settings → Visible Signal Rows).
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {visibleSlots.map((slotNum) => {
                const entry = entryByNumber.get(slotNum);
                const isInFlight = widget.inFlightEntryNumber === slotNum;
                const offsetLabel = formatTimeOffset(slotNum * pollingIntervalSec);

                if (!entry) {
                  return (
                    <div
                      key={slotNum}
                      className={`flex items-center justify-between px-4 py-1.5 text-xs font-mono tabular-nums ${
                        isInFlight
                          ? 'bg-sky-500/5 text-sky-600 dark:text-sky-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-16 font-medium">
                          ENTRY {String(slotNum).padStart(2, '0')}
                        </span>
                        <span>{offsetLabel}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {isInFlight ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Fetching...</span>
                          </>
                        ) : (
                          <span>Queued</span>
                        )}
                      </div>
                    </div>
                  );
                }

                const reqStatus = getRequestStatusLabel(entry);
                const animClass = animationsEnabled ? 'animate-signal-in' : '';

                return (
                  <div
                    key={slotNum}
                    className={`flex items-center justify-between gap-2 px-4 py-1.5 text-xs font-mono tabular-nums ${animClass} hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors`}
                  >
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <span className="w-16 shrink-0 font-semibold text-slate-700 dark:text-slate-200">
                        ENTRY {String(entry.entryNumber).padStart(2, '0')}
                      </span>
                      <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">
                        {entry.scheduledOffsetLabel}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {entry.timestamp}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className={`text-[11px] ${reqStatus.cls}`}>
                        {reqStatus.text}
                      </span>
                      {entry.signal === 'UP' && (
                        <span className="inline-flex items-center gap-1 min-w-[60px] justify-center px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          <span>UP</span>
                        </span>
                      )}
                      {entry.signal === 'DOWN' && (
                        <span className="inline-flex items-center gap-1 min-w-[60px] justify-center px-2 py-0.5 rounded bg-rose-500/15 text-rose-700 dark:text-rose-300 font-bold">
                          <ArrowDownRight className="h-3.5 w-3.5" />
                          <span>DOWN</span>
                        </span>
                      )}
                      {entry.signal === 'N/A' && (
                        <span className="inline-flex items-center gap-1 min-w-[60px] justify-center px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                          <Minus className="h-3.5 w-3.5" />
                          <span>N/A</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Live Analysis Section */}
          <div className="px-4 py-3.5 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600 dark:text-slate-300">
                {finalRecommendation ? 'Final Cycle Breakdown' : 'Live Majority Analysis'}
              </span>
              <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                Valid: {analysis.validResponses}/{collectedCount}
              </span>
            </div>

            {/* UP / DOWN / N/A Metrics */}
            <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
              <div>
                <div className="text-slate-500 dark:text-slate-400">UP</div>
                <div className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {analysis.upCount}{' '}
                  <span className="font-normal text-[11px]">
                    ({analysis.upPercentage.toFixed(1)}%)
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">DOWN</div>
                <div className="font-mono font-bold text-rose-600 dark:text-rose-400">
                  {analysis.downCount}{' '}
                  <span className="font-normal text-[11px]">
                    ({analysis.downPercentage.toFixed(1)}%)
                  </span>
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">N/A</div>
                <div className="font-mono font-bold text-amber-600 dark:text-amber-400">
                  {analysis.naCount}
                </div>
              </div>
            </div>

            {/* Directional Ratio Bar */}
            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex">
              {analysis.validResponses > 0 && (
                <>
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{width: `${analysis.upPercentage}%`}}
                  />
                  <div
                    className="h-full bg-rose-500 transition-all duration-300"
                    style={{width: `${analysis.downPercentage}%`}}
                  />
                </>
              )}
            </div>
          </div>

          {/* Entry 13: Final Suggested Signal */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/60 dark:bg-[#0B101B] space-y-2.5">
            {!finalRecommendation ? (
              <div className="space-y-2">
                <div>
                  <div className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                    ENTRY 13: NEXT CANDLE PREDICTION
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {collectedCount === 0
                      ? 'Awaiting first API response...'
                      : `Provisional majority: ${analysis.provisionalDirection.replace(/_/g, ' ')} (finalizes at ${entriesPerCycle}/${entriesPerCycle})`}
                  </div>
                </div>
                {previousRecommendation && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800/80 text-xs font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      Prev Cycle #{previousRecommendation.cycleNumber} ({previousRecommendation.completedAt}):
                    </span>
                    <span
                      className={`font-bold ${
                        previousRecommendation.type === 'ENTER_ON_UP'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : previousRecommendation.type === 'ENTER_ON_DOWN'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {previousRecommendation.label} ({Math.max(previousRecommendation.upPercentage, previousRecommendation.downPercentage).toFixed(1)}%)
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div
                className={`rounded-lg p-3.5 border ${
                  finalRecommendation.type === 'ENTER_ON_UP'
                    ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-900 dark:text-emerald-100 shadow-[0_0_24px_-6px_rgba(16,185,129,0.4)]'
                    : finalRecommendation.type === 'ENTER_ON_DOWN'
                      ? 'bg-rose-500/12 border-rose-500/40 text-rose-900 dark:text-rose-100 shadow-[0_0_24px_-6px_rgba(244,63,94,0.4)]'
                      : 'bg-amber-500/10 border-amber-500/35 text-amber-900 dark:text-amber-100'
                } ${animationsEnabled ? 'animate-signal-in' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono font-semibold tracking-wider opacity-80">
                      NEXT CANDLE SIGNAL · ENTRY 13
                    </div>
                    <div className="mt-1 font-display text-lg font-extrabold tracking-tight">
                      {finalRecommendation.label}
                    </div>
                  </div>
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
                      finalRecommendation.type === 'ENTER_ON_UP'
                        ? 'bg-emerald-500 text-white'
                        : finalRecommendation.type === 'ENTER_ON_DOWN'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {finalRecommendation.type === 'ENTER_ON_UP' && (
                      <ArrowUpRight className="h-6 w-6" />
                    )}
                    {finalRecommendation.type === 'ENTER_ON_DOWN' && (
                      <ArrowDownRight className="h-6 w-6" />
                    )}
                    {(finalRecommendation.type === 'NO_CLEAR_SIGNAL' ||
                      finalRecommendation.type === 'INSUFFICIENT_DATA') && (
                      <Minus className="h-6 w-6" />
                    )}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono opacity-85 tabular-nums">
                  <span>
                    UP {finalRecommendation.upCount} ({finalRecommendation.upPercentage.toFixed(1)}%)
                  </span>
                  <span>·</span>
                  <span>
                    DOWN {finalRecommendation.downCount} ({finalRecommendation.downPercentage.toFixed(1)}%)
                  </span>
                  <span>·</span>
                  <span>N/A {finalRecommendation.naCount}</span>
                  <span>·</span>
                  <span>Completed {finalRecommendation.completedAt}</span>
                </div>
                <div className="mt-1.5 text-[11px] opacity-75">
                  Majority summary of 12 sampled responses (no extra API call). Not a market guarantee.
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </article>
  );
}
