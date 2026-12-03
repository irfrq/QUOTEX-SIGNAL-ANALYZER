import type {RecommendationType} from '../types/quotex';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {
      // Autoplay blocked until user gesture
    });
  }
  return sharedAudioCtx;
}

export function playSignalChime(type: RecommendationType): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const playTone = (freq: number, startOffset: number, duration: number, gainPeak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (type === 'ENTER_ON_UP') {
      playTone(523.25, 0, 0.14, 0.08); // C5
      playTone(659.25, 0.11, 0.2, 0.09); // E5
    } else if (type === 'ENTER_ON_DOWN') {
      playTone(493.88, 0, 0.14, 0.08); // B4
      playTone(349.23, 0.11, 0.2, 0.09); // F4
    } else {
      playTone(440, 0, 0.16, 0.05); // A4 neutral
    }
  } catch {
    // Ignore audio context errors
  }
}
