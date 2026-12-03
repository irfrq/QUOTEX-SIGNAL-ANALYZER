import {useEffect, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Download,
  Loader2,
  Play,
  Terminal,
} from 'lucide-react';
import {LOCAL_PHP_PROXY_URL, PHP_PROXY_SNIPPET} from '../constants/defaults';
import {buildSignalUrl, fetchSignal} from '../services/signalApi';
import type {AppSettings, DiagnosticsResult} from '../types/quotex';
import {formatClockTime} from '../utils/analyzer';

interface DiagnosticsPanelProps {
  pairs: string[];
  settings: AppSettings;
  initialPair?: string | null;
  onUseLocalProxy?: () => void;
}

export function DiagnosticsPanel({
  pairs,
  settings,
  initialPair,
  onUseLocalProxy,
}: DiagnosticsPanelProps) {
  const [selectedPair, setSelectedPair] = useState<string>(
    initialPair && pairs.includes(initialPair)
      ? initialPair
      : pairs[0] ?? 'EURJPY'
  );
  const [copiedProxy, setCopiedProxy] = useState(false);

  const [result, setResult] = useState<DiagnosticsResult>(() => ({
    status: 'idle',
    endpointUrl: buildSignalUrl(
      settings.baseUrl,
      initialPair ?? pairs[0] ?? 'EURJPY',
      false
    ),
    pair: initialPair ?? pairs[0] ?? 'EURJPY',
    timestamp: null,
    rawResponse: null,
    parsedSignal: null,
    httpStatus: null,
    durationMs: null,
    lastError: null,
    isCorsSuspected: false,
    requestStatus: null,
  }));

  useEffect(() => {
    if (initialPair && pairs.includes(initialPair)) {
      setSelectedPair(initialPair);
    } else if (!pairs.includes(selectedPair) && pairs.length > 0) {
      setSelectedPair(pairs[0]);
    }
  }, [initialPair, pairs, selectedPair]);

  const previewEndpoint = buildSignalUrl(
    settings.baseUrl,
    selectedPair,
    settings.cacheBusting
  );

  const handleTestConnection = async () => {
    setResult({
      status: 'testing',
      endpointUrl: previewEndpoint,
      pair: selectedPair,
      timestamp: formatClockTime(Date.now()),
      rawResponse: null,
      parsedSignal: null,
      httpStatus: null,
      durationMs: null,
      lastError: null,
      isCorsSuspected: false,
      requestStatus: null,
    });

    const response = await fetchSignal({
      baseUrl: settings.baseUrl,
      pair: selectedPair,
      timeoutMs: settings.requestTimeoutMs,
      cacheBusting: settings.cacheBusting,
    });

    setResult({
      status: response.requestStatus === 'OK' ? 'success' : 'error',
      endpointUrl: response.endpointUrl,
      pair: selectedPair,
      timestamp: formatClockTime(Date.now()),
      rawResponse: response.rawResponse || '(empty)',
      parsedSignal: response.signal,
      httpStatus: response.httpStatus,
      durationMs: response.durationMs,
      lastError: response.errorMessage,
      isCorsSuspected: response.isCorsSuspected,
      requestStatus: response.requestStatus,
    });
  };

  const handleCopyProxy = async () => {
    try {
      await navigator.clipboard.writeText(PHP_PROXY_SNIPPET);
      setCopiedProxy(true);
      window.setTimeout(() => setCopiedProxy(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadProxy = () => {
    const blob = new Blob([PHP_PROXY_SNIPPET], {type: 'application/x-php'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'proxy.php';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const usingLocalProxy = settings.baseUrl.trim() === LOCAL_PHP_PROXY_URL;

  return (
    <section
      id="api-diagnostics"
      className="rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0F1623] overflow-hidden"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Activity className="h-4 w-4 text-sky-500" />
            <span>API Connection Diagnostics</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Executes a live Fetch request directly from your browser with zero simulated results.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={selectedPair}
            onChange={(e) => setSelectedPair(e.target.value)}
            aria-label="Select currency pair for diagnostics"
            className="px-3 py-2 text-xs font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#080C16] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-sky-500/50"
          >
            {pairs.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={result.status === 'testing' || pairs.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
          >
            {result.status === 'testing' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>Test API Connection</span>
          </button>
        </div>
      </div>

      {/* Diagnostic Telemetry Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800/80 text-xs">
        <div className="p-4 space-y-1">
          <div className="text-slate-500 dark:text-slate-400">Connection Status</div>
          <div
            className={`font-mono font-bold ${
              result.status === 'success'
                ? 'text-emerald-600 dark:text-emerald-400'
                : result.status === 'error'
                  ? 'text-rose-600 dark:text-rose-400'
                  : result.status === 'testing'
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-700 dark:text-slate-300'
            }`}
          >
            {result.status === 'idle' && 'Not Tested'}
            {result.status === 'testing' && 'Testing...'}
            {result.status === 'success' && 'Connected (Valid Signal)'}
            {result.status === 'error' &&
              (result.isCorsSuspected
                ? 'CORS / Network Blocked'
                : result.requestStatus || 'Failed')}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="text-slate-500 dark:text-slate-400">HTTP Status & Duration</div>
          <div className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
            {result.httpStatus !== null ? `HTTP ${result.httpStatus}` : '—'} ·{' '}
            {result.durationMs !== null ? `${result.durationMs}ms` : '—'}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="text-slate-500 dark:text-slate-400">Last Response</div>
          <div className="font-mono font-bold text-slate-900 dark:text-white">
            {result.parsedSignal ? (
              <span>
                {result.parsedSignal}{' '}
                <span className="font-normal text-slate-400">
                  (raw: {result.rawResponse})
                </span>
              </span>
            ) : (
              '—'
            )}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="text-slate-500 dark:text-slate-400">Last Timestamp</div>
          <div className="font-mono text-slate-900 dark:text-white tabular-nums">
            {result.timestamp ?? '—'}
          </div>
        </div>
      </div>

      {/* Endpoint & Error Details */}
      <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3 text-xs">
        <div>
          <span className="text-slate-500 dark:text-slate-400">Current Endpoint: </span>
          <span className="font-mono text-slate-800 dark:text-slate-200 break-all">
            {result.status === 'idle' ? previewEndpoint : result.endpointUrl}
          </span>
        </div>

        {result.lastError && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-3.5 text-rose-700 dark:text-rose-300 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-500" />
            <div className="space-y-1">
              <div className="font-semibold">Last Error</div>
              <p className="leading-relaxed">{result.lastError}</p>
            </div>
          </div>
        )}
      </div>

      {/* PHP Server Hosting & Proxy Setup */}
      <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0B101B] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
            <Terminal className="h-4 w-4 text-sky-500" />
            <span>PHP Shared Hosting Deployment & Same-Origin Proxy</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onUseLocalProxy && !usingLocalProxy && (
              <button
                type="button"
                onClick={onUseLocalProxy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
              >
                <span>Use ./proxy.php</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadProxy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1623] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download proxy.php</span>
            </button>
            <button
              type="button"
              onClick={handleCopyProxy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F1623] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {copiedProxy ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Copied proxy.php</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy proxy.php</span>
                </>
              )}
            </button>
          </div>
        </div>

        <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          <li>
            Upload the compiled <code className="text-sky-600 dark:text-sky-400">php-hosting/</code> (or{' '}
            <code className="text-sky-600 dark:text-sky-400">dist/</code>) folder contents (<code className="text-sky-600 dark:text-sky-400">index.html</code>,{' '}
            <code className="text-sky-600 dark:text-sky-400">assets/</code>, <code className="text-sky-600 dark:text-sky-400">proxy.php</code>, and{' '}
            <code className="text-sky-600 dark:text-sky-400">.htaccess</code>) to your PHP server&apos;s{' '}
            <code className="text-sky-600 dark:text-sky-400">public_html/</code> or subfolder. Do not upload raw <code className="text-sky-600 dark:text-sky-400">src/*.tsx</code> files.
          </li>
          <li>
            If your hosting blocks direct browser requests or serves over HTTP, set <strong>API Base URL</strong> above to{' '}
            <code className="text-sky-600 dark:text-sky-400">./proxy.php</code> so requests route through your PHP server.
          </li>
        </ol>

        <pre className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-200 text-[11px] overflow-x-auto terminal-scroll leading-relaxed">
          <code>{PHP_PROXY_SNIPPET}</code>
        </pre>
      </div>
    </section>
  );
}
