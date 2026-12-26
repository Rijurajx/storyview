import { useSyncExternalStore } from "react";
import { createAudioPlayer, setAudioModeAsync } from "expo-audio";
import type { Track } from "./context";
import { photo } from "./library";
import { native } from "./LocalAI";

// One player for the whole app, so two things never sound at once. Files from
// this phone keep playing between pages and with the screen off. Online songs
// play only while their official player is on screen.
export type Remote = {
  play: () => void;
  pause: () => void;
  seek: (seconds: number) => void;
};
type State = {
  queue: Track[];
  at: number;
  playing: boolean;
  time: number;
  length: number;
  art: string | null;
  failed: boolean;
};
const empty: State = {
  queue: [],
  at: 0,
  playing: false,
  time: 0,
  length: 0,
  art: null,
  failed: false,
};
let state = empty;
let level = 0;
let remote: Remote | null = null;
let device: ReturnType<typeof createAudioPlayer> | null = null;
let turn = 0;
// Playing was asked for, even if the file is still opening.
let wanted = false;
const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export const current = () => state.queue[state.at] as Track | undefined;
export function useDeck<T>(pick: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => pick(state),
  );
}
export const trackOf = (s: State) => s.queue[s.at] as Track | undefined;

const calm = { playsInSilentMode: false, shouldPlayInBackground: false };
// Sounds made by the app follow the phone's silent switch. Music someone chose
// to play does not, like any music player.
export const restAudio = () =>
  setAudioModeAsync({ ...calm, allowsRecording: false }).catch(() => {});
const musicMode = () =>
  setAudioModeAsync({
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: "doNotMix",
    allowsRecording: false,
  }).catch(() => {});
function machine() {
  if (device) return device;
  device = createAudioPlayer(null, { updateInterval: 400 });
  device.addListener("playbackStatusUpdate", (s) => {
    const track = current();
    if (!track?.path) return;
    if (s.didJustFinish) {
      if (state.at + 1 < state.queue.length && state.queue[state.at + 1].path)
        return void start(state.at + 1);
      wanted = false;
      device!.pause();
      void device!.seekTo(0);
      return set({ playing: false, time: 0 });
    }
    set({
      playing: s.playing || (wanted && !s.isLoaded),
      time: s.currentTime || 0,
      length: s.duration || state.length,
    });
  });
  return device;
}
async function start(at: number) {
  const mine = ++turn;
  const track = state.queue[at];
  if (!track) return;
  remote?.pause();
  wanted = true;
  set({
    at,
    time: 0,
    length: 0,
    art: null,
    failed: false,
    playing: !!track.path,
  });
  if (!track.path) {
    // The page showing the official player takes it from here.
    device?.pause();
    device?.clearLockScreenControls();
    return;
  }
  const file = photo(track.path);
  if (!file.exists) return set({ failed: true, playing: false });
  await musicMode();
  if (mine !== turn) return;
  const m = machine();
  m.replace({ uri: file.uri });
  m.volume = level;
  m.play();
  m.setActiveForLockScreen(
    true,
    { title: track.title, artist: track.artist || "Storyview" },
    { showSeekForward: true, showSeekBackward: true },
  );
  const tags = await native.tags(file.uri).catch(() => null);
  if (mine === turn && tags?.art) set({ art: tags.art });
}
export const deck = {
  // Opens a list at one song. Choosing the song already on keeps its place.
  play(queue: Track[], key = queue[0]?.key) {
    const at = Math.max(
      0,
      queue.findIndex((t) => t.key === key),
    );
    if (!queue[at]) return;
    const same = current()?.key === queue[at].key;
    set({ queue, at });
    if (same && !state.failed) {
      if (!state.playing) deck.toggle();
    } else void start(at);
  },
  toggle() {
    const track = current();
    if (!track) return;
    if (state.failed) return void start(state.at);
    if (track.path) {
      wanted = !state.playing;
      if (state.playing) machine().pause();
      else void musicMode().then(() => wanted && machine().play());
    } else if (state.playing) remote?.pause();
    else remote?.play();
  },
  pause() {
    wanted = false;
    if (current()?.path) device?.pause();
    else remote?.pause();
  },
  seek(seconds: number) {
    set({ time: seconds });
    if (current()?.path) void machine().seekTo(seconds);
    else remote?.seek(seconds);
  },
  step(by: 1 | -1) {
    // Back first returns to the beginning, as people expect.
    if (by < 0 && (state.time > 4 || state.at === 0)) return deck.seek(0);
    if (state.at + by < state.queue.length) void start(state.at + by);
  },
  jump: (at: number) => void start(at),
  volume(v: number) {
    level = v;
    if (device) device.volume = v;
    if (!v) deck.pause();
  },
  close() {
    turn++;
    wanted = false;
    remote?.pause();
    if (device) {
      device.pause();
      device.clearLockScreenControls();
    }
    set(empty);
    void restAudio();
  },
  // Files can be deleted while they are in the list.
  keep(has: (path: string) => boolean) {
    const track = current();
    if (!track) return;
    if (track.path && !has(track.path)) return deck.close();
    const queue = state.queue.filter((t) => !t.path || has(t.path));
    if (queue.length !== state.queue.length)
      set({ queue, at: queue.findIndex((t) => t.key === track.key) });
  },
  attach(next: Remote | null) {
    remote = next;
    if (!next && !current()?.path) set({ playing: false });
  },
  heard(from: string, patch: Pick<State, "playing" | "time" | "length">) {
    if (current()?.key === from) set(patch);
  },
  finished(from: string) {
    if (current()?.key !== from) return;
    if (state.at + 1 < state.queue.length) void start(state.at + 1);
    else set({ playing: false, time: 0 });
  },
};
