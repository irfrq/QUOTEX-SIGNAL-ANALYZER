/**
 * Quotex Signal Analyzer (V1) — Standalone Browser Fallback Bundle
 * Runs directly on PHP/Apache hosting without Node.js or build tools.
 */

const APP_VERSION = 'V1';
const DEFAULT_BASE_URL = 'https://ai-tradebot.com/newsignal/signal.php';
const LOCAL_PHP_PROXY_URL = './proxy.php';

const DEFAULT_PAIRS = [
  'EURJPY', 'EURUSD', 'GBPUSD', 'GBPJPY', 'USDJPY',
  'AUDUSD', 'AUDJPY', 'NZDUSD', 'USDCAD', 'USDCHF',
];

const DEFAULT_SETTINGS = {
  baseUrl: DEFAULT_BASE_URL,
  requestTimeoutMs: 8000,
  cacheBusting: true,
  pollingIntervalSec: 5,
  entriesPerCycle: 12,
  visibleEntriesLimit: 'all',
  soundEnabled: false,
  animationsEnabled: true,
  autoStart: true,
  theme: 'dark',
};

const STORAGE_KEYS = {
  PAIRS: 'quotex_signal_analyzer_v1_pairs',
  WIDGETS: 'quotex_signal_analyzer_v1_widgets',
  SETTINGS: 'quotex_signal_analyzer_v1_settings',
};

const PHP_PROXY_SNIPPET = `<?php
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Content-Type: application/json; charset=utf-8');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
$para = isset($_GET['para']) ? strtolower(trim((string) $_GET['para'])) : '';
if (!preg_match('/^[a-z0-9_-]{3,16}$/', $para)) { http_response_code(400); echo json_encode(['error' => 'INVALID_PAIR']); exit; }
$target = 'https://ai-tradebot.com/newsignal/signal.php?para=' . urlencode($para);
$ch = curl_init($target);
curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_SSL_VERIFYPEER => true]);
$res = curl_exec($ch);
$code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);
if ($res === false || $code < 200 || $code >= 300) { http_response_code($code ?: 502); echo json_encode(['error' => 'UPSTREAM_ERROR']); exit; }
echo trim((string) $res);`;

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizePair(val) {
  return String(val || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function formatOffset(totalSec) {
  const safe = Math.max(0, Math.floor(totalSec));
  return String(Math.floor(safe / 60)).padStart(2, '0') + ':' + String(safe % 60).padStart(2, '0');
}

function formatClock(ms) {
  return new Date(ms).toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function loadPairs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PAIRS);
    if (!raw) return [...DEFAULT_PAIRS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_PAIRS];
    return Array.from(new Set(parsed.map(normalizePair).filter((p) => p.length >= 3)));
  } catch {
    return [...DEFAULT_PAIRS];
  }
}

function savePairs(pairs) {
  try { localStorage.setItem(STORAGE_KEYS.PAIRS, JSON.stringify(pairs)); } catch {}
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return {...DEFAULT_SETTINGS};
    const p = JSON.parse(raw);
    return {
      baseUrl: typeof p.baseUrl === 'string' && p.baseUrl.trim() ? p.baseUrl.trim() : DEFAULT_SETTINGS.baseUrl,
      requestTimeoutMs: typeof p.requestTimeoutMs === 'number' ? Math.min(30000, Math.max(1000, p.requestTimeoutMs)) : DEFAULT_SETTINGS.requestTimeoutMs,
      cacheBusting: typeof p.cacheBusting === 'boolean' ? p.cacheBusting : DEFAULT_SETTINGS.cacheBusting,
      pollingIntervalSec: typeof p.pollingIntervalSec === 'number' ? Math.min(60, Math.max(2, Math.round(p.pollingIntervalSec))) : DEFAULT_SETTINGS.pollingIntervalSec,
      entriesPerCycle: typeof p.entriesPerCycle === 'number' ? Math.min(60, Math.max(3, Math.round(p.entriesPerCycle))) : DEFAULT_SETTINGS.entriesPerCycle,
      visibleEntriesLimit: (p.visibleEntriesLimit === 'all' || p.visibleEntriesLimit === 6 || p.visibleEntriesLimit === 4 || p.visibleEntriesLimit === 0) ? p.visibleEntriesLimit : DEFAULT_SETTINGS.visibleEntriesLimit,
      soundEnabled: Boolean(p.soundEnabled),
      animationsEnabled: p.animationsEnabled !== false,
      autoStart: p.autoStart !== false,
      theme: p.theme === 'light' ? 'light' : 'dark',
    };
  } catch {
    return {...DEFAULT_SETTINGS};
  }
}

function saveSettings(s) {
  try { localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(s)); } catch {}
}

function loadWidgets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.WIDGETS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    return parsed.filter((w) => w && w.id && w.pair && !seen.has(w.pair) && seen.add(w.pair)).map((w) => ({
      id: String(w.id),
      pair: normalizePair(w.pair),
      minimized: Boolean(w.minimized),
      createdAt: w.createdAt || Date.now(),
    }));
  } catch {
    return [];
  }
}

function saveWidgets(configs) {
  try {
    localStorage.setItem(
      STORAGE_KEYS.WIDGETS,
      JSON.stringify(configs.map((c) => ({id: c.id, pair: c.pair, minimized: c.minimized, createdAt: c.createdAt})))
    );
  } catch {}
}

function buildSignalUrl(baseUrl, pair, cacheBusting) {
  const clean = String(baseUrl || DEFAULT_BASE_URL).trim().replace(/[?&]+$/, '');
  const sep = clean.includes('?') ? '&' : '?';
  const url = `${clean}${sep}para=${encodeURIComponent(pair.trim().toLowerCase())}`;
  return cacheBusting ? `${url}&_cb=${Date.now()}_${Math.random().toString(36).slice(2, 7)}` : url;
}

function parseSignalResponse(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return {signal: 'N/A', isValid: false};
  let candidate = null;
  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed) && typeof parsed[0] === 'string') candidate = parsed[0];
    else if (typeof parsed === 'string') candidate = parsed;
    else if (parsed && typeof parsed === 'object') {
      const v = parsed['0'] ?? parsed.signal ?? parsed.direction ?? parsed.result;
      if (typeof v === 'string') candidate = v;
    }
  } catch {
    candidate = trimmed;
  }
  const norm = candidate ? candidate.trim().toUpperCase() : '';
  if (norm === 'UP') return {signal: 'UP', isValid: true};
  if (norm === 'DOWN') return {signal: 'DOWN', isValid: true};
  return {signal: 'N/A', isValid: false};
}

