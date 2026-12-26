import { volume, type Settings } from "../../../packages/tokens";

// Everything heard on the site is made here, as it plays. No recordings, no
// samples, nothing to download. The tune was written for Storyview.
type Out = { ctx: BaseAudioContext; dry: AudioNode; wet: AudioNode };
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// One tune, told twice. By day it is played on felt piano. At night the same
// melody returns slower, on a flute, over darker chords.
type Bar = { bass: number; chord: number[]; tune: [number, number, number][] };
const day: Bar[] = [
  // [beat, midi note, length in beats]
  {
    bass: 38,
    chord: [57, 62, 64, 66],
    tune: [
      [0, 78, 1.5],
      [1.5, 76, 0.5],
      [2, 74, 2],
    ],
  },
  {
    bass: 47,
    chord: [57, 62, 66, 69],
    tune: [
      [1, 69, 1],
      [2, 71, 1],
      [3, 74, 1],
    ],
  },
  {
    bass: 43,
    chord: [59, 62, 66, 69],
    tune: [
      [0, 76, 3],
      [3, 74, 1],
    ],
  },
  {
    bass: 45,
    chord: [57, 62, 64, 69],
    tune: [
      [0.5, 71, 1.5],
      [2, 69, 2],
    ],
  },
  {
    bass: 38,
    chord: [57, 62, 64, 66],
    tune: [
      [0, 78, 1.5],
      [1.5, 81, 0.5],
      [2, 78, 2],
    ],
  },
  {
    bass: 42,
    chord: [57, 61, 64, 69],
    tune: [
      [1, 76, 1],
      [2, 74, 1],
      [3, 73, 1],
    ],
  },
  {
    bass: 43,
    chord: [59, 62, 66, 71],
    tune: [
      [0, 74, 2],
      [2, 71, 1],
      [3, 69, 1],
    ],
  },
  {
    bass: 45,
    chord: [57, 61, 64, 67],
    tune: [
      [0, 71, 1],
      [1, 69, 3],
    ],
  },
];
const night: Bar[] = [
  {
    bass: 35,
    chord: [54, 59, 61, 62],
    tune: [
      [0, 78, 1.5],
      [1.5, 76, 0.5],
      [2, 74, 2],
    ],
  },
  {
    bass: 43,
    chord: [54, 59, 62, 66],
    tune: [
      [1, 69, 1],
      [2, 71, 1],
      [3, 74, 1],
    ],
  },
  {
    bass: 40,
    chord: [54, 55, 59, 62],
    tune: [
      [0, 76, 3],
      [3, 74, 1],
    ],
  },
  {
    bass: 42,
    chord: [52, 57, 61, 64],
    tune: [
      [0.5, 71, 1.5],
      [2, 69, 2],
    ],
  },
  { bass: 35, chord: [54, 59, 61, 62], tune: [] },
  {
    bass: 43,
    chord: [54, 57, 59, 62],
    tune: [
      [1, 74, 1],
      [2, 73, 1],
      [3, 71, 1],
    ],
  },
  { bass: 38, chord: [54, 57, 62, 64], tune: [[0, 69, 4]] },
  { bass: 45, chord: [52, 57, 59, 64], tune: [] },
];
export const tempo = { day: 60, night: 48 };

