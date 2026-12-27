import { AppState } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type { LlamaContext } from "llama.rn";
import {
  mindFiles,
  mindReady,
  model,
  quickMind,
  sightReady,
  type Job,
  type Mind,
} from "./LocalAI";
import { cores } from "./voice";
import { forGemma } from "./dialogue";
import { turnsOf, type Turn } from "./turns";

// Google's engine, for the model that talks best. It remembers what it has
// read, and uses the graphics chip on phones where that is quicker.
const quick = requireOptionalNativeModule<{
  prepare: (
    model: string,
    turns: Turn[],
    temperature: number,
  ) => Promise<boolean>;
  think: (model: string, turns: Turn[], temperature: number) => Promise<string>;
  stop: () => Promise<void>;
  close: () => Promise<void>;
  addListener: {
    (
      name: "thought",
      act: (e: { text: string }) => void,
    ): {
      remove: () => void;
    };
    (name: "tight", act: () => void): { remove: () => void };
  };
}>("Mind");

// One open model at a time. It stays open while someone is talking, because
// opening it takes longer than answering, and closes soon after they stop.
let held: { ctx: LlamaContext; mind: Mind; eyes: boolean } | null = null;
let open = false;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let closing: Promise<unknown> = Promise.resolve();
// Reading ahead, which gives way as soon as something is really asked.
let ahead: { stop: () => void; done: Promise<unknown> } | null = null;
export function rest() {
  clearTimeout(timer);
  if (users) return closing;
  ahead?.stop();
  const old = held;
  held = null;
  const was = open;
  open = false;
  return (closing = Promise.all([
    closing,
    was && quick?.close().catch(() => {}),
    old &&
      Promise.resolve(ahead?.done)
        .then(() => old.ctx.release())
        .catch(() => {}),
  ]));
}
AppState.addEventListener("change", (s) => {
  if (s === "background") void rest();
});
// The phone is running out of memory. Opening again later is better than
// everything standing still now.
quick?.addListener("tight", () => void rest());
const later = () => {
  clearTimeout(timer);
  if (AppState.currentState === "background") void rest();
  else timer = setTimeout(() => void rest(), 120000);
};
export async function awake<T>(
  job: Job,
  eyes: boolean,
  work: (ctx: LlamaContext) => Promise<T>,
) {
  const mind = eyes ? sightReady() : mindReady();
  if (!mind) throw Error("No model");
  clearTimeout(timer);
  if (ahead) {
    ahead.stop();
    await ahead.done;
  }
  if ((held && held.mind !== mind) || open) await rest();
  await closing;
  const files = mindFiles(mind);
  users++;
  try {
    if (!held) {
      job.status("Waking Firefly…");
      const { initLlama } = require("llama.rn") as typeof import("llama.rn");
      const ctx = await initLlama({
        model: files.words,
        n_ctx: 4096,
        n_batch: 256,
        n_threads: cores(),
        n_gpu_layers: 0,
        use_mlock: false,
        ctx_shift: false,
      });
      held = { ctx, mind, eyes: false };
    }
    const now = held;
    job.check();
    if (eyes && !now.eyes) {
      job.status("Opening its eyes…");
      if (
        !(await now.ctx.initMultimodal({
          path: files.eyes!,
          use_gpu: false,
          image_max_tokens: 260,
        }))
      )
        throw Error("No sight");
      now.eyes = true;
    }
    job.check();
    job.stop = () => void now.ctx.stopCompletion().catch(() => {});
    return await work(now.ctx);
  } finally {
    job.stop = undefined;
    users--;
    later();
  }
}
export const settings = {
  n_predict: 110,
  top_k: 40,
  top_p: 0.9,
  penalty_repeat: 1.05,
  penalty_last_n: 256,
  stop: ["<|im_end|>", "<|im_start|>", "<|endoftext|>", "<turn|>", "<|turn>"],
};
const ends = [".", "!", "?", "।", "。", "？"];

// Answers a prompt. `part` hears everything so far, each time another sentence
// is finished.
export async function think(
  job: Job,
  prompt: string,
  temperature: number,
  part: (raw: string) => void,
) {
  const mind = mindReady();
  if (quick && quickMind()) {
    clearTimeout(timer);
    if (held) await rest();
    await closing;
    users++;
    job.status(open ? "Thinking…" : "Waking Firefly…");
    open = true;
    const sub = quick.addListener("thought", (e) => part(e.text));
    job.stop = () => void quick.stop().catch(() => {});
    try {
      const text = await quick.think(
        model("wide").uri,
        turnsOf(prompt),
        temperature,
      );
      job.check();
      return text;
    } finally {
      sub.remove();
      job.stop = undefined;
      users--;
      later();
    }
  }
  return awake(job, false, async (ctx) => {
    job.status("Thinking…");
    let raw = "";
    let done = 0;
    const result = await ctx.completion(
      {
        ...settings,
        // Bengali letters take more of its words than English ones.
        n_predict: mind === "wide" ? 170 : settings.n_predict,
        temperature,
        prompt: mind === "wide" ? forGemma(prompt) : prompt,
      },
      (t) => {
        raw += t.token;
        const end = Math.max(...ends.map((c) => raw.lastIndexOf(c)));
        if (end > done) part(raw.slice(0, (done = end) + 1));
      },
    );
    job.check();
    return (result.text || raw).trim();
  });
}
// Opens the model while someone is still typing or talking, and reads the
// conversation so far, so that only their next words are left to take in.
export function prepare(start: string | null, temperature = 0.4) {
  const mind = mindReady();
  if (ahead) return ahead.done;
  if (!mind || users || AppState.currentState !== "active")
    return Promise.resolve();
  if (quick && quickMind()) {
    if (held) return Promise.resolve();
    open = true;
    later();
    return closing.then(() =>
      quick
        .prepare(model("wide").uri, start ? turnsOf(start) : [], temperature)
        .catch(() => {}),
    );
  }
  let stopped = false;
  const mine = {
    stop: () => {
      stopped = true;
      void held?.ctx.stopCompletion().catch(() => {});
    },
    done: Promise.resolve() as Promise<unknown>,
  };
  const quiet: Job = { check() {}, status() {} };
  mine.done = awake(quiet, false, async (ctx) => {
    if (start && !stopped)
      await ctx.completion({
        ...settings,
        n_predict: 0,
        prompt: mind === "wide" ? forGemma(start) : start,
      });
  })
    .catch(() => {})
    .finally(() => {
      if (ahead === mine) ahead = null;
    });
  return (ahead = mine).done;
}