async function fetchSignal({baseUrl, pair, timeoutMs, cacheBusting, externalSignal}) {
  const endpointUrl = buildSignalUrl(baseUrl, pair, cacheBusting);
  const started = performance.now();
  const ctrl = new AbortController();
  let timedOut = false;
  let abortedByCaller = false;

  const onExt = () => { abortedByCaller = true; ctrl.abort('caller'); };
  if (externalSignal) {
    if (externalSignal.aborted) {
      return {signal: 'N/A', rawResponse: '', requestStatus: 'TIMEOUT', httpStatus: null, errorMessage: 'Cancelled', isCorsSuspected: false, durationMs: 0, endpointUrl, abortedByCaller: true};
    }
    externalSignal.addEventListener('abort', onExt, {once: true});
  }

  const timer = setTimeout(() => { timedOut = true; ctrl.abort('timeout'); }, timeoutMs);
  try {
    const res = await fetch(endpointUrl, {
      method: 'GET',
      cache: 'no-store',
      mode: 'cors',
      headers: {Accept: 'application/json, text/plain, */*'},
      signal: ctrl.signal,
    });
    const durationMs = Math.round(performance.now() - started);
    if (!res.ok) {
      return {signal: 'N/A', rawResponse: '', requestStatus: 'HTTP_ERROR', httpStatus: res.status, errorMessage: `HTTP ${res.status} ${res.statusText || ''}`.trim(), isCorsSuspected: false, durationMs, endpointUrl, abortedByCaller: false};
    }
    const rawText = await res.text();
    const parsed = parseSignalResponse(rawText);
    const preview = rawText.trim().slice(0, 120);
    return {
      signal: parsed.signal,
      rawResponse: preview,
      requestStatus: parsed.isValid ? 'OK' : 'INVALID_RESPONSE',
      httpStatus: res.status,
      errorMessage: parsed.isValid ? null : preview ? `Unexpected response "${preview}"` : 'Empty response',
      isCorsSuspected: false,
      durationMs,
      endpointUrl,
      abortedByCaller: false,
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - started);
    if (abortedByCaller) return {signal: 'N/A', rawResponse: '', requestStatus: 'TIMEOUT', httpStatus: null, errorMessage: 'Cancelled', isCorsSuspected: false, durationMs, endpointUrl, abortedByCaller: true};
    if (timedOut || (err && err.name === 'AbortError')) return {signal: 'N/A', rawResponse: '', requestStatus: 'TIMEOUT', httpStatus: null, errorMessage: `Timed out after ${timeoutMs}ms`, isCorsSuspected: false, durationMs, endpointUrl, abortedByCaller: false};
    const isCors = navigator.onLine && err instanceof TypeError;
    return {
      signal: 'N/A',
      rawResponse: '',
      requestStatus: 'CORS_OR_NETWORK',
      httpStatus: null,
      errorMessage: isCors ? 'Blocked by CORS or unreachable endpoint. Click "Local PHP Proxy (./proxy.php)" in Settings.' : `Network error: ${err?.message || 'Failed'}`,
      isCorsSuspected: isCors,
      durationMs,
      endpointUrl,
      abortedByCaller: false,
    };
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExt);
  }
}

function computeAnalysis(entries) {
  let upCount = 0, downCount = 0, naCount = 0;
  for (const e of entries) {
    if (e.signal === 'UP') upCount++;
    else if (e.signal === 'DOWN') downCount++;
    else naCount++;
  }
  const validResponses = upCount + downCount;
  const upPercentage = validResponses > 0 ? (upCount / validResponses) * 100 : 0;
  const downPercentage = validResponses > 0 ? (downCount / validResponses) * 100 : 0;
  let provisionalDirection = 'INSUFFICIENT_DATA';
  if (validResponses > 0) {
    if (upCount > downCount) provisionalDirection = 'ENTER_ON_UP';
    else if (downCount > upCount) provisionalDirection = 'ENTER_ON_DOWN';
    else provisionalDirection = 'NO_CLEAR_SIGNAL';
  }
  return {totalCollected: entries.length, upCount, downCount, naCount, validResponses, upPercentage, downPercentage, provisionalDirection};
}

function labelForRec(type) {
  if (type === 'ENTER_ON_UP') return 'ENTER ON UP';
  if (type === 'ENTER_ON_DOWN') return 'ENTER ON DOWN';
  if (type === 'NO_CLEAR_SIGNAL') return 'NO CLEAR SIGNAL';
  return 'INSUFFICIENT DATA';
}

function playChime(type) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const tone = (freq, offset, dur, peak) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(freq, now + offset);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.exponentialRampToValueAtTime(peak, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + offset); o.stop(now + offset + dur + 0.02);
    };
    if (type === 'ENTER_ON_UP') { tone(523.25, 0, 0.14, 0.08); tone(659.25, 0.11, 0.2, 0.09); }
    else if (type === 'ENTER_ON_DOWN') { tone(493.88, 0, 0.14, 0.08); tone(349.23, 0.11, 0.2, 0.09); }
    else tone(440, 0, 0.16, 0.05);
  } catch {}
}

/** Independent timestamp-based scheduler per widget */
class WidgetScheduler {
  constructor(cfg, getSettings, onUpdate, onReq, onCycleDone) {
    this.id = cfg.id;
    this.pair = cfg.pair;
    this.minimized = cfg.minimized;
    this.createdAt = cfg.createdAt;
    this.getSettings = getSettings;
    this.onUpdate = onUpdate;
    this.onReq = onReq;
    this.onCycleDone = onCycleDone;

    this.cycleNumber = 1;
    this.cycleEpoch = 1;
    this.phase = 'collecting';
    this.entries = [];
    this.finalRecommendation = null;
    this.previousRecommendation = null;
    this.nextEntryNumber = 1;
    this.inFlightCtrl = null;
    this.inFlightEntry = null;
    this.lastError = null;
    this.isCorsSuspected = false;
    this.lastDuration = null;
    this.lastHealth = 'IDLE';
    this.destroyed = false;

    const s = this.getSettings();
    const intervalMs = s.pollingIntervalSec * 1000;
    this.status = s.autoStart ? 'running' : 'paused';
    this.pausedRemainingMs = intervalMs;
    this.lastCountdown = -1;

    if (this.status === 'running') {
      this.cycleStartAt = Date.now();
      this.nextScheduledAt = this.cycleStartAt + intervalMs;
      this.startTimer();
    } else {
      this.lastHealth = 'PAUSED';
    }
  }

