// How a piece of music sounds, measured rather than guessed: loudness, pace
// and brightness from 16 kHz mono samples. No claim about genre or meaning.
export function samples(base64: string) {
  const raw = atob(base64);
  const out = new Int16Array(raw.length >> 1);
  for (let i = 0; i < out.length; i++)
    out[i] = raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8);
  return out;
}
export type Sound = {
  loud: number;
  swing: number;
  bright: number;
  beat: number | null;
};
const rate = 16000;
export function measure(pcm: Int16Array): Sound {
  const hop = 320; // 20 ms
  const frames = Math.floor(pcm.length / hop);
  const power = new Float64Array(frames);
  let crossings = 0,
    counted = 0,
    total = 0;
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let i = f * hop; i < (f + 1) * hop; i++) {
      const v = pcm[i] / 32768;
      sum += v * v;
      if (i && Math.abs(pcm[i]) > 150) {
        counted++;
        if (pcm[i] >= 0 !== pcm[i - 1] >= 0) crossings++;
      }
    }
    power[f] = Math.sqrt(sum / hop);
    total += sum;
  }
  const sorted = [...power].sort((a, b) => a - b);
  const at = (q: number) => sorted[Math.floor((sorted.length - 1) * q)] || 0;
  // A steady pulse shows as a repeating pattern of sudden rises.
  const rises = new Float64Array(frames);
  let mean = 0;
  for (let f = 1; f < frames; f++) {
    rises[f] = Math.max(
      0,
      Math.log(power[f] + 1e-4) - Math.log(power[f - 1] + 1e-4),
    );
    mean += rises[f] / frames;
  }
  for (let f = 0; f < frames; f++) rises[f] -= mean;
  let zero = 0;
  for (const r of rises) zero += r * r;
  const match = (lag: number) => {
    let sum = 0;
    for (let f = lag; f < frames; f++) sum += rises[f] * rises[f - lag];
    return sum / (zero || 1);
  };
  let best = 0,
    beat: number | null = null;
  for (let lag = 17; lag <= 60; lag++) {
    // Prefer an ordinary walking pace over its double or half.
    const bpm = 3000 / lag;
    const score =
      match(lag) * Math.exp(-0.5 * (Math.log2(bpm / 100) / 0.9) ** 2);
    if (score > best) {
      best = score;
      beat = bpm;
    }
  }
  return {
    loud: Math.sqrt(total / Math.max(1, frames * hop)),
    swing: at(0.9) / Math.max(1e-4, at(0.3)),
    bright: ((crossings / Math.max(1, counted)) * rate) / 2,
    // Tiny ripples in an even sound are not a pulse.
    beat:
      best > 0.12 && Math.sqrt(zero / Math.max(1, frames)) > 0.03 ? beat : null,
  };
}
export function describeSound({ loud, swing, bright, beat }: Sound) {
  const pace =
    beat === null
      ? "with no steady beat"
      : beat < 78
        ? "slow"
        : beat < 112
          ? "unhurried"
          : "quick";
  const level = loud < 0.05 ? "quiet" : loud < 0.14 ? "soft" : "full and loud";
  const tone =
    bright < 900 ? "low and warm" : bright < 2200 ? "warm" : "bright";
  return `It sounds ${level}, ${pace} and ${tone}${swing > 5 ? ", rising and falling a lot" : ""}.`;
}
// Speech models fill silence with stock phrases. Keep only real words.
export function heardWords(raw: string) {
  const text = raw
    .replace(/[[(（【*♪][^\])）】*♪]*[\])）】*♪]/g, " ")
    .replace(/[♪♫*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const all = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  if (!all.length) return null;
  if (
    /^(thanks? (you )?(so much )?for (watching|listening).*|thank you\.?|you\.?|bye\.?|please subscribe.*|subtitles by.*|.*amara\.org.*|ご視聴ありがとうございました.*|字幕.*)$/i.test(
      text,
    )
  )
    return null;
  // A loop is the model stuck, not someone speaking.
  if (all.length > 12 && new Set(all).size / all.length < 0.2) return null;
  return text;
}
// Over music alone, speech models make words up, and different ones each time.
// Words that are really there are heard again when the start is moved.
export function agreed(first: string | null, second: string | null) {
  if (!first || !second || /[+=<>{}|]/.test(first)) return null;
  const list = (t: string) =>
    (t.toLowerCase().match(/[\p{L}\p{M}]+/gu) || []).filter(
      (w) => w.length > 2 || /[^\x00-\x7f]/.test(w),
    );
  const a = new Set(list(first)),
    b = new Set(list(second));
  const both = [...b].filter((w) => a.has(w)).length;
  // Scripts without spaces arrive as a few long runs, so fewer can be enough.
  const least = /[\u3040-\u30ff\u4e00-\u9fff]/.test(first) ? 1 : 4;
  return both >= least && both / b.size >= 0.6 ? first : null;
}
// The start of the same sound, moved by a second and a half. The cut falls on
// whole samples and whole base64 groups.
export const later = (base64: string) => base64.slice(64000);
// One lone letter is a noise, not a word. “না” is a letter and a vowel sign.
export const isWord = (text: string) =>
  (text.normalize("NFC").match(/[\p{L}\p{M}]/gu)?.length ?? 0) > 1;
