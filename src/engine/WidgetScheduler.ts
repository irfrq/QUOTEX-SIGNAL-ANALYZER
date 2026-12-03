import {fetchSignal} from '../services/signalApi';
import type {
  AppSettings,
  FinalRecommendation,
  SignalEntry,
  SignalValue,
  WidgetConfig,
  WidgetPhase,
  WidgetRunStatus,
  WidgetRuntimeState,
} from '../types/quotex';
import {
  buildFinalRecommendation,
  computeAnalysis,
  formatClockTime,
  formatTimeOffset,
} from '../utils/analyzer';
import {playSignalChime} from '../utils/sound';

export interface SchedulerCallbacks {
  onStateChange: (state: WidgetRuntimeState) => void;
  onRequestRecorded: (signal: SignalValue) => void;
  onCycleCompleted: (recommendation: FinalRecommendation) => void;
}

/**
 * Independent Timestamp-Based Signal Collection Scheduler (1 per Widget).
 *
 * Maintains a single 200ms timestamp-checking loop while running (zero overlapping
 * setInterval chains), enforces 12 requests per cycle at 5-second boundaries,
 * cancels in-flight requests via AbortController on pause/reset/destroy, and
 * protects newer cycles from late or stale responses via a monotonic cycleEpoch.
 */
export class WidgetScheduler {
  public readonly id: string;
  private pair: string;
  private minimized: boolean;
  private settings: AppSettings;
  private callbacks: SchedulerCallbacks;

  private status: WidgetRunStatus;
  private phase: WidgetPhase = 'collecting';
  private cycleNumber = 1;
  private cycleEpoch = 1;

  private entries: SignalEntry[] = [];
  private finalRecommendation: FinalRecommendation | null = null;
  private previousRecommendation: FinalRecommendation | null = null;

  private nextEntryNumber = 1;
  private cycleStartAtMs = 0;
  private nextScheduledAtMs = 0;
  private pausedRemainingMs = 0;
  private lastEmittedCountdown = -1;

  private tickIntervalId: number | null = null;
  private inFlightController: AbortController | null = null;
  private inFlightEntryNumber: number | null = null;

  private lastError: string | null = null;
  private isCorsSuspected = false;
  private lastRequestDurationMs: number | null = null;
  private lastHealth: WidgetRuntimeState['connectionHealth'] = 'IDLE';

  private destroyed = false;

  constructor(
    config: WidgetConfig,
    settings: AppSettings,
    callbacks: SchedulerCallbacks
  ) {
    this.id = config.id;
    this.pair = config.pair;
    this.minimized = config.minimized;
    this.settings = {...settings};
    this.callbacks = callbacks;

    const intervalMs = this.settings.pollingIntervalSec * 1000;
    this.status = this.settings.autoStart ? 'running' : 'paused';
    this.pausedRemainingMs = intervalMs;

    if (this.status === 'running') {
      this.cycleStartAtMs = Date.now();
      this.nextScheduledAtMs = this.cycleStartAtMs + intervalMs;
      this.lastHealth = 'IDLE';
      this.startTimer();
    } else {
      this.lastHealth = 'PAUSED';
    }

    this.emitState();
  }

  public getSnapshot(): WidgetRuntimeState {
    const analysis = computeAnalysis(this.entries);
    const countdownSeconds =
      this.status === 'running'
        ? Math.max(0, Math.ceil((this.nextScheduledAtMs - Date.now()) / 1000))
        : Math.max(0, Math.ceil(this.pausedRemainingMs / 1000));

    return {
      id: this.id,
      pair: this.pair,
      minimized: this.minimized,
      status: this.status,
      phase: this.phase,
      cycleNumber: this.cycleNumber,
      entries: [...this.entries],
      analysis,
      finalRecommendation: this.finalRecommendation,
      previousRecommendation: this.previousRecommendation,
      inFlightEntryNumber: this.inFlightEntryNumber,
      countdownSeconds,
      connectionHealth:
        this.status === 'paused'
          ? 'PAUSED'
          : this.inFlightEntryNumber !== null
            ? 'FETCHING'
            : this.lastHealth,
      lastError: this.lastError,
      isCorsSuspected: this.isCorsSuspected,
      lastRequestDurationMs: this.lastRequestDurationMs,
    };
  }

