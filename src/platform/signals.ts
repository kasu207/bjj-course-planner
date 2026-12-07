import type { TimerEvent } from "../timer/engine.ts";

// Synthesised tones instead of audio files: no assets to cache, and a square wave
// cuts through the noise of a full mat better than a soft chime.

interface Tone {
  count: number;
  freq: number;
}

const TONES: Record<TimerEvent, Tone> = {
  prep: { count: 1, freq: 523 },
  count: { count: 1, freq: 784 },
  start: { count: 1, freq: 1046 },
  switch: { count: 2, freq: 660 },
  warning: { count: 1, freq: 740 },
  roundEnd: { count: 3, freq: 880 },
  restEnd: { count: 3, freq: 880 },
  done: { count: 4, freq: 880 },
};

let ctx: AudioContext | null = null;

/** Must first run inside a click handler: browsers only unlock audio after a user gesture. */
export function unlockAudio(): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function signal(event: TimerEvent, soundOn: boolean): void {
  const tone = TONES[event];
  if (soundOn && ctx) {
    for (let i = 0; i < tone.count; i++) {
      const t = ctx.currentTime + i * 0.35;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = tone.freq;
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }
  // Vibration reaches a coach whose phone is muted or in a pocket.
  navigator.vibrate?.(tone.count > 1 ? [200, 100, 200] : 200);
}
