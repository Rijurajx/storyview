import { AppState } from "react-native";
import { requireOptionalNativeModule } from "expo";
import { model, native, ready } from "./LocalAI";
import { feeling, pieces } from "./saying";
import type { Mood } from "./dialogue";

type Events = {
  // How loud the voice is right now, 0 to 1. `mine` is Firefly's own.
  level: (e: { level: number; mine: boolean }) => void;
  interrupted: () => void;
  // Sound has begun, this many seconds after it was asked for.
  speaking: (e: { after: number }) => void;
};
type Voice = {
  open: (words: string, sound: string, steer: string) => Promise<boolean>;
  close: () => Promise<void>;
  say: (
    pieces: string[],
    feeling: Record<string, number>,
    volume: number,
  ) => Promise<"done" | "stopped" | "silent" | "failed">;
  hush: () => Promise<void>;
  earphones: () => boolean;
  openEars: (model: string) => Promise<boolean>;
  closeEars: () => Promise<void>;
  understand: (language: string) => Promise<string>;
  stopUnderstanding: () => Promise<void>;
  writeBangla: (model: string, pcm: string) => Promise<string>;
  cores: () => number;
  listen: (over: boolean) => Promise<number>;
  stopListening: () => Promise<void>;
  finish: () => Promise<void>;
  addListener: <K extends keyof Events>(
    name: K,
    act: Events[K],
  ) => { remove: () => void };
};
// Firefly's own voice. Android only: there is no module for it on an iPhone yet.
export const voice = requireOptionalNativeModule<Voice>("Voice");
// The Bengali ears run in the same place as the voice.
export const hearsBangla = () => !!voice && ready("bangla");
// Work is shared between the quick cores only. Many phones have just two, and a
// slow one holds up all the others.
export const cores = () => voice?.cores() ?? 4;
export const canSay = () => !!voice && ready("voice");

// Like the model that thinks, it stays open while it is used and closes after.
let timer: ReturnType<typeof setTimeout> | undefined;
let users = 0;
const rest = () => {
  clearTimeout(timer);
  if (!users) void voice?.close().catch(() => {});
};
AppState.addEventListener("change", (s) => {
  if (s === "background") rest();
});
const open = () =>
  voice!.open(
    model("voiceWords").uri,
    model("voiceSound").uri,
    model("voiceSteer").uri,
  );
// Keeps the voice ready for a whole conversation. Call the result to let it go.
export function holdVoice() {
  clearTimeout(timer);
  users++;
  const opened = open().catch(() => false);
  let done = false;
  return {
    opened,
    release() {
      if (done) return;
      done = true;
      users--;
      timer = setTimeout(rest, 30000);
    },
  };
}
export async function say(text: string, mood: Mood, volume: number) {
  const hold = holdVoice();
  try {
    if (!(await hold.opened)) return "failed" as const;
    return await voice!.say(pieces(text), feeling(text, mood), volume);
  } catch {
    return "failed" as const;
  } finally {
    hold.release();
  }
}
// Phones with less memory put the ears away between turns.
export const roomy = () => {
  try {
    return native.memory() > 7e9;
  } catch {
    return false;
  }
};