function tone(
  { ctx, dry, wet }: Out,
  at: number,
  freq: number,
  peak: number,
  attack: number,
  fall: number,
  { type = "sine", echo = 0.4 }: { type?: OscillatorType; echo?: number } = {},
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(peak, at + attack);
  gain.gain.setTargetAtTime(0, at + attack, fall / 4);
  osc.connect(gain);
  gain.connect(dry);
  const send = ctx.createGain();
  send.gain.value = echo;
  gain.connect(send).connect(wet);
  osc.start(at);
  osc.stop(at + attack + fall * 1.6);
  osc.onended = () => {
    gain.disconnect();
    send.disconnect();
  };
  return osc;
}
function piano(
  out: Out,
  at: number,
  midi: number,
  level: number,
  hold: number,
) {
  const f = hz(midi);
  // Higher strings ring for less time. Slight detuning keeps it human.
  const ring = (hold + 1.6) * Math.min(1.4, 420 / f + 0.55);
  [1, 0.32, 0.12, 0.05].forEach((part, i) =>
    tone(
      out,
      at,
      f * (i + 1) * (1 + i * 0.0006),
      level * part,
      0.008 + i * 0.002,
      ring / (1 + i * 0.7),
      { echo: 0.5 },
    ),
  );
  tone(out, at, f * 1.0018, level * 0.35, 0.02, ring, { echo: 0.6 });
}
function flute(
  out: Out,
  at: number,
  midi: number,
  level: number,
  hold: number,
) {
  const { ctx, dry, wet } = out;
  const f = hz(midi - 12);
  const gain = ctx.createGain();
  const end = at + hold;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.22);
  gain.gain.setValueAtTime(level, Math.max(at + 0.22, end - 0.15));
  gain.gain.linearRampToValueAtTime(0, end + 0.45);
  const sway = ctx.createOscillator();
  const depth = ctx.createGain();
  sway.frequency.value = 4.6;
  depth.gain.setValueAtTime(0, at);
  depth.gain.linearRampToValueAtTime(f * 0.006, at + Math.min(1.2, hold));
  sway.connect(depth);
  const parts = [1, 0.28, 0.09].map((part, i) => {
    const osc = ctx.createOscillator();
    const own = ctx.createGain();
    own.gain.value = part;
    // A small scoop into each note, the way a bamboo flute finds it.
    osc.frequency.setValueAtTime(f * (i + 1) * 0.985, at);
    osc.frequency.linearRampToValueAtTime(f * (i + 1), at + 0.14);
    depth.connect(osc.frequency);
    osc.connect(own).connect(gain);
    return osc;
  });
  const send = ctx.createGain();
  send.gain.value = 0.9;
  gain.connect(dry);
  gain.connect(send).connect(wet);
  for (const o of [...parts, sway]) {
    o.start(at);
    o.stop(end + 0.5);
  }
  sway.onended = () => {
    gain.disconnect();
    send.disconnect();
  };
}
function pad(
  out: Out,
  at: number,
  notes: number[],
  level: number,
  hold: number,
) {
  const { ctx, dry, wet } = out;
  const soft = ctx.createBiquadFilter();
  soft.type = "lowpass";
  soft.frequency.value = 620;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + hold * 0.45);
  gain.gain.linearRampToValueAtTime(level * 0.7, at + hold);
  gain.gain.linearRampToValueAtTime(0, at + hold * 1.6);
  soft.connect(gain);
  gain.connect(dry);
  gain.connect(wet);
  const all = notes.flatMap((n) =>
    [-3, 3].map((cents) => {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = hz(n);
      osc.detune.value = cents;
      osc.connect(soft);
      osc.start(at);
      osc.stop(at + hold * 1.65);
      return osc;
    }),
  );
  all[0].onended = () => gain.disconnect();
}
// Writes one bar. The accompaniment is rolled gently, never quite the same.
export function bar(out: Out, at: number, index: number, dark: boolean) {
  const beat = 60 / (dark ? tempo.night : tempo.day);
  const { bass, chord, tune } = (dark ? night : day)[index % 8];
  const pass = Math.floor(index / 8) % 3;
  pad(out, at, chord, dark ? 0.03 : 0.022, beat * 4);
  piano(out, at, bass, dark ? 0.12 : 0.13, beat * 4);
  const order = dark ? [0, 2, 1] : [0, 1, 2, 3, 2];
  order.forEach((n, i) => {
    const swing = Math.random() * 0.03;
    const time = at + beat * (dark ? 0.5 + i * 1.25 : 0.5 + i * 0.75) + swing;
    piano(out, time, chord[n], 0.034 + Math.random() * 0.012, beat);
  });
  // Every third time round the melody rests, and the river is heard.
  if (pass === 2) return beat * 4;
  for (const [b, note, length] of tune)
    dark
      ? flute(out, at + b * beat, note, 0.085, length * beat)
      : piano(out, at + b * beat, note, 0.12, length * beat);
  return beat * 4;
}

