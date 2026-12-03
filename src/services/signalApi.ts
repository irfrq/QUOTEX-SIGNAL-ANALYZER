import type {RequestStatus, SignalValue} from '../types/quotex';

export interface SignalFetchResult {
  signal: SignalValue;
  rawResponse: string;
  requestStatus: RequestStatus;
  httpStatus: number | null;
  errorMessage: string | null;
  isCorsSuspected: boolean;
  durationMs: number;
  endpointUrl: string;
  abortedByCaller: boolean;
}

/**
 * Constructs the dynamic API URL using the required pattern:
 * `${BASE_URL}?para=${pair.toLowerCase()}`
 * plus an optional cache-busting parameter when enabled.
 */
export function buildSignalUrl(
  baseUrl: string,
  pair: string,
  cacheBusting: boolean
): string {
  const trimmedBase = baseUrl.trim().replace(/[?&]+$/, '');
  const normalizedPair = pair.trim().toLowerCase();
  const sep = trimmedBase.includes('?') ? '&' : '?';
  const baseWithParam = `${trimmedBase}${sep}para=${encodeURIComponent(normalizedPair)}`;

  if (!cacheBusting) {
    return baseWithParam;
  }

  return `${baseWithParam}&_cb=${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Parses upstream API responses in either JSON (e.g. ["UP"], ["DOWN"], "UP")
 * or plain-text ("UP", "DOWN") formats.
 * Accepts ONLY exact "UP" or "DOWN" after normalization; anything else is "N/A".
 */
export function parseSignalResponse(rawText: string): {
  signal: SignalValue;
  isValid: boolean;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {signal: 'N/A', isValid: false};
  }

  let candidate: string | null = null;

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed) && parsed.length > 0 && typeof parsed[0] === 'string') {
      candidate = parsed[0];
    } else if (typeof parsed === 'string') {
      candidate = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const val = record['0'] ?? record.signal ?? record.direction ?? record.result;
      if (typeof val === 'string') {
        candidate = val;
      }
    }
  } catch {
    // Not JSON — fall back to plain text
    candidate = trimmed;
  }

  const normalized = candidate ? candidate.trim().toUpperCase() : '';
  if (normalized === 'UP') {
    return {signal: 'UP', isValid: true};
  }
  if (normalized === 'DOWN') {
    return {signal: 'DOWN', isValid: true};
  }
  return {signal: 'N/A', isValid: false};
}

/**
 * Fetches a single real signal from the configured endpoint.
 * Never returns mocked or simulated values.
 */
export async function fetchSignal(options: {
  baseUrl: string;
  pair: string;
  timeoutMs: number;
  cacheBusting: boolean;
  externalSignal?: AbortSignal;
}): Promise<SignalFetchResult> {
  const {baseUrl, pair, timeoutMs, cacheBusting, externalSignal} = options;
  const endpointUrl = buildSignalUrl(baseUrl, pair, cacheBusting);
  const startedAt = performance.now();

  const timeoutController = new AbortController();
  let timedOut = false;
  let abortedByCaller = false;

  const onExternalAbort = () => {
    abortedByCaller = true;
    timeoutController.abort('caller_aborted');
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      return {
        signal: 'N/A',
        rawResponse: '',
        requestStatus: 'TIMEOUT',
        httpStatus: null,
        errorMessage: 'Request cancelled',
        isCorsSuspected: false,
        durationMs: 0,
        endpointUrl,
        abortedByCaller: true,
      };
    }
    externalSignal.addEventListener('abort', onExternalAbort, {once: true});
  }

  const timeoutHandle = window.setTimeout(() => {
    timedOut = true;
    timeoutController.abort('timeout');
  }, timeoutMs);

  try {
    const response = await fetch(endpointUrl, {
      method: 'GET',
      cache: 'no-store',
      mode: 'cors',
      headers: {
        Accept: 'application/json, text/plain, */*',
      },
      signal: timeoutController.signal,
    });

    const durationMs = Math.round(performance.now() - startedAt);
    const httpStatus = response.status;

    if (!response.ok) {
      const bodyPreview = (await response.text().catch(() => '')).slice(0, 120);
      return {
        signal: 'N/A',
        rawResponse: bodyPreview,
        requestStatus: 'HTTP_ERROR',
        httpStatus,
        errorMessage: `HTTP ${httpStatus} ${response.statusText || 'Error'}`.trim(),
        isCorsSuspected: false,
        durationMs,
        endpointUrl,
        abortedByCaller: false,
      };
    }

    const rawText = await response.text();
    const trimmedPreview = rawText.trim().slice(0, 120);
    const parsed = parseSignalResponse(rawText);

    return {
      signal: parsed.signal,
      rawResponse: trimmedPreview,
      requestStatus: parsed.isValid ? 'OK' : 'INVALID_RESPONSE',
      httpStatus,
      errorMessage: parsed.isValid
        ? null
        : trimmedPreview
          ? `Unexpected response "${trimmedPreview}" (expected UP, DOWN, or ["UP"]/["DOWN"])`
          : 'Empty response body received',
      isCorsSuspected: false,
      durationMs,
      endpointUrl,
      abortedByCaller: false,
    };
  } catch (err) {
    const durationMs = Math.round(performance.now() - startedAt);

    if (abortedByCaller) {
      return {
        signal: 'N/A',
        rawResponse: '',
        requestStatus: 'TIMEOUT',
        httpStatus: null,
        errorMessage: 'Cancelled by widget control',
        isCorsSuspected: false,
        durationMs,
        endpointUrl,
        abortedByCaller: true,
      };
    }

    if (timedOut || (err instanceof DOMException && err.name === 'AbortError')) {
      return {
        signal: 'N/A',
        rawResponse: '',
        requestStatus: 'TIMEOUT',
        httpStatus: null,
        errorMessage: `Request timed out after ${timeoutMs}ms`,
        isCorsSuspected: false,
        durationMs,
        endpointUrl,
        abortedByCaller: false,
      };
    }

    // In browsers, fetch() throws TypeError when blocked by CORS policy, DNS failure,
    // SSL issues, or offline state (and gives no HTTP status code).
    const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
    const isCorsLikely = isOnline && err instanceof TypeError;
    const rawErrMsg = err instanceof Error ? err.message : 'Network request failed';

    return {
      signal: 'N/A',
      rawResponse: '',
      requestStatus: 'CORS_OR_NETWORK',
      httpStatus: null,
      errorMessage: isCorsLikely
        ? `Blocked by browser CORS policy or unreachable endpoint (${rawErrMsg}). A server-side PHP proxy may be required if the API lacks Access-Control-Allow-Origin headers.`
        : `Network error: ${rawErrMsg}`,
      isCorsSuspected: isCorsLikely,
      durationMs,
      endpointUrl,
      abortedByCaller: false,
    };
  } finally {
    window.clearTimeout(timeoutHandle);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}
