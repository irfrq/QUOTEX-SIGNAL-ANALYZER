export type SignalValue = 'UP' | 'DOWN' | 'N/A';

export type RequestStatus =
  | 'PENDING'
  | 'OK'
  | 'HTTP_ERROR'
  | 'TIMEOUT'
  | 'CORS_OR_NETWORK'
  | 'INVALID_RESPONSE';

export type ConnectionHealth =
  | 'IDLE'
  | 'FETCHING'
  | 'CONNECTED'
  | 'ERROR'
  | 'CORS_BLOCKED'
  | 'PAUSED';

export type WidgetPhase = 'collecting' | 'cycle_complete_hold';

export type WidgetRunStatus = 'running' | 'paused';

export type RecommendationType =
  | 'ENTER_ON_UP'
  | 'ENTER_ON_DOWN'
  | 'NO_CLEAR_SIGNAL'
  | 'INSUFFICIENT_DATA';

export type NavTab = 'dashboard' | 'pairs' | 'widgets' | 'settings';

export interface SignalEntry {
  entryNumber: number; // 1..12
  scheduledOffsetLabel: string; // e.g. "00:05"
  pair: string;
  signal: SignalValue;
  rawResponse: string;
  requestStatus: RequestStatus;
  httpStatus: number | null;
  errorMessage: string | null;
  timestamp: string; // formatted local time HH:MM:SS
  completedAtMs: number;
  durationMs: number;
}

export interface SignalAnalysis {
  totalCollected: number;
  upCount: number;
  downCount: number;
  naCount: number;
  validResponses: number;
  upPercentage: number;
  downPercentage: number;
  provisionalDirection: RecommendationType;
}

export interface FinalRecommendation {
  type: RecommendationType;
  label: string;
  upCount: number;
  downCount: number;
  naCount: number;
  validResponses: number;
  upPercentage: number;
  downPercentage: number;
  completedAt: string;
  completedAtMs: number;
  cycleNumber: number;
}

export interface WidgetConfig {
  id: string;
  pair: string;
  minimized: boolean;
  createdAt: number;
}

export type VisibleEntriesLimit = 'all' | 6 | 4 | 0;

export interface WidgetRuntimeState {
  id: string;
  pair: string;
  minimized: boolean;
  status: WidgetRunStatus;
  phase: WidgetPhase;
  cycleNumber: number;
  entries: SignalEntry[];
  analysis: SignalAnalysis;
  finalRecommendation: FinalRecommendation | null;
  previousRecommendation: FinalRecommendation | null;
  inFlightEntryNumber: number | null;
  countdownSeconds: number;
  connectionHealth: ConnectionHealth;
  lastError: string | null;
  isCorsSuspected: boolean;
  lastRequestDurationMs: number | null;
}

export interface AppSettings {
  baseUrl: string;
  requestTimeoutMs: number;
  cacheBusting: boolean;
  pollingIntervalSec: number;
  entriesPerCycle: number;
  visibleEntriesLimit: VisibleEntriesLimit;
  soundEnabled: boolean;
  animationsEnabled: boolean;
  autoStart: boolean;
  theme: 'dark' | 'light';
}

export interface SessionStats {
  totalRequests: number;
  totalUp: number;
  totalDown: number;
  totalNa: number;
  completedCycles: number;
}

export interface DiagnosticsResult {
  status: 'idle' | 'testing' | 'success' | 'error';
  endpointUrl: string;
  pair: string;
  timestamp: string | null;
  rawResponse: string | null;
  parsedSignal: SignalValue | null;
  httpStatus: number | null;
  durationMs: number | null;
  lastError: string | null;
  isCorsSuspected: boolean;
  requestStatus: RequestStatus | null;
}