  public updateSettings(nextSettings: AppSettings): void {
    this.settings = {...nextSettings};
    this.emitState();
  }

  public updatePair(nextPair: string): void {
    if (this.pair === nextPair) return;
    this.pair = nextPair;
    this.reset();
  }

  public setMinimized(minimized: boolean): void {
    this.minimized = minimized;
    this.emitState();
  }

  public pause(): void {
    if (this.destroyed || this.status === 'paused') return;

    const now = Date.now();
    this.pausedRemainingMs = Math.max(
      500,
      Math.min(this.settings.pollingIntervalSec * 1000, this.nextScheduledAtMs - now)
    );
    this.status = 'paused';
    this.stopTimer();

    if (this.inFlightController) {
      this.inFlightController.abort('paused');
      this.inFlightController = null;
      this.inFlightEntryNumber = null;
      // Retry this unrecorded entry cleanly upon resume
      this.pausedRemainingMs = Math.min(1000, this.settings.pollingIntervalSec * 1000);
    }

    this.emitState();
  }

  public resume(): void {
    if (this.destroyed || this.status === 'running') return;

    const now = Date.now();
    const intervalMs = this.settings.pollingIntervalSec * 1000;
    const delay = this.pausedRemainingMs > 0 ? this.pausedRemainingMs : intervalMs;

    this.status = 'running';
    this.nextScheduledAtMs = now + delay;
    // Re-anchor cycleStartAtMs so subsequent slots stay evenly spaced
    this.cycleStartAtMs = this.nextScheduledAtMs - this.nextEntryNumber * intervalMs;
    if (this.lastHealth === 'PAUSED') {
      this.lastHealth = 'IDLE';
    }

    this.startTimer();
    this.emitState();
  }

  public reset(): void {
    if (this.destroyed) return;

    this.abortInFlight();
    this.cycleEpoch += 1;
    this.cycleNumber = 1;
    this.phase = 'collecting';
    this.entries = [];
    this.finalRecommendation = null;
    this.previousRecommendation = null;
    this.nextEntryNumber = 1;
    this.lastError = null;
    this.isCorsSuspected = false;
    this.lastRequestDurationMs = null;
    this.lastHealth = this.status === 'running' ? 'IDLE' : 'PAUSED';

    const intervalMs = this.settings.pollingIntervalSec * 1000;
    if (this.status === 'running') {
      this.cycleStartAtMs = Date.now();
      this.nextScheduledAtMs = this.cycleStartAtMs + intervalMs;
    } else {
      this.pausedRemainingMs = intervalMs;
    }

    this.emitState();
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopTimer();
    this.abortInFlight();
  }

  private startTimer(): void {
    this.stopTimer();
    this.lastEmittedCountdown = -1;
    this.tickIntervalId = window.setInterval(() => this.onTick(), 200);
  }

  private stopTimer(): void {
    if (this.tickIntervalId !== null) {
      window.clearInterval(this.tickIntervalId);
      this.tickIntervalId = null;
    }
  }

  private abortInFlight(): void {
    if (this.inFlightController) {
      this.inFlightController.abort('reset_or_destroy');
      this.inFlightController = null;
      this.inFlightEntryNumber = null;
    }
  }

  private onTick(): void {
    if (this.destroyed || this.status !== 'running') return;

    const now = Date.now();

    if (now >= this.nextScheduledAtMs) {
      if (this.phase === 'collecting') {
        // Prevent duplicate or overlapping requests if a request is still active
        if (this.inFlightController !== null) {
          return;
        }
        const entryNum = this.nextEntryNumber;
        const maxEntries = this.settings.entriesPerCycle;
        if (entryNum <= maxEntries) {
          const intervalMs = this.settings.pollingIntervalSec * 1000;
          const idealNext = this.cycleStartAtMs + (entryNum + 1) * intervalMs;
          // If browser throttled timer, prevent burst-catching up
          this.nextScheduledAtMs = idealNext > now + 200 ? idealNext : now + intervalMs;
          this.nextEntryNumber = entryNum + 1;
          void this.executeEntryFetch(entryNum);
        }
      } else if (this.phase === 'cycle_complete_hold') {
        this.beginNextCycle(now);
      }
    }

    const currentCountdown = Math.max(0, Math.ceil((this.nextScheduledAtMs - Date.now()) / 1000));
    if (currentCountdown !== this.lastEmittedCountdown) {
      this.lastEmittedCountdown = currentCountdown;
      this.emitState();
    }
  }

