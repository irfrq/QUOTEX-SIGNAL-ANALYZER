import type {AppSettings} from '../types/quotex';

export const APP_VERSION = 'V1';

export const DEFAULT_PAIRS: string[] = [
  'EURJPY',
  'EURUSD',
  'GBPUSD',
  'GBPJPY',
  'USDJPY',
  'AUDUSD',
  'AUDJPY',
  'NZDUSD',
  'USDCAD',
  'USDCHF',
];

export const DEFAULT_BASE_URL = 'https://ai-tradebot.com/newsignal/signal.php';

export const DEFAULT_SETTINGS: AppSettings = {
  baseUrl: DEFAULT_BASE_URL,
  requestTimeoutMs: 4500,
  cacheBusting: true,
  pollingIntervalSec: 5,
  entriesPerCycle: 12,
  soundEnabled: false,
  animationsEnabled: true,
  autoStart: true,
  theme: 'dark',
};

export const STORAGE_KEYS = {
  PAIRS: 'quotex_signal_analyzer_v1_pairs',
  WIDGETS: 'quotex_signal_analyzer_v1_widgets',
  SETTINGS: 'quotex_signal_analyzer_v1_settings',
} as const;

export const PHP_PROXY_SNIPPET = `<?php
/**
 * Optional CORS Proxy for Quotex Signal Analyzer (V1)
 * Host this file on any PHP-enabled server if the upstream endpoint
 * does not return Access-Control-Allow-Origin headers.
 * Then set API Base URL in Settings to: https://yourdomain.com/proxy.php
 */
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Content-Type: text/plain; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$para = isset($_GET['para']) ? strtolower(trim($_GET['para'])) : '';
if (!preg_match('/^[a-z0-9_-]{3,16}$/', $para)) {
    http_response_code(400);
    echo 'INVALID_PAIR';
    exit;
}

$targetUrl = 'https://ai-tradebot.com/newsignal/signal.php?para=' . urlencode($para);
$ch = curl_init($targetUrl);
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 4,
    CURLOPT_CONNECTTIMEOUT => 3,
    CURLOPT_FOLLOWLOCATION => false,
    CURLOPT_HTTPHEADER => ['Cache-Control: no-cache'],
]);

$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
$curlErr = curl_error($ch);
curl_close($ch);

if ($response === false || $httpCode < 200 || $httpCode >= 300) {
    http_response_code($httpCode ?: 502);
    echo $curlErr ? 'PROXY_ERROR' : 'UPSTREAM_ERROR';
    exit;
}

echo trim($response);
`;
