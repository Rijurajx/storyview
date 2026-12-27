import { AppState } from "react-native";
import type { LlamaContext } from "llama.rn";
import {
  mindFiles,
  mindReady,
  sightReady,
  type Job,
  type Mind,
} from "./LocalAI";

// One open model at a time. It stays open while someone is talking, because
// opening it takes longer than answering, and closes soon after they stop.
let held: { ctx: LlamaContext; mind: Mind; eyes: boolean } | null = null;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let closing: Promise<unknown> = Promise.resolve();
export function rest() {
  clearTimeout(timer);
  if (users || !held) return closing;
  const old = held;
  held = null;
  return (closing = old.ctx.release().catch(() => {}));
}
AppState.addEventListener("change", (s) => {
  if (s === "background") void rest();
});
export async function awake<T>(
  job: Job,
  eyes: boolean,
  work: (ctx: LlamaContext) => Promise<T>,
) {
  const mind = eyes ? sightReady() : mindReady();
  if (!mind) throw Error("No model");
  clearTimeout(timer);
  if (held && held.mind !== mind) await rest();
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
        n_threads: 4,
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
    if (AppState.currentState === "background") void rest();
    else timer = setTimeout(() => void rest(), 120000);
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
