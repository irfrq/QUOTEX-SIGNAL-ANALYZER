import type {
  FinalRecommendation,
  RecommendationType,
  SignalAnalysis,
  SignalEntry,
} from '../types/quotex';

/**
 * Majority-Based Signal Analysis Algorithm (V1)
 *
 * Counts UP, DOWN, and N/A responses across the collected entries.
 * N/A responses are excluded from the directional percentage denominator:
 *   Valid Responses = UP Count + DOWN Count
 *   UP Percentage   = (UP Count / Valid Responses) * 100
 *   DOWN Percentage = (DOWN Count / Valid Responses) * 100
 *
 * Decision rules:
 *   1. If Valid Responses === 0 -> INSUFFICIENT_DATA
 *   2. If UP Count > DOWN Count -> ENTER_ON_UP
 *   3. If DOWN Count > UP Count -> ENTER_ON_DOWN
 *   4. If UP Count === DOWN Count -> NO_CLEAR_SIGNAL
 *
 * Note: This is a descriptive majority summary of the 12 sampled API responses,
 * not a guarantee of future candle direction.
 */
export function computeAnalysis(entries: SignalEntry[]): SignalAnalysis {
  let upCount = 0;
  let downCount = 0;
  let naCount = 0;

  for (const entry of entries) {
    if (entry.signal === 'UP') {
      upCount += 1;
    } else if (entry.signal === 'DOWN') {
      downCount += 1;
    } else {
      naCount += 1;
    }
  }

  const validResponses = upCount + downCount;
  const upPercentage = validResponses > 0 ? (upCount / validResponses) * 100 : 0;
  const downPercentage = validResponses > 0 ? (downCount / validResponses) * 100 : 0;

  let provisionalDirection: RecommendationType;
  if (validResponses === 0) {
    provisionalDirection = 'INSUFFICIENT_DATA';
  } else if (upCount > downCount) {
    provisionalDirection = 'ENTER_ON_UP';
  } else if (downCount > upCount) {
    provisionalDirection = 'ENTER_ON_DOWN';
  } else {
    provisionalDirection = 'NO_CLEAR_SIGNAL';
  }

  return {
    totalCollected: entries.length,
    upCount,
    downCount,
    naCount,
    validResponses,
    upPercentage,
    downPercentage,
    provisionalDirection,
  };
}

export function getRecommendationLabel(type: RecommendationType): string {
  switch (type) {
    case 'ENTER_ON_UP':
      return 'ENTER ON UP';
    case 'ENTER_ON_DOWN':
      return 'ENTER ON DOWN';
    case 'NO_CLEAR_SIGNAL':
      return 'NO CLEAR SIGNAL';
    case 'INSUFFICIENT_DATA':
      return 'INSUFFICIENT DATA';
  }
}

export function buildFinalRecommendation(
  analysis: SignalAnalysis,
  cycleNumber: number,
  completedAtMs: number
): FinalRecommendation {
  return {
    type: analysis.provisionalDirection,
    label: getRecommendationLabel(analysis.provisionalDirection),
    upCount: analysis.upCount,
    downCount: analysis.downCount,
    naCount: analysis.naCount,
    validResponses: analysis.validResponses,
    upPercentage: analysis.upPercentage,
    downPercentage: analysis.downPercentage,
    completedAt: formatClockTime(completedAtMs),
    completedAtMs,
    cycleNumber,
  };
}

export function formatTimeOffset(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatClockTime(timestampMs: number): string {
  const d = new Date(timestampMs);
  return d.toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function normalizePairInput(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}