  getSnapshot() {
    const analysis = computeAnalysis(this.entries);
    const countdownSeconds = this.status === 'running'
      ? Math.max(0, Math.ceil((this.nextScheduledAt - Date.now()) / 1000))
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
      inFlightEntryNumber: this.inFlightEntry,
      countdownSeconds,
      connectionHealth: this.status === 'paused' ? 'PAUSED' : this.inFlightEntry !== null ? 'FETCHING' : this.lastHealth,
      lastError: this.lastError,
      isCorsSuspected: this.isCorsSuspected,
      lastRequestDurationMs: this.lastDuration,
    };
  }

  startTimer() {
    this.stopTimer();
    this.lastCountdown = -1;
    this.timerId = setInterval(() => this.onTick(), 200);
  }

  stopTimer() {
    if (this.timerId) { clearInterval(this.timerId); this.timerId = null; }
  }

  pause() {
    if (this.destroyed || this.status === 'paused') return;
    const s = this.getSettings();
    this.pausedRemainingMs = Math.max(500, Math.min(s.pollingIntervalSec * 1000, this.nextScheduledAt - Date.now()));
    this.status = 'paused';
    this.stopTimer();
    if (this.inFlightCtrl) {
      this.inFlightCtrl.abort('paused');
      this.inFlightCtrl = null;
      this.inFlightEntry = null;
      this.pausedRemainingMs = Math.min(1000, s.pollingIntervalSec * 1000);
    }
    this.onUpdate(this.id);
  }

  resume() {
    if (this.destroyed || this.status === 'running') return;
    const s = this.getSettings();
    const intervalMs = s.pollingIntervalSec * 1000;
    const now = Date.now();
    this.status = 'running';
    this.nextScheduledAt = now + (this.pausedRemainingMs > 0 ? this.pausedRemainingMs : intervalMs);
    this.cycleStartAt = this.nextScheduledAt - this.nextEntryNumber * intervalMs;
    if (this.lastHealth === 'PAUSED') this.lastHealth = 'IDLE';
    this.startTimer();
    this.onUpdate(this.id);
  }

  reset() {
    if (this.destroyed) return;
    if (this.inFlightCtrl) { this.inFlightCtrl.abort('reset'); this.inFlightCtrl = null; this.inFlightEntry = null; }
    this.cycleEpoch += 1;
    this.cycleNumber = 1;
    this.phase = 'collecting';
    this.entries = [];
    this.finalRecommendation = null;
    this.previousRecommendation = null;
    this.nextEntryNumber = 1;
    this.lastError = null;
    this.isCorsSuspected = false;
    this.lastDuration = null;
    this.lastHealth = this.status === 'running' ? 'IDLE' : 'PAUSED';
    const intervalMs = this.getSettings().pollingIntervalSec * 1000;
    if (this.status === 'running') {
      this.cycleStartAt = Date.now();
      this.nextScheduledAt = this.cycleStartAt + intervalMs;
    } else {
      this.pausedRemainingMs = intervalMs;
    }
    this.onUpdate(this.id);
  }

  setMinimized(min) {
    this.minimized = min;
    this.onUpdate(this.id);
  }

  updatePair(newPair) {
    this.pair = newPair;
    this.reset();
  }

  destroy() {
    this.destroyed = true;
    this.stopTimer();
    if (this.inFlightCtrl) { this.inFlightCtrl.abort('destroy'); this.inFlightCtrl = null; }
  }

  onTick() {
    if (this.destroyed || this.status !== 'running') return;
    const now = Date.now();
    const s = this.getSettings();
    const intervalMs = s.pollingIntervalSec * 1000;

    if (now >= this.nextScheduledAt) {
      if (this.phase === 'collecting') {
        if (!this.inFlightCtrl && this.nextEntryNumber <= s.entriesPerCycle) {
          const entryNum = this.nextEntryNumber;
          const ideal = this.cycleStartAt + (entryNum + 1) * intervalMs;
          this.nextScheduledAt = ideal > now + 200 ? ideal : now + intervalMs;
          this.nextEntryNumber = entryNum + 1;
          this.executeFetch(entryNum);
        }
      } else if (this.phase === 'cycle_complete_hold') {
        if (this.finalRecommendation) this.previousRecommendation = this.finalRecommendation;
        this.cycleEpoch += 1;
        this.cycleNumber += 1;
        this.phase = 'collecting';
        this.entries = [];
        this.finalRecommendation = null;
        this.cycleStartAt = now - intervalMs;
        this.nextEntryNumber = 2;
        this.nextScheduledAt = now + intervalMs;
        this.onUpdate(this.id);
        this.executeFetch(1);
      }
    }

    const cd = Math.max(0, Math.ceil((this.nextScheduledAt - Date.now()) / 1000));
    if (cd !== this.lastCountdown) {
      this.lastCountdown = cd;
      this.onUpdate(this.id);
    }
  }

  async executeFetch(entryNumber) {
    if (this.destroyed || this.status !== 'running') return;
    const epoch = this.cycleEpoch;
    const s = this.getSettings();
    const ctrl = new AbortController();
    this.inFlightCtrl = ctrl;
    this.inFlightEntry = entryNumber;
    this.onUpdate(this.id);

    const res = await fetchSignal({
      baseUrl: s.baseUrl,
      pair: this.pair,
      timeoutMs: s.requestTimeoutMs,
      cacheBusting: s.cacheBusting,
      externalSignal: ctrl.signal,
    });

    if (this.inFlightCtrl === ctrl) {
      this.inFlightCtrl = null;
      this.inFlightEntry = null;
    }
    if (this.destroyed || res.abortedByCaller || this.status !== 'running' || this.cycleEpoch !== epoch) return;
    if (this.entries.some((e) => e.entryNumber === entryNumber)) return;

    const doneAt = Date.now();
    this.entries.push({
      entryNumber,
      scheduledOffsetLabel: formatOffset(entryNumber * s.pollingIntervalSec),
      pair: this.pair,
      signal: res.signal,
      rawResponse: res.rawResponse,
      requestStatus: res.requestStatus,
      httpStatus: res.httpStatus,
      errorMessage: res.errorMessage,
      timestamp: formatClock(doneAt),
      completedAtMs: doneAt,
      durationMs: res.durationMs,
    });
    this.entries.sort((a, b) => a.entryNumber - b.entryNumber);

    this.lastDuration = res.durationMs;
    this.lastError = res.errorMessage;
    this.isCorsSuspected = res.isCorsSuspected;
    this.lastHealth = res.requestStatus === 'OK' ? 'CONNECTED' : res.isCorsSuspected ? 'CORS_BLOCKED' : 'ERROR';

    this.onReq(res.signal);

    if (this.entries.length >= s.entriesPerCycle) {
      const analysis = computeAnalysis(this.entries);
      this.finalRecommendation = {
        type: analysis.provisionalDirection,
        label: labelForRec(analysis.provisionalDirection),
        upCount: analysis.upCount,
        downCount: analysis.downCount,
        naCount: analysis.naCount,
        validResponses: analysis.validResponses,
        upPercentage: analysis.upPercentage,
        downPercentage: analysis.downPercentage,
        completedAt: formatClock(doneAt),
        cycleNumber: this.cycleNumber,
      };
      this.phase = 'cycle_complete_hold';
      const intervalMs = s.pollingIntervalSec * 1000;
      const boundary = this.cycleStartAt + (s.entriesPerCycle + 1) * intervalMs;
      this.nextScheduledAt = Math.max(boundary, doneAt + Math.min(intervalMs, 3500));
      this.onCycleDone();
      if (s.soundEnabled) playChime(this.finalRecommendation.type);
    }

    this.onUpdate(this.id);
  }
}

// Application State
const state = {
  tab: 'dashboard',
  mobileNav: false,
  addModalOpen: false,
  modalSearch: '',
  modalSelected: [],
  pairs: loadPairs(),
  settings: loadSettings(),
  schedulers: new Map(),
  widgetOrder: [],
  stats: {totalRequests: 0, totalUp: 0, totalDown: 0, totalNa: 0, completedCycles: 0},
  widgetFilter: 'all',
  widgetSearch: '',
  pairSearch: '',
  editingPair: null,
  diagPair: null,
  diagResult: {status: 'idle', endpointUrl: '', timestamp: null, rawResponse: null, parsedSignal: null, httpStatus: null, durationMs: null, lastError: null, isCorsSuspected: false},
};

document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');

function persistWidgets() {
  saveWidgets(
    state.widgetOrder
      .map((id) => state.schedulers.get(id))
      .filter(Boolean)
      .map((s) => ({id: s.id, pair: s.pair, minimized: s.minimized, createdAt: s.createdAt}))
  );
}

function createWidget(cfg) {
  if (state.schedulers.has(cfg.id)) return;
  const sched = new WidgetScheduler(
    cfg,
    () => state.settings,
    (id) => updateWidgetInPlace(id),
    (sig) => {
      state.stats.totalRequests++;
      if (sig === 'UP') state.stats.totalUp++;
      else if (sig === 'DOWN') state.stats.totalDown++;
      else state.stats.totalNa++;
      updateStatsStrip();
    },
    () => {
      state.stats.completedCycles++;
      updateStatsStrip();
    }
  );
  state.schedulers.set(cfg.id, sched);
  state.widgetOrder.push(cfg.id);
}

for (const cfg of loadWidgets()) createWidget(cfg);
state.diagPair = state.pairs[0] || 'EURJPY';

function getSnapshots() {
  return state.widgetOrder.map((id) => state.schedulers.get(id)?.getSnapshot()).filter(Boolean);
}

