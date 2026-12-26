import { File } from "expo-file-system";
import { createVideoPlayer } from "expo-video";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { native, model, type Job } from "./LocalAI";
export async function transcribe(uri: string, job: Job) {
  job.status("Listening on this device…");
  const pcm = await native.speech(uri);
  job.check();
  const { initWhisper } =
    require("whisper.rn/index") as typeof import("../../node_modules/whisper.rn/lib/typescript/index");
  const whisper = await initWhisper({
    filePath: model("voice").uri,
    useGpu: false,
    useCoreMLIos: false,
  });
  try {
    job.check();
    const task = whisper.transcribeData(pcm, {
      language: "auto",
      maxThreads: 2,
    });
    job.stop = () => void task.stop().catch(() => {});
    const result = await task.promise;
    job.check();
    if (result.isAborted || !result.result.trim()) throw Error();
    return result.result.trim();
  } finally {
    job.stop = undefined;
    await whisper.release();
  }
}
export async function describeMedia(uri: string, video: boolean, job: Job) {
  job.status("Opening the image model…");
  const { initLlama } = require("llama.rn") as typeof import("llama.rn");
  const ctx = await initLlama({
    model: model("sight").uri,
    n_ctx: 2048,
    n_batch: 256,
    n_threads: 2,
    n_gpu_layers: 0,
    ctx_shift: false,
  });
  const captions: string[] = [];
  try {
    job.check();
    if (
      !(await ctx.initMultimodal({ path: model("lens").uri, use_gpu: false }))
    )
      throw Error();
    job.stop = () => void ctx.stopCompletion().catch(() => {});
    async function frame(
      source: Parameters<typeof ImageManipulator.manipulate>[0],
      time?: number,
    ) {
      job.status(
        time == null
          ? "Looking at the photo…"
          : "Looking at frame " + (captions.length + 1) + " of 3…",
      );
      const op = ImageManipulator.manipulate(source);
      const image = await op.resize({ width: 448 }).renderAsync();
      const jpg = await image.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.88,
      });
      image.release();
      op.release();
      try {
        job.check();
        const answer = await ctx.completion({
          messages: [
            {
              role: "user",
              content: [
                { type: "image_url", image_url: { url: jpg.uri } },
                {
                  type: "text",
                  text: "Describe the visible scene in one short sentence.",
                },
              ],
            },
          ],
          n_predict: 52,
          temperature: 0,
          stop: ["<end_of_utterance>", "<|im_end|>"],
        });
        job.check();
        const line = answer.text.trim();
        if (!line) throw Error();
        captions.push((time == null ? "" : time.toFixed(1) + "s · ") + line);
      } finally {
        const f = new File(jpg.uri);
        if (f.exists) f.delete();
      }
    }
    if (!video) await frame(uri);
    else {
      const player = createVideoPlayer(null);
      try {
        player.muted = true;
        await player.replaceAsync({ uri });
        for (let i = 0; i < 100 && !player.duration; i++) {
          job.check();
          if (player.status === "error") throw Error();
          await new Promise((resolve) => setTimeout(resolve, 100));
        }
        if (!Number.isFinite(player.duration) || player.duration <= 0)
          throw Error();
        for (const fraction of [0.1, 0.5, 0.9]) {
          job.check();
          const t = player.duration * fraction;
          const [thumb] = await player.generateThumbnailsAsync(t, {
            maxWidth: 640,
            maxHeight: 640,
          });
          if (!thumb) throw Error();
          try {
            await frame(thumb, t);
          } finally {
            thumb.release();
          }
        }
      } finally {
        player.release();
      }
    }
    return captions.join("\n");
  } finally {
    job.stop = undefined;
    await ctx.release();
  }
}