  private beginNextCycle(now: number): void {
    const intervalMs = this.settings.pollingIntervalSec * 1000;

    // Preserve completed cycle result as previous-candle reference, then clear active cycle
    if (this.finalRecommendation) {
      this.previousRecommendation = this.finalRecommendation;
    }
    this.cycleEpoch += 1;
    this.cycleNumber += 1;
    this.phase = 'collecting';
    this.entries = [];
    this.finalRecommendation = null;

    // Fire Entry 1 of the new cycle right at this boundary, keeping exact 5s cadence
    this.cycleStartAtMs = now - intervalMs;
    this.nextEntryNumber = 2;
    this.nextScheduledAtMs = now + intervalMs;

    this.emitState();
    void this.executeEntryFetch(1);
  }

  private async executeEntryFetch(entryNumber: number): Promise<void> {
    if (this.destroyed || this.status !== 'running') return;

    const capturedEpoch = this.cycleEpoch;
    const controller = new AbortController();
    this.inFlightController = controller;
    this.inFlightEntryNumber = entryNumber;
    this.emitState();

    const result = await fetchSignal({
      baseUrl: this.settings.baseUrl,
      pair: this.pair,
      timeoutMs: this.settings.requestTimeoutMs,
      cacheBusting: this.settings.cacheBusting,
      externalSignal: controller.signal,
    });

    // Clear in-flight lock if this controller is still the active one
    if (this.inFlightController === controller) {
      this.inFlightController = null;
      this.inFlightEntryNumber = null;
    }

    // Stale response, cancelled, paused, or destroyed protection
    if (
      this.destroyed ||
      result.abortedByCaller ||
      this.status !== 'running' ||
      this.cycleEpoch !== capturedEpoch
    ) {
      return;
    }

    // Duplicate entry protection
    if (this.entries.some((e) => e.entryNumber === entryNumber)) {
      return;
    }

    const completedAtMs = Date.now();
    const scheduledOffsetLabel = formatTimeOffset(
      entryNumber * this.settings.pollingIntervalSec
    );

    const newEntry: SignalEntry = {
      entryNumber,
      scheduledOffsetLabel,
      pair: this.pair,
      signal: result.signal,
      rawResponse: result.rawResponse,
      requestStatus: result.requestStatus,
      httpStatus: result.httpStatus,
      errorMessage: result.errorMessage,
      timestamp: formatClockTime(completedAtMs),
      completedAtMs,
      durationMs: result.durationMs,
    };

    this.entries = [...this.entries, newEntry].sort(
      (a, b) => a.entryNumber - b.entryNumber
    );

    this.lastRequestDurationMs = result.durationMs;
    this.lastError = result.errorMessage;
    this.isCorsSuspected = result.isCorsSuspected;
    if (result.requestStatus === 'OK') {
      this.lastHealth = 'CONNECTED';
    } else if (result.isCorsSuspected) {
      this.lastHealth = 'CORS_BLOCKED';
    } else {
      this.lastHealth = 'ERROR';
    }

    this.callbacks.onRequestRecorded(result.signal);

    // Check if all entries for the cycle have been collected -> generate Entry 13
    if (this.entries.length >= this.settings.entriesPerCycle) {
      const analysis = computeAnalysis(this.entries);
      const recommendation = buildFinalRecommendation(
        analysis,
        this.cycleNumber,
        completedAtMs
      );
      this.finalRecommendation = recommendation;
      this.phase = 'cycle_complete_hold';

      // Hold Entry 13 visible for 1 polling interval before rolling to Cycle N+1
      const intervalMs = this.settings.pollingIntervalSec * 1000;
      const boundarySlot =
        this.cycleStartAtMs + (this.settings.entriesPerCycle + 1) * intervalMs;
      this.nextScheduledAtMs = Math.max(boundarySlot, completedAtMs + Math.min(intervalMs, 3500));

      this.callbacks.onCycleCompleted(recommendation);
      if (this.settings.soundEnabled) {
        playSignalChime(recommendation.type);
      }
    }

    this.emitState();
  }

  private emitState(): void {
    if (this.destroyed) return;
    this.callbacks.onStateChange(this.getSnapshot());
  }
}