function noise(
  ctx: BaseAudioContext,
  seconds: number,
  brown: boolean,
  seam = 0,
) {
  const size = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, size, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let last = 0;
    for (let i = 0; i < size; i++) {
      const white = Math.random() * 2 - 1;
      last = brown ? (last + 0.02 * white) / 1.02 : white;
      data[i] = brown ? last * 3.4 : white;
    }
    // Fold the end into the beginning so the loop has no seam.
    const fold = Math.floor(ctx.sampleRate * seam);
    for (let i = 0; i < fold; i++) {
      const t = i / fold;
      data[i] =
        data[i] * Math.sqrt(t) + data[size - fold + i] * Math.sqrt(1 - t);
    }
  }
  return buffer;
}
export function room(ctx: BaseAudioContext, destination: AudioNode) {
  const seconds = 3.2;
  const size = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, size, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    let soft = 0;
    for (let i = 0; i < size; i++) {
      soft += (Math.random() * 2 - 1 - soft) * 0.35;
      data[i] = soft * (1 - i / size) ** 3.2;
    }
  }
  const echo = ctx.createConvolver();
  echo.buffer = buffer;
  const level = ctx.createGain();
  level.gain.value = 0.5;
  echo.connect(level).connect(destination);
  return echo;
}
// A slow river: a low body, a bright surface, and two swells out of step.
export function water(ctx: BaseAudioContext, destination: AudioNode) {
  const layer = (
    brown: boolean,
    type: BiquadFilterType,
    freq: number,
    level: number,
    rate: number,
  ) => {
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx, brown ? 9 : 7, brown, 0.4);
    source.loop = true;
    source.loopEnd = source.buffer.duration - 0.4;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = level;
    const swell = ctx.createOscillator();
    const depth = ctx.createGain();
    swell.frequency.value = rate;
    depth.gain.value = level * 0.45;
    swell.connect(depth).connect(gain.gain);
    source.connect(filter).connect(gain).connect(destination);
    source.start();
    swell.start();
  };
  layer(true, "lowpass", 520, 0.2, 0.11);
  layer(false, "bandpass", 1500, 0.011, 0.17);
}
export function bird(out: Out, at: number) {
  const base = 2300 + Math.random() * 900;
  const count = 2 + Math.floor(Math.random() * 3);
  for (let i = 0; i < count; i++) {
    const t = at + i * 0.17;
    const osc = tone(out, t, base, 0.014, 0.02, 0.14, { echo: 1 });
    osc.frequency.setValueAtTime(base, t);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, t + 0.05);
    osc.frequency.exponentialRampToValueAtTime(base * 0.94, t + 0.13);
  }
}
export function cricket(out: Out, at: number) {
  for (let i = 0; i < 9; i++)
    tone(out, at + i * 0.058, 4150, 0.0045, 0.01, 0.05, { echo: 0.3 });
}

export type Touch =
  "drop" | "note" | "lift" | "paper" | "fold" | "day" | "night" | "away";