function renderWidgetHtml(w) {
  const s = state.settings;
  const pct = Math.min(100, (w.entries.length / s.entriesPerCycle) * 100);
  const byNum = new Map(w.entries.map((e) => [e.entryNumber, e]));
  const allSlots = Array.from({length: s.entriesPerCycle}, (_, idx) => idx + 1);
  let visibleSlots = allSlots;
  if (s.visibleEntriesLimit === 0) {
    visibleSlots = [];
  } else if (s.visibleEntriesLimit !== 'all' && s.entriesPerCycle > s.visibleEntriesLimit) {
    const endSlot = Math.max(s.visibleEntriesLimit, Math.min(s.entriesPerCycle, w.entries.length + (w.inFlightEntryNumber ? 1 : 0)));
    const startSlot = Math.max(1, endSlot - s.visibleEntriesLimit + 1);
    visibleSlots = allSlots.slice(startSlot - 1, endSlot);
  }

  let rowsHtml = '';
  if (visibleSlots.length === 0) {
    rowsHtml = `<div style="padding:10px 16px;font-size:12px;color:var(--text-muted);" class="q-mono">Individual signal rows hidden (Settings → Visible Signal Rows).</div>`;
  } else {
    for (const i of visibleSlots) {
      const e = byNum.get(i);
      if (!e) {
        const fetching = w.inFlightEntryNumber === i;
        rowsHtml += `<div class="q-entry-row q-mono" style="color:${fetching ? '#38bdf8' : 'var(--text-muted)'}">
          <span>ENTRY ${String(i).padStart(2, '0')} &nbsp; ${formatOffset(i * s.pollingIntervalSec)}</span>
          <span>${fetching ? 'Fetching...' : 'Queued'}</span>
        </div>`;
      } else {
        const cls = e.signal === 'UP' ? 'q-sig-up' : e.signal === 'DOWN' ? 'q-sig-down' : 'q-sig-na';
        rowsHtml += `<div class="q-entry-row q-mono">
          <span><strong>ENTRY ${String(e.entryNumber).padStart(2, '0')}</strong> <span style="color:var(--text-muted)">${esc(e.scheduledOffsetLabel)} · ${esc(e.timestamp)}</span></span>
          <span style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:11px;color:var(--text-muted)">${esc(e.requestStatus)}</span>
            <span class="q-sig-badge ${cls}">${esc(e.signal)}</span>
          </span>
        </div>`;
      }
    }
  }

  const a = w.analysis;
  const rec = w.finalRecommendation;
  const prevRec = w.previousRecommendation;
  const barColor = rec ? (rec.type === 'ENTER_ON_UP' ? '#10b981' : rec.type === 'ENTER_ON_DOWN' ? '#f43f5e' : '#f59e0b') : '#0ea5e9';
  const statusText = w.status === 'paused' ? 'Paused' : w.phase === 'cycle_complete_hold' ? `Next cycle in ${w.countdownSeconds}s` : w.inFlightEntryNumber ? `Fetching #${String(w.inFlightEntryNumber).padStart(2, '0')}...` : `Next request in ${w.countdownSeconds}s`;

  const prevHtml = prevRec
    ? `<div class="q-mono" style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);display:flex;justify-content:space-between;gap:8px;font-size:11px;">
        <span style="color:var(--text-muted)">Prev Cycle #${prevRec.cycleNumber} (${esc(prevRec.completedAt)}):</span>
        <strong style="color:${prevRec.type === 'ENTER_ON_UP' ? 'var(--up)' : prevRec.type === 'ENTER_ON_DOWN' ? 'var(--down)' : 'var(--na)'}">${esc(prevRec.label)} (${Math.max(prevRec.upPercentage, prevRec.downPercentage).toFixed(1)}%)</strong>
      </div>`
    : '';

  const recHtml = !rec
    ? `<div style="font-size:12px;"><strong class="q-mono">ENTRY 13: NEXT CANDLE PREDICTION</strong><div style="color:var(--text-muted);margin-top:3px;">${w.entries.length === 0 ? 'Awaiting first API response...' : `Provisional majority: ${esc(a.provisionalDirection.replace(/_/g, ' '))}`}</div>${prevHtml}</div>`
    : `<div class="q-entry13-card ${rec.type === 'ENTER_ON_UP' ? 'q-entry13-up' : rec.type === 'ENTER_ON_DOWN' ? 'q-entry13-down' : 'q-entry13-neutral'}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <div class="q-mono" style="font-size:11px;font-weight:700;opacity:0.8;">NEXT CANDLE SIGNAL · ENTRY 13</div>
            <div class="q-display" style="font-size:18px;font-weight:800;margin-top:4px;">${esc(rec.label)}</div>
          </div>
          <div class="q-mono" style="font-size:22px;font-weight:800;">${rec.type === 'ENTER_ON_UP' ? '↗' : rec.type === 'ENTER_ON_DOWN' ? '↘' : '—'}</div>
        </div>
        <div class="q-mono" style="font-size:11px;margin-top:8px;opacity:0.85;">
          UP ${rec.upCount} (${rec.upPercentage.toFixed(1)}%) · DOWN ${rec.downCount} (${rec.downPercentage.toFixed(1)}%) · N/A ${rec.naCount} · ${esc(rec.completedAt)}
        </div>
      </div>`;

  return `
    <div class="q-widget-head">
      <div>
        <div style="display:flex;align-items:center;gap:8px;">
          <strong class="q-mono" style="font-size:16px;">${esc(w.pair)}</strong>
          <span class="q-mono" style="font-size:12px;color:var(--text-muted)">Cycle #${w.cycleNumber}</span>
        </div>
        <div class="q-mono" style="font-size:12px;color:var(--text-muted);margin-top:2px;">
          ${esc(w.connectionHealth)} · ${esc(statusText)}${w.lastRequestDurationMs !== null ? ` · ${w.lastRequestDurationMs}ms` : ''}
        </div>
      </div>
      <div style="display:flex;gap:4px;align-items:center;">
        <button class="q-btn-icon" data-action="${w.status === 'running' ? 'pause' : 'resume'}" data-id="${esc(w.id)}" title="${w.status === 'running' ? 'Pause' : 'Resume'}">${w.status === 'running' ? '⏸' : '▶'}</button>
        <button class="q-btn q-btn-sm" data-action="reset" data-id="${esc(w.id)}" title="Reset and refresh widget">↺ Reset</button>
        <button class="q-btn-icon" data-action="min" data-id="${esc(w.id)}" title="${w.minimized ? 'Expand' : 'Minimize'}">${w.minimized ? '▾' : '▴'}</button>
        <button class="q-btn-icon" data-action="remove" data-id="${esc(w.id)}" title="Remove">✕</button>
      </div>
    </div>
    <div class="q-widget-progress">
      <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px;">
        <span style="color:var(--text-muted)">Collection Progress</span>
        <strong class="q-mono">${w.entries.length}/${s.entriesPerCycle}</strong>
      </div>
      <div class="q-bar-track"><div class="q-bar-fill" style="width:${pct}%;background:${barColor}"></div></div>
    </div>
    ${w.minimized
      ? `<div style="padding:12px 16px;display:flex;justify-content:space-between;font-size:12px;" class="q-mono">
          <span>UP ${a.upCount} (${a.upPercentage.toFixed(1)}%) · DOWN ${a.downCount} (${a.downPercentage.toFixed(1)}%) · N/A ${a.naCount}</span>
          <strong>${esc(rec ? rec.label : a.provisionalDirection.replace(/_/g, ' '))}</strong>
        </div>`
      : `${w.lastError ? `<div style="padding:10px 16px;background:var(--down-bg);color:var(--down);font-size:12px;border-bottom:1px solid var(--border);">${esc(w.lastError)}</div>` : ''}
        <div class="q-entries">${rowsHtml}</div>
        <div class="q-analysis">
          <div style="display:flex;justify-content:space-between;font-size:12px;">
            <span>${rec ? 'Final Cycle Breakdown' : 'Live Majority Analysis'}</span>
            <span class="q-mono" style="color:var(--text-muted)">Valid: ${a.validResponses}/${w.entries.length}</span>
          </div>
          <div class="q-analysis-cols q-mono">
            <div><div style="color:var(--text-muted)">UP</div><strong style="color:var(--up)">${a.upCount} (${a.upPercentage.toFixed(1)}%)</strong></div>
            <div><div style="color:var(--text-muted)">DOWN</div><strong style="color:var(--down)">${a.downCount} (${a.downPercentage.toFixed(1)}%)</strong></div>
            <div><div style="color:var(--text-muted)">N/A</div><strong style="color:var(--na)">${a.naCount}</strong></div>
          </div>
          <div class="q-bar-track">
            <div class="q-bar-fill" style="width:${a.validResponses > 0 ? a.upPercentage : 0}%;background:#10b981"></div>
            <div class="q-bar-fill" style="width:${a.validResponses > 0 ? a.downPercentage : 0}%;background:#f43f5e"></div>
          </div>
        </div>
        <div class="q-entry13-wrap">${recHtml}</div>`}
  `;
}

