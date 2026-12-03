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
export const LOCAL_PHP_PROXY_URL = './proxy.php';

export const DEFAULT_SETTINGS: AppSettings = {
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

export const STORAGE_KEYS = {
  PAIRS: 'quotex_signal_analyzer_v1_pairs',
  WIDGETS: 'quotex_signal_analyzer_v1_widgets',
  SETTINGS: 'quotex_signal_analyzer_v1_settings',
} as const;

export const PHP_PROXY_SNIPPET = `<?php
/**
 * Same-Origin PHP Proxy for Quotex Signal Analyzer (V1)
 * Upload alongside index.html and assets/ on your PHP hosting server.
 * In Settings, set API Base URL to: ./proxy.php
 */

header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('Content-Type: application/json; charset=utf-8');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$para = isset($_GET['para']) ? strtolower(trim((string) $_GET['para'])) : '';
if (!preg_match('/^[a-z0-9_-]{3,16}$/', $para)) {
    http_response_code(400);
    echo json_encode(['error' => 'INVALID_PAIR']);
    exit;
}

$targetUrl = 'https://ai-tradebot.com/newsignal/signal.php?para=' . urlencode($para);
$response = false;
$httpCode = 0;
$errorMsg = '';

if (function_exists('curl_init')) {
    $ch = curl_init($targetUrl);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 8,
        CURLOPT_CONNECTTIMEOUT => 4,
        CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_USERAGENT => 'QuotexSignalAnalyzer/1.0',
        CURLOPT_HTTPHEADER => [
            'Accept: application/json, text/plain, */*',
            'Cache-Control: no-cache',
        ],
    ]);

    $response = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $errorMsg = curl_error($ch);
    curl_close($ch);
} elseif (ini_get('allow_url_fopen')) {
    $context = stream_context_create([
        'http' => [
            'method' => 'GET',
            'timeout' => 8,
            'ignore_errors' => true,
            'header' => "Accept: application/json, text/plain, */*\\r\\nCache-Control: no-cache\\r\\n",
        ],
    ]);

    $response = @file_get_contents($targetUrl, false, $context);
    if (isset($http_response_header[0]) && preg_match('/\\s(\\d{3})\\s/', $http_response_header[0], $matches)) {
        $httpCode = (int) $matches[1];
    } elseif ($response !== false) {
        $httpCode = 200;
    }
} else {
    http_response_code(500);
    echo json_encode(['error' => 'PHP_NO_HTTP_CLIENT']);
    exit;
}

if ($response === false || $httpCode < 200 || $httpCode >= 300) {
    http_response_code($httpCode >= 400 ? $httpCode : 502);
    echo json_encode([
        'error' => $errorMsg !== '' ? 'PROXY_FETCH_ERROR' : 'UPSTREAM_ERROR',
        'status' => $httpCode,
    ]);
    exit;
}

echo trim((string) $response);
`;
