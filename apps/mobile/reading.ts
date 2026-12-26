import type { Mood, Subject } from "./dialogue.ts";

export function reading(
  kind: Subject["kind"],
  mood: Mood,
  master: number,
  muted: boolean,
) {
  if (muted || !Number.isFinite(master) || master <= 0) return null;
  const base = {
    place: 0.84,
    memory: 0.91,
    board: 0.91,
    all: 0.91,
    song: 0.98,
  }[kind];
  const pace = base + { Tender: -0.04, Curious: 0, Playful: 0.06 }[mood];
  const pitch = { Tender: 0.96, Curious: 1, Playful: 1.05 }[mood];
  return { volume: Math.min(1, master / 100), pace, pitch };
}