function updateWidgetInPlace(id) {
  const el = document.querySelector(`[data-widget-card="${CSS.escape(id)}"]`);
  const sched = state.schedulers.get(id);
  if (el && sched) el.innerHTML = renderWidgetHtml(sched.getSnapshot());
  updateHeaderMeta();
  updateStatsStrip();
}

function updateHeaderMeta() {
  const metaEl = document.getElementById('q-header-meta');
  if (!metaEl) return;
  const snaps = getSnapshots();
  const running = snaps.filter((w) => w.status === 'running').length;
  const label = running > 0 ? `Live (${running} active)` : snaps.length > 0 ? 'Paused' : 'Idle';
  metaEl.innerHTML = `<span style="color:${running > 0 ? 'var(--up)' : 'inherit'}">${esc(label)}</span> · <span class="q-mono">${esc(formatClock(Date.now()))}</span> · <span>${state.pairs.length} pairs · ${snaps.length} widgets</span>`;
}

function updateStatsStrip() {
  const el = document.getElementById('q-stats-strip');
  if (!el) return;
  const snaps = getSnapshots();
  const running = snaps.filter((w) => w.status === 'running').length;
  const paused = snaps.filter((w) => w.status === 'paused').length;
  const st = state.stats;
  el.innerHTML = `
    <div class="q-stat-cell"><div class="q-stat-label">Configured Pairs</div><div class="q-stat-value q-mono">${state.pairs.length}</div></div>
    <div class="q-stat-cell"><div class="q-stat-label">Active Widgets</div><div class="q-stat-value q-mono" style="color:#38bdf8">${snaps.length}</div><div class="q-mono" style="font-size:11px;color:var(--text-muted)">${running} running · ${paused} paused</div></div>
    <div class="q-stat-cell"><div class="q-stat-label">API Requests</div><div class="q-stat-value q-mono">${st.totalRequests}</div></div>
    <div class="q-stat-cell"><div class="q-stat-label">UP Responses</div><div class="q-stat-value q-mono" style="color:var(--up)">${st.totalUp}</div></div>
    <div class="q-stat-cell"><div class="q-stat-label">DOWN Responses</div><div class="q-stat-value q-mono" style="color:var(--down)">${st.totalDown}</div></div>
    <div class="q-stat-cell"><div class="q-stat-label">N/A Responses</div><div class="q-stat-value q-mono" style="color:var(--na)">${st.totalNa}</div></div>
    <div class="q-stat-cell"><div class="q-stat-label">Completed Cycles</div><div class="q-stat-value q-mono">${st.completedCycles}</div></div>
  `;
}

