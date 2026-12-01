// Signal tones (Web Audio, generated – no audio files) and vibration.
// iPhone Safari has no vibration; tones need one user tap to unlock audio.

let ctx: AudioContext | null = null;

/** Call from a user gesture (e.g. the Start button) so tones can play later. */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    // A silent blip fully unlocks iOS.
    tone(0, 0.01, 0);
  } catch {
    /* audio not available */
  }
}

function tone(freq: number, seconds: number, volume = 0.25, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq || 440;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(Math.max(volume, 0.0001), t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export interface FeedbackPrefs {
  sound: boolean;
  vibration: boolean;
}

function vibrate(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not supported */
  }
}

/** Short beep for 3-2-1. */
export function signalTick(p: FeedbackPrefs) {
  if (p.sound) tone(880, 0.14, 0.45);
  if (p.vibration) vibrate(80);
}

/** Step finished (rest over, next exercise, segment change): loud and long. */
export function signalEnd(p: FeedbackPrefs) {
  if (p.sound) {
    tone(1046, 0.22, 0.8);
    tone(1318, 0.22, 0.8, 0.25);
    tone(1568, 0.5, 0.8, 0.5);
  }
  if (p.vibration) vibrate([400, 120, 400, 120, 700]);
}

/** Gentle reminder (e.g. "Set done" not tapped for a while). */
export function signalReminder(p: FeedbackPrefs) {
  if (p.sound) {
    tone(660, 0.18, 0.5);
    tone(660, 0.18, 0.5, 0.3);
  }
  if (p.vibration) vibrate([200, 150, 200]);
}

/** Soft click for important buttons. */
export function signalClick(p: FeedbackPrefs) {
  if (p.sound) tone(1800, 0.03, 0.12);
  if (p.vibration) vibrate(10);
}

/** Whole workout finished. */
export function signalDone(p: FeedbackPrefs) {
  if (p.sound) {
    tone(784, 0.15, 0.7);
    tone(988, 0.15, 0.7, 0.17);
    tone(1175, 0.45, 0.7, 0.34);
  }
  if (p.vibration) vibrate([120, 60, 120, 60, 300]);
}

/** Celebration fanfare (own Web Audio tones, never during a workout). */
export function signalFanfare(p: FeedbackPrefs) {
  if (p.sound) {
    unlockAudio();
    const notes: [number, number, number][] = [
      [523, 0.12, 0],
      [659, 0.12, 0.13],
      [784, 0.12, 0.26],
      [1046, 0.3, 0.39],
      [784, 0.12, 0.72],
      [1046, 0.6, 0.86],
    ];
    for (const [f, d, at] of notes) tone(f, d, 0.55, at);
  }
  if (p.vibration) vibrate([80, 60, 80, 60, 80, 60, 300]);
}

/** Plays the user's own sound (stored on the device); falls back to the fanfare. */
export async function playCelebration(p: FeedbackPrefs, own?: Blob) {
  if (own && p.sound) {
    const url = URL.createObjectURL(own);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    try {
      await audio.play();
      if (p.vibration) vibrate([80, 60, 300]);
      return;
    } catch {
      URL.revokeObjectURL(url);
    }
  }
  signalFanfare(p);
}
