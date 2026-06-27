// 8-bit style sound effects synthesized with the Web Audio API.
let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    } catch {
      return null;
    }
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

interface ToneOpts {
  freq: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  sweep?: number; // target freq for a glide
  delay?: number;
}

function tone({ freq, duration, type = "square", volume = 0.15, sweep, delay = 0 }: ToneOpts): void {
  const audio = getCtx();
  if (!audio || muted) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (sweep !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, sweep), start + duration);
  }
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration);
}

function noise(duration: number, volume = 0.12, delay = 0): void {
  const audio = getCtx();
  if (!audio || muted) return;
  const start = audio.currentTime + delay;
  const bufferSize = Math.floor(audio.sampleRate * duration);
  const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  src.buffer = buffer;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  const filter = audio.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 800;
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.destination);
  src.start(start);
  src.stop(start + duration);
}

export const Sound = {
  init(): void {
    getCtx();
  },
  mine(): void {
    tone({ freq: 180, duration: 0.06, type: "square", volume: 0.1, sweep: 120 });
  },
  break(): void {
    noise(0.12, 0.1);
    tone({ freq: 90, duration: 0.12, type: "square", volume: 0.08 });
  },
  place(): void {
    tone({ freq: 320, duration: 0.05, type: "triangle", volume: 0.1 });
  },
  jump(): void {
    tone({ freq: 300, duration: 0.14, type: "square", volume: 0.1, sweep: 600 });
  },
  pickup(): void {
    tone({ freq: 660, duration: 0.06, type: "square", volume: 0.1 });
    tone({ freq: 880, duration: 0.08, type: "square", volume: 0.1, delay: 0.06 });
  },
  hit(): void {
    tone({ freq: 200, duration: 0.1, type: "sawtooth", volume: 0.14, sweep: 80 });
    noise(0.08, 0.1);
  },
  hurt(): void {
    tone({ freq: 160, duration: 0.2, type: "square", volume: 0.16, sweep: 60 });
  },
  select(): void {
    tone({ freq: 520, duration: 0.05, type: "square", volume: 0.1 });
  },
  confirm(): void {
    tone({ freq: 523, duration: 0.07, type: "square", volume: 0.12 });
    tone({ freq: 784, duration: 0.1, type: "square", volume: 0.12, delay: 0.07 });
  },
  encounter(): void {
    tone({ freq: 110, duration: 0.18, type: "sawtooth", volume: 0.16 });
    tone({ freq: 220, duration: 0.18, type: "sawtooth", volume: 0.14, delay: 0.12 });
    tone({ freq: 440, duration: 0.24, type: "sawtooth", volume: 0.12, delay: 0.24 });
  },
  cast(): void {
    tone({ freq: 440, duration: 0.18, type: "triangle", volume: 0.14, sweep: 1200 });
  },
  warn(): void {
    tone({ freq: 880, duration: 0.08, type: "square", volume: 0.13 });
    tone({ freq: 880, duration: 0.08, type: "square", volume: 0.13, delay: 0.12 });
  },
  levelUp(): void {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, duration: 0.12, type: "square", volume: 0.13, delay: i * 0.1 }),
    );
  },
  victory(): void {
    [523, 587, 659, 784, 1047].forEach((f, i) =>
      tone({ freq: f, duration: 0.14, type: "square", volume: 0.14, delay: i * 0.12 }),
    );
  },
  defeat(): void {
    [392, 330, 262, 196].forEach((f, i) =>
      tone({ freq: f, duration: 0.22, type: "triangle", volume: 0.15, delay: i * 0.18 }),
    );
  },
  craft(): void {
    tone({ freq: 300, duration: 0.05, type: "square", volume: 0.1 });
    tone({ freq: 450, duration: 0.05, type: "square", volume: 0.1, delay: 0.05 });
    tone({ freq: 600, duration: 0.07, type: "square", volume: 0.1, delay: 0.1 });
  },
  // ---- overworld power abilities (G) ----
  quake(): void {
    noise(0.3, 0.16);
    tone({ freq: 90, duration: 0.3, type: "square", volume: 0.16, sweep: 50 });
    tone({ freq: 70, duration: 0.3, type: "sawtooth", volume: 0.12, sweep: 40, delay: 0.05 });
  },
  blaze(): void {
    noise(0.35, 0.1);
    tone({ freq: 260, duration: 0.25, type: "sawtooth", volume: 0.12, sweep: 520 });
  },
  skate(): void {
    tone({ freq: 300, duration: 0.28, type: "triangle", volume: 0.14, sweep: 900 });
    noise(0.18, 0.07, 0.04);
  },
  skyDance(): void {
    [600, 800, 1000].forEach((f, i) =>
      tone({ freq: f, duration: 0.12, type: "triangle", volume: 0.12, sweep: f * 1.5, delay: i * 0.07 }),
    );
  },
  invert(): void {
    tone({ freq: 700, duration: 0.4, type: "sine", volume: 0.15, sweep: 120 });
    tone({ freq: 350, duration: 0.4, type: "square", volume: 0.1, sweep: 90, delay: 0.05 });
  },
  slash(): void {
    noise(0.14, 0.16);
    tone({ freq: 1200, duration: 0.12, type: "sawtooth", volume: 0.12, sweep: 300 });
  },
  ward(): void {
    tone({ freq: 160, duration: 0.18, type: "square", volume: 0.16 });
    tone({ freq: 320, duration: 0.22, type: "triangle", volume: 0.12, sweep: 480, delay: 0.06 });
  },
  freeze(): void {
    [880, 1175, 1568].forEach((f, i) =>
      tone({ freq: f, duration: 0.5, type: "sine", volume: 0.1, delay: i * 0.04 }),
    );
  },
};