function renderApp() {
  const root = document.getElementById('root');
  if (!root) return;
  const snaps = getSnapshots();
  const running = snaps.filter((w) => w.status === 'running').length;
  const paused = snaps.filter((w) => w.status === 'paused').length;
  const activePairsSet = new Set(snaps.map((w) => w.pair));
  const titles = {dashboard: 'Dashboard', pairs: 'Pair Management', widgets: 'Signal Widgets', settings: 'Settings & Diagnostics'};

  const navButtons = [
    ['dashboard', 'Dashboard', ''],
    ['pairs', 'Pair Management', String(state.pairs.length)],
    ['widgets', 'Signal Widgets', String(snaps.length)],
    ['settings', 'Settings', ''],
  ].map(([id, label, count]) =>
    `<button class="q-nav-btn ${state.tab === id ? 'active' : ''}" data-nav="${id}"><span>${label}</span><span class="q-mono" style="font-size:12px">${count}</span></button>`
  ).join('');

  const sidebarBody = `
    <div>
      <div class="q-brand">
        <div class="q-brand-mark">
          <div class="q-brand-icon">Q</div>
          <div>
            <div class="q-brand-title">Quotex Signal Analyzer</div>
            <div class="q-brand-sub q-mono">Terminal ${APP_VERSION}</div>
          </div>
        </div>
      </div>
      <nav class="q-nav">${navButtons}</nav>
    </div>
    <div class="q-sidebar-footer">
      <div class="q-sidebar-row"><span>Monitoring</span><strong>${running > 0 ? 'Live Polling' : snaps.length > 0 ? 'Paused' : 'Idle'}</strong></div>
      <div class="q-sidebar-row q-mono"><span>Running / Paused</span><span>${running} / ${paused}</span></div>
      ${snaps.length > 0 ? `<div style="display:flex;flex-direction:column;gap:8px;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button class="q-btn q-btn-sm" id="q-resume-all" ${paused === 0 ? 'disabled' : ''}>Resume All</button>
          <button class="q-btn q-btn-sm" id="q-pause-all" ${running === 0 ? 'disabled' : ''}>Pause All</button>
        </div>
        <button class="q-btn q-btn-sm" id="q-reset-all">↺ Reset All Widgets</button>
      </div>` : ''}
    </div>`;

  let mainHtml = '';

  if (state.tab === 'dashboard') {
    const cards = snaps.map((w) => `<article class="q-card" data-widget-card="${esc(w.id)}">${renderWidgetHtml(w)}</article>`).join('');
    mainHtml = `
      <section class="q-card"><div class="q-stats-grid" id="q-stats-strip"></div></section>
      ${snaps.length === 0
        ? `<section class="q-card" style="padding:48px 24px;text-align:center;">
            <h2 class="q-display" style="margin:0 0 8px;">No Signal Widgets Active</h2>
            <p style="color:var(--text-muted);font-size:14px;max-width:480px;margin:0 auto 20px;">Add currency pair widgets to collect 12 independent API responses per minute and compute Entry 13.</p>
            <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
              <button class="q-btn q-btn-primary" id="q-empty-add">+ Add Widget</button>
              <button class="q-btn" data-nav="settings">API Diagnostics</button>
            </div>
          </section>`
        : `<div class="q-widgets-grid">${cards}</div>`}`;
  } else if (state.tab === 'pairs') {
    const filteredPairs = state.pairs.filter((p) => !state.pairSearch || p.includes(state.pairSearch.toUpperCase()));
    const rows = filteredPairs.map((p, idx) => {
      const hasW = activePairsSet.has(p);
      if (state.editingPair === p) {
        return `<div class="q-entry-row" style="padding:12px 16px;">
          <div style="display:flex;gap:8px;align-items:center;">
            <input id="q-edit-pair-input" class="q-input q-mono" style="width:150px;text-transform:uppercase;" value="${esc(p)}" />
            <button class="q-btn q-btn-sm q-btn-primary" data-save-pair="${esc(p)}">Save</button>
            <button class="q-btn q-btn-sm" id="q-cancel-pair">Cancel</button>
          </div>
        </div>`;
      }
      return `<div class="q-entry-row" style="padding:12px 16px;">
        <div class="q-mono"><span style="color:var(--text-muted);margin-right:12px;">${String(idx + 1).padStart(2, '0')}</span><strong>${esc(p)}</strong> <span style="color:var(--text-muted);font-size:11px;margin-left:8px;">para=${esc(p.toLowerCase())}</span></div>
        <div style="display:flex;gap:6px;align-items:center;">
          ${hasW ? `<span class="q-mono" style="font-size:11px;color:var(--up)">Active</span>` : `<button class="q-btn q-btn-sm" data-launch-pair="${esc(p)}">+ Launch</button>`}
          <button class="q-btn q-btn-sm" data-edit-pair="${esc(p)}">Edit</button>
          <button class="q-btn q-btn-sm" data-del-pair="${esc(p)}">Delete</button>
        </div>
      </div>`;
    }).join('');
    mainHtml = `
      <section class="q-card" style="padding:20px;">
        <h2 class="q-display" style="margin:0 0 12px;font-size:16px;">Add Currency Pair</h2>
        <form id="q-add-pair-form" style="display:flex;gap:10px;flex-wrap:wrap;">
          <input id="q-new-pair" class="q-input q-mono" style="flex:1;min-width:200px;text-transform:uppercase;" placeholder="Enter pair (e.g. EURGBP)" />
          <button type="submit" class="q-btn q-btn-primary">+ Add Pair</button>
        </form>
      </section>
      <section class="q-card">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <strong class="q-display">Configured Pairs (${state.pairs.length})</strong>
          <div style="display:flex;gap:8px;">
            <input id="q-pair-search" class="q-input" style="width:180px;" placeholder="Search pairs..." value="${esc(state.pairSearch)}" />
            <button class="q-btn q-btn-sm" id="q-reset-pairs">Restore Defaults</button>
          </div>
        </div>
        <div>${rows || '<div style="padding:24px;text-align:center;color:var(--text-muted);">No matching pairs</div>'}</div>
      </section>`;
  } else if (state.tab === 'widgets') {
    const filtered = snaps.filter((w) => (state.widgetFilter === 'all' || w.status === state.widgetFilter) && (!state.widgetSearch || w.pair.includes(state.widgetSearch.toUpperCase())));
    mainHtml = `
      <div class="q-card" style="padding:12px 16px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;gap:6px;">
          ${['all', 'running', 'paused'].map((f) => `<button class="q-btn q-btn-sm ${state.widgetFilter === f ? 'q-btn-primary' : ''}" data-wfilter="${f}">${f.toUpperCase()}</button>`).join('')}
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          ${snaps.length > 0 ? `<button class="q-btn q-btn-sm" id="q-toolbar-reset-all">↺ Reset All</button>` : ''}
          <input id="q-widget-search" class="q-input" style="width:220px;" placeholder="Filter widgets..." value="${esc(state.widgetSearch)}" />
        </div>
      </div>
      <div class="q-widgets-grid">${filtered.map((w) => `<article class="q-card" data-widget-card="${esc(w.id)}">${renderWidgetHtml(w)}</article>`).join('') || '<div class="q-card" style="padding:32px;text-align:center;color:var(--text-muted);">No widgets match filter.</div>'}</div>`;
  } else if (state.tab === 'settings') {
    const s = state.settings;
    const d = state.diagResult;
    const usingProxy = s.baseUrl.trim() === LOCAL_PHP_PROXY_URL;
    mainHtml = `
      <div class="q-grid-2">
        <section class="q-card" style="padding:20px;display:flex;flex-direction:column;gap:12px;">
          <h2 class="q-display" style="margin:0;font-size:16px;">API Configuration</h2>
          <label style="font-size:12px;">API Base URL
            <input id="q-set-baseurl" class="q-input q-mono" style="margin-top:6px;" value="${esc(s.baseUrl)}" />
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="q-btn q-btn-sm ${!usingProxy ? 'q-btn-primary' : ''}" id="q-use-direct">Direct Upstream URL</button>
            <button class="q-btn q-btn-sm ${usingProxy ? 'q-btn-primary' : ''}" id="q-use-proxy">Local PHP Proxy (./proxy.php)</button>
          </div>
          <div class="q-grid-2">
            <label style="font-size:12px;">Timeout (ms)
              <input id="q-set-timeout" type="number" class="q-input q-mono" style="margin-top:6px;" value="${s.requestTimeoutMs}" />
            </label>
            <label style="font-size:12px;display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid var(--border);border-radius:8px;margin-top:18px;">
              <span>Cache-Busting</span>
              <input id="q-set-cb" type="checkbox" ${s.cacheBusting ? 'checked' : ''} />
            </label>
          </div>
        </section>
        <section class="q-card" style="padding:20px;display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <h2 class="q-display" style="margin:0;font-size:16px;">Collection & Preferences</h2>
            <button class="q-btn q-btn-sm" id="q-reset-settings">Reset Settings</button>
          </div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
            <label style="font-size:12px;">Interval (s)<input id="q-set-int" type="number" class="q-input q-mono" style="margin-top:6px;" value="${s.pollingIntervalSec}" /></label>
            <label style="font-size:12px;">Signals/Cycle<input id="q-set-epc" type="number" class="q-input q-mono" style="margin-top:6px;" value="${s.entriesPerCycle}" /></label>
            <div style="font-size:12px;">Duration<div class="q-input q-mono" style="margin-top:6px;">${s.pollingIntervalSec * s.entriesPerCycle}s</div></div>
          </div>
          <label style="font-size:12px;">Visible Signal Rows in Widget
            <select id="q-set-visrows" class="q-input" style="margin-top:6px;">
              <option value="all" ${s.visibleEntriesLimit === 'all' ? 'selected' : ''}>Show All Entries (No Scrollbar)</option>
              <option value="6" ${s.visibleEntriesLimit === 6 ? 'selected' : ''}>Show Last 6 Entries</option>
              <option value="4" ${s.visibleEntriesLimit === 4 ? 'selected' : ''}>Show Last 4 Entries</option>
              <option value="0" ${s.visibleEntriesLimit === 0 ? 'selected' : ''}>Hide Rows (Analysis &amp; Entry 13 Only)</option>
            </select>
          </label>
          <div class="q-grid-2" style="gap:8px;">
            <label style="font-size:12px;display:flex;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:8px;"><span>Auto-start</span><input id="q-set-auto" type="checkbox" ${s.autoStart ? 'checked' : ''} /></label>
            <label style="font-size:12px;display:flex;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:8px;"><span>Sound Alerts</span><input id="q-set-sound" type="checkbox" ${s.soundEnabled ? 'checked' : ''} /></label>
            <label style="font-size:12px;display:flex;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:8px;"><span>Animations</span><input id="q-set-anim" type="checkbox" ${s.animationsEnabled ? 'checked' : ''} /></label>
            <label style="font-size:12px;display:flex;justify-content:space-between;padding:9px 12px;border:1px solid var(--border);border-radius:8px;"><span>Dark Theme</span><input id="q-set-dark" type="checkbox" ${s.theme === 'dark' ? 'checked' : ''} /></label>
          </div>
        </section>
      </div>
      <section class="q-card">
        <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div>
            <strong class="q-display">API Connection Diagnostics</strong>
            <div style="font-size:12px;color:var(--text-muted);">Test a live Fetch request using your active endpoint.</div>
          </div>
          <div style="display:flex;gap:8px;">
            <select id="q-diag-pair" class="q-input q-mono" style="width:120px;">
              ${state.pairs.map((p) => `<option value="${esc(p)}" ${state.diagPair === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
            </select>
            <button class="q-btn q-btn-primary q-btn-sm" id="q-test-api">${d.status === 'testing' ? 'Testing...' : 'Test API Connection'}</button>
          </div>
        </div>
        <div style="padding:16px 20px;font-size:12px;display:flex;flex-direction:column;gap:8px;" class="q-mono">
          <div>Endpoint: ${esc(buildSignalUrl(s.baseUrl, state.diagPair || state.pairs[0] || 'EURJPY', s.cacheBusting))}</div>
          <div>Status: <strong>${esc(d.status.toUpperCase())}</strong> · HTTP ${d.httpStatus ?? '—'} · ${d.durationMs !== null ? `${d.durationMs}ms` : '—'} · Signal: <strong>${esc(d.parsedSignal || '—')}</strong> ${d.rawResponse ? `(raw: ${esc(d.rawResponse)})` : ''}</div>
          ${d.lastError ? `<div style="color:var(--down);">Error: ${esc(d.lastError)}</div>` : ''}
        </div>
      </section>`;
  }

  let modalHtml = '';
  if (state.addModalOpen) {
    const unadded = state.pairs.filter((p) => !activePairsSet.has(p));
    const filtered = state.pairs.filter((p) => !state.modalSearch || p.includes(state.modalSearch.toUpperCase()));
    const allSel = unadded.length > 0 && unadded.every((p) => state.modalSelected.includes(p));
    modalHtml = `
      <div class="q-modal-backdrop" id="q-modal-backdrop">
        <div class="q-modal">
          <div style="padding:16px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;">
            <strong class="q-display">Add Signal Widget</strong>
            <button class="q-btn-icon" id="q-close-modal">✕</button>
          </div>
          <div style="padding:16px 20px;display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;gap:8px;">
              <input id="q-modal-search" class="q-input" placeholder="Search currency pair..." value="${esc(state.modalSearch)}" />
              <button class="q-btn q-btn-sm" id="q-modal-selall" ${unadded.length === 0 ? 'disabled' : ''}>${allSel ? 'Clear' : `Select All (${unadded.length})`}</button>
            </div>
            <div style="max-height:260px;overflow-y:auto;border:1px solid var(--border);border-radius:8px;">
              ${filtered.map((p) => {
                const exists = activePairsSet.has(p);
                const checked = state.modalSelected.includes(p);
                return `<button type="button" data-modal-pair="${esc(p)}" ${exists ? 'disabled' : ''} style="width:100%;display:flex;justify-content:space-between;padding:10px 14px;border:none;border-bottom:1px solid var(--border);background:${checked ? 'rgba(14,165,233,0.12)' : 'transparent'};color:var(--text);cursor:${exists ? 'not-allowed' : 'pointer'};opacity:${exists ? 0.45 : 1};" class="q-mono">
                  <span>${checked || exists ? '☑' : '☐'} ${esc(p)}</span>
                  <span style="font-size:11px;color:var(--text-muted)">${exists ? 'Active' : `?para=${esc(p.toLowerCase())}`}</span>
                </button>`;
              }).join('')}
            </div>
          </div>
          <div style="padding:14px 20px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;background:var(--surface-alt);">
            <span style="font-size:12px;color:var(--text-muted)">${state.modalSelected.length} selected</span>
            <div style="display:flex;gap:8px;">
              <button class="q-btn q-btn-sm" id="q-cancel-modal">Cancel</button>
              <button class="q-btn q-btn-sm q-btn-primary" id="q-confirm-add" ${state.modalSelected.length === 0 ? 'disabled' : ''}>Add Widget</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  root.innerHTML = `
    <div class="q-shell">
      <aside class="q-sidebar desktop-only">${sidebarBody}</aside>
      ${state.mobileNav ? `<div class="q-drawer-backdrop" id="q-drawer-bg"><aside class="q-sidebar" style="height:100vh;">${sidebarBody}</aside></div>` : ''}
      <div class="q-main-wrap">
        <header class="q-header">
          <div class="q-header-left">
            <button class="q-btn-icon q-mobile-only" id="q-open-drawer">☰</button>
            <div>
              <h1 class="q-header-title">${titles[state.tab]} <span class="q-mono" style="font-size:12px;color:var(--text-muted);font-weight:400;">${APP_VERSION}</span></h1>
              <div class="q-header-meta" id="q-header-meta"></div>
            </div>
          </div>
          <div class="q-header-actions">
            <button class="q-btn q-btn-sm" id="q-theme-btn">${state.settings.theme === 'dark' ? '☀' : '☾'}</button>
            <button class="q-btn q-btn-primary" id="q-open-add">+ Add Widget</button>
          </div>
        </header>
        <main class="q-main">${mainHtml}</main>
      </div>
    </div>
    ${modalHtml}`;

  updateHeaderMeta();
  updateStatsStrip();
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tab = btn.getAttribute('data-nav');
      state.mobileNav = false;
      renderApp();
    });
  });

  document.getElementById('q-open-drawer')?.addEventListener('click', () => { state.mobileNav = true; renderApp(); });
  document.getElementById('q-drawer-bg')?.addEventListener('click', (e) => { if (e.target.id === 'q-drawer-bg') { state.mobileNav = false; renderApp(); } });

  document.getElementById('q-theme-btn')?.addEventListener('click', () => {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    saveSettings(state.settings);
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');
    renderApp();
  });

  const openModal = () => {
    const active = new Set(getSnapshots().map((w) => w.pair));
    const first = state.pairs.find((p) => !active.has(p));
    state.modalSearch = '';
    state.modalSelected = first ? [first] : [];
    state.addModalOpen = true;
    renderApp();
  };
  document.getElementById('q-open-add')?.addEventListener('click', openModal);
  document.getElementById('q-empty-add')?.addEventListener('click', openModal);
  document.getElementById('q-close-modal')?.addEventListener('click', () => { state.addModalOpen = false; renderApp(); });
  document.getElementById('q-cancel-modal')?.addEventListener('click', () => { state.addModalOpen = false; renderApp(); });
  document.getElementById('q-modal-search')?.addEventListener('input', (e) => {
    state.modalSearch = e.target.value;
    renderApp();
    document.getElementById('q-modal-search')?.focus();
  });
  document.getElementById('q-modal-selall')?.addEventListener('click', () => {
    const active = new Set(getSnapshots().map((w) => w.pair));
    const unadded = state.pairs.filter((p) => !active.has(p));
    const allSel = unadded.every((p) => state.modalSelected.includes(p));
    state.modalSelected = allSel ? [] : [...unadded];
    renderApp();
  });
  document.querySelectorAll('[data-modal-pair]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = btn.getAttribute('data-modal-pair');
      state.modalSelected = state.modalSelected.includes(p) ? state.modalSelected.filter((x) => x !== p) : [...state.modalSelected, p];
      renderApp();
    });
  });
  document.getElementById('q-confirm-add')?.addEventListener('click', () => {
    const active = new Set(getSnapshots().map((w) => w.pair));
    for (const p of state.modalSelected) {
      if (!active.has(p)) {
        active.add(p);
        createWidget({id: `w_${p}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, pair: p, minimized: false, createdAt: Date.now()});
      }
    }
    persistWidgets();
    state.addModalOpen = false;
    renderApp();
  });

  document.getElementById('q-pause-all')?.addEventListener('click', () => { state.schedulers.forEach((s) => s.pause()); renderApp(); });
  document.getElementById('q-resume-all')?.addEventListener('click', () => { state.schedulers.forEach((s) => s.resume()); renderApp(); });
  document.getElementById('q-reset-all')?.addEventListener('click', () => { state.schedulers.forEach((s) => s.reset()); renderApp(); });
  document.getElementById('q-toolbar-reset-all')?.addEventListener('click', () => { state.schedulers.forEach((s) => s.reset()); renderApp(); });

  // Delegated widget card button actions
  document.querySelector('.q-main')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.getAttribute('data-action');
    const id = btn.getAttribute('data-id');
    const sched = state.schedulers.get(id);
    if (!sched) return;
    if (action === 'pause') sched.pause();
    else if (action === 'resume') sched.resume();
    else if (action === 'reset') sched.reset();
    else if (action === 'min') { sched.setMinimized(!sched.minimized); persistWidgets(); }
    else if (action === 'remove') {
      sched.destroy();
      state.schedulers.delete(id);
      state.widgetOrder = state.widgetOrder.filter((x) => x !== id);
      persistWidgets();
      renderApp();
    }
  });

  // Pair Management handlers
  document.getElementById('q-add-pair-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = normalizePair(document.getElementById('q-new-pair')?.value);
    if (val.length >= 3 && val.length <= 16 && !state.pairs.includes(val)) {
      state.pairs.push(val);
      savePairs(state.pairs);
      renderApp();
    }
  });
  document.getElementById('q-pair-search')?.addEventListener('input', (e) => {
    state.pairSearch = e.target.value;
    renderApp();
    document.getElementById('q-pair-search')?.focus();
  });
  document.getElementById('q-reset-pairs')?.addEventListener('click', () => {
    state.pairs = [...DEFAULT_PAIRS];
    savePairs(state.pairs);
    renderApp();
  });
  document.querySelectorAll('[data-del-pair]').forEach((b) => b.addEventListener('click', () => {
    const p = b.getAttribute('data-del-pair');
    state.pairs = state.pairs.filter((x) => x !== p);
    savePairs(state.pairs);
    renderApp();
  }));
  document.querySelectorAll('[data-edit-pair]').forEach((b) => b.addEventListener('click', () => {
    state.editingPair = b.getAttribute('data-edit-pair');
    renderApp();
  }));
  document.getElementById('q-cancel-pair')?.addEventListener('click', () => { state.editingPair = null; renderApp(); });
  document.querySelectorAll('[data-save-pair]').forEach((b) => b.addEventListener('click', () => {
    const oldP = b.getAttribute('data-save-pair');
    const nextP = normalizePair(document.getElementById('q-edit-pair-input')?.value);
    if (nextP.length >= 3 && (nextP === oldP || !state.pairs.includes(nextP))) {
      state.pairs = state.pairs.map((p) => (p === oldP ? nextP : p));
      savePairs(state.pairs);
      state.schedulers.forEach((s) => { if (s.pair === oldP) s.updatePair(nextP); });
      persistWidgets();
    }
    state.editingPair = null;
    renderApp();
  }));
  document.querySelectorAll('[data-launch-pair]').forEach((b) => b.addEventListener('click', () => {
    const p = b.getAttribute('data-launch-pair');
    const active = new Set(getSnapshots().map((w) => w.pair));
    if (!active.has(p)) {
      createWidget({id: `w_${p}_${Date.now()}`, pair: p, minimized: false, createdAt: Date.now()});
      persistWidgets();
    }
    state.tab = 'dashboard';
    renderApp();
  }));

  // Signal Widgets filter
  document.querySelectorAll('[data-wfilter]').forEach((b) => b.addEventListener('click', () => {
    state.widgetFilter = b.getAttribute('data-wfilter');
    renderApp();
  }));
  document.getElementById('q-widget-search')?.addEventListener('input', (e) => {
    state.widgetSearch = e.target.value;
    renderApp();
    document.getElementById('q-widget-search')?.focus();
  });

  // Settings & Diagnostics handlers
  const updSet = (patch) => { Object.assign(state.settings, patch); saveSettings(state.settings); };
  document.getElementById('q-set-baseurl')?.addEventListener('change', (e) => updSet({baseUrl: e.target.value.trim() || DEFAULT_BASE_URL}));
  document.getElementById('q-use-direct')?.addEventListener('click', () => { updSet({baseUrl: DEFAULT_BASE_URL}); renderApp(); });
  document.getElementById('q-use-proxy')?.addEventListener('click', () => { updSet({baseUrl: LOCAL_PHP_PROXY_URL}); renderApp(); });
  document.getElementById('q-set-timeout')?.addEventListener('change', (e) => updSet({requestTimeoutMs: Math.min(30000, Math.max(1000, Number(e.target.value) || 8000))}));
  document.getElementById('q-set-int')?.addEventListener('change', (e) => { updSet({pollingIntervalSec: Math.min(60, Math.max(2, Math.round(Number(e.target.value) || 5)))}); renderApp(); });
  document.getElementById('q-set-epc')?.addEventListener('change', (e) => { updSet({entriesPerCycle: Math.min(60, Math.max(3, Math.round(Number(e.target.value) || 12)))}); renderApp(); });
  document.getElementById('q-set-visrows')?.addEventListener('change', (e) => { const v = e.target.value; updSet({visibleEntriesLimit: v === 'all' ? 'all' : Number(v)}); renderApp(); });
  document.getElementById('q-set-cb')?.addEventListener('change', (e) => updSet({cacheBusting: e.target.checked}));
  document.getElementById('q-set-auto')?.addEventListener('change', (e) => updSet({autoStart: e.target.checked}));
  document.getElementById('q-set-sound')?.addEventListener('change', (e) => updSet({soundEnabled: e.target.checked}));
  document.getElementById('q-set-anim')?.addEventListener('change', (e) => updSet({animationsEnabled: e.target.checked}));
  document.getElementById('q-set-dark')?.addEventListener('change', (e) => {
    updSet({theme: e.target.checked ? 'dark' : 'light'});
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');
  });
  document.getElementById('q-reset-settings')?.addEventListener('click', () => {
    state.settings = {...DEFAULT_SETTINGS};
    saveSettings(state.settings);
    document.documentElement.classList.toggle('dark', state.settings.theme === 'dark');
    renderApp();
  });
  document.getElementById('q-diag-pair')?.addEventListener('change', (e) => { state.diagPair = e.target.value; });
  document.getElementById('q-test-api')?.addEventListener('click', async () => {
    const pair = state.diagPair || state.pairs[0] || 'EURJPY';
    state.diagResult = {status: 'testing', endpointUrl: '', timestamp: formatClock(Date.now()), rawResponse: null, parsedSignal: null, httpStatus: null, durationMs: null, lastError: null, isCorsSuspected: false};
    renderApp();
    const res = await fetchSignal({baseUrl: state.settings.baseUrl, pair, timeoutMs: state.settings.requestTimeoutMs, cacheBusting: state.settings.cacheBusting});
    state.diagResult = {
      status: res.requestStatus === 'OK' ? 'success' : 'error',
      endpointUrl: res.endpointUrl,
      timestamp: formatClock(Date.now()),
      rawResponse: res.rawResponse || '(empty)',
      parsedSignal: res.signal,
      httpStatus: res.httpStatus,
      durationMs: res.durationMs,
      lastError: res.errorMessage,
      isCorsSuspected: res.isCorsSuspected,
    };
    renderApp();
  });
}

setInterval(updateHeaderMeta, 1000);
renderApp();