// Touches borrow their notes from the chord that is sounding, so every tap
// belongs to the music.
export function touch(
  out: Out,
  kind: Touch,
  at: number,
  chord: number[],
  step = 0,
) {
  const { ctx, dry, wet } = out;
  const pick = (n: number) =>
    chord[((n % chord.length) + chord.length) % chord.length] + 12;
  const rustle = (when: number, length: number, from: number, to: number) => {
    const source = ctx.createBufferSource();
    source.buffer = noise(ctx, length + 0.05, false);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(from, when);
    filter.frequency.exponentialRampToValueAtTime(to, when + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(0.09, when + length * 0.3);
    gain.gain.linearRampToValueAtTime(0, when + length);
    source.connect(filter).connect(gain).connect(dry);
    source.start(when);
    source.onended = () => gain.disconnect();
  };
  const glass = (when: number, midi: number, level = 0.13) => {
    tone(out, when, hz(midi), level, 0.005, 1.3, { echo: 0.8 });
    tone(out, when, hz(midi) * 2.76, level * 0.16, 0.003, 0.35, { echo: 0.6 });
  };
  switch (kind) {
    case "drop": {
      const f = hz(pick(step));
      const osc = tone(out, at, f, 0.26, 0.006, 0.32, { echo: 0.7 });
      osc.frequency.setValueAtTime(f * 0.72, at);
      osc.frequency.exponentialRampToValueAtTime(f * 1.1, at + 0.07);
      return;
    }
    case "note":
      return glass(at, pick(step) + 12);
    case "lift":
      rustle(at, 0.16, 900, 2600);
      return;
    case "paper":
      rustle(at, 0.28, 2400, 900);
      return glass(at + 0.05, pick(step), 0.08);
    case "fold":
      rustle(at, 0.22, 1200, 3000);
      rustle(at + 0.3, 0.2, 2800, 1100);
      return glass(at + 0.52, pick(2) + 12);
    case "day":
      return [62, 66, 69, 74, 78].forEach((n, i) =>
        glass(at + i * 0.1, n + 12, 0.09),
      );
    case "night":
      return [78, 74, 71, 66, 59].forEach((n, i) =>
        glass(at + i * 0.15, n, 0.1),
      );
    case "away":
      rustle(at, 0.9, 700, 3400);
      [69, 74, 78, 81].forEach((n, i) => glass(at + 0.2 + i * 0.14, n, 0.08));
  }
}

export class Sound {
  ctx: AudioContext;
  private music: GainNode;
  private river: GainNode;
  private hands: GainNode;
  private room: AudioNode;
  private timer: ReturnType<typeof setInterval> | undefined;
  private next = 0;
  private index = 0;
  private call = 0;
  private last = 0;
  private chord = day[0].chord;
  dark = false;
  playing = false;
  constructor() {
    const ctx = (this.ctx = new AudioContext());
    // Rounds off peaks so many touches together stay gentle.
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -16;
    glue.ratio.value = 5;
    glue.connect(ctx.destination);
    const channel = () => {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(glue);
      return gain;
    };
    this.music = channel();
    this.river = channel();
    this.hands = channel();
    this.room = room(ctx, this.music);
    water(ctx, this.river);
    this.handRoom = room(ctx, this.hands);
  }
  private handRoom: AudioNode;
  private fade(node: GainNode, value: number, over: number) {
    const { gain } = node;
    const now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(value, now, over / 3);
  }
  // Settings reach every channel at once. Muting takes a tenth of a second.
  set(prefs: Settings) {
    const quick = prefs.muted ? 0.1 : 1.4;
    const ambience = this.playing ? volume(prefs, "ambience") : 0;
    this.fade(this.music, ambience * 2.6, quick);
    this.fade(this.river, ambience * 1.5, quick);
    this.fade(this.hands, volume(prefs, "effects") * 1.6, 0.1);
  }
  async play(prefs: Settings) {
    await this.ctx.resume();
    if (!this.playing) {
      this.playing = true;
      this.index = 0;
      this.next = this.ctx.currentTime + 0.5;
      this.call = this.next + 5;
      this.timer = setInterval(() => this.plan(), 250);
      this.plan();
    }
    this.set(prefs);
  }
  private plan() {
    const out = { ctx: this.ctx, dry: this.music, wet: this.room };
    const now = this.ctx.currentTime;
    // After a pause, begin again from here instead of catching up.
    if (this.next < now) this.next = now + 0.1;
    while (this.next < now + 1) {
      this.chord = (this.dark ? night : day)[this.index % 8].chord;
      this.next += bar(out, this.next, this.index++, this.dark);
    }
    if (now > this.call) {
      const near = { ctx: this.ctx, dry: this.river, wet: this.room };
      (this.dark ? cricket : bird)(near, now + 0.05);
      this.call = now + (this.dark ? 1.6 : 5) + Math.random() * 5;
    }
  }
  pause(prefs: Settings) {
    clearInterval(this.timer);
    this.playing = false;
    this.set(prefs);
  }
  touch(kind: Touch, step = 0) {
    const now = this.ctx.currentTime;
    // Quick taps overlap a little, never into a clatter.
    if (kind === "drop" && now - this.last < 0.07) return;
    this.last = now;
    touch(
      { ctx: this.ctx, dry: this.hands, wet: this.handRoom },
      kind,
      now + 0.005,
      this.chord,
      step,
    );
  }
}
