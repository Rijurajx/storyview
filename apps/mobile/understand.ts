import { File } from "expo-file-system";
import { createVideoPlayer } from "expo-video";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { native, model, ready, sightReady, type Job } from "./LocalAI";
import {
  agreed,
  describeSound,
  heardWords,
  later,
  measure,
  samples,
} from "./hearing";
import { keepReading, unread, type Unread } from "./knowledge";
import { photo } from "./library";
import { awake, settings } from "./mind";
import { cores, hearsBangla, voice } from "./voice";
import type { DB } from "./store";
import type { WhisperContext } from "../../node_modules/whisper.rn/lib/typescript/index";

// Speech to text, two minutes at a time, up to twenty minutes.
// What the general model takes Bengali for. It cannot write it down, so the
// Bengali ears listen again.
const nearBangla = /^(bn|as|ne|pa|or|sa|mr|gu)$/;
async function hear(chunks: AsyncIterable<string>, job: Job, bangla = false) {
  let inBangla = hearsBangla() && (bangla || !ready("ears"));
  let whisper: WhisperContext | null = null;
  const said: string[] = [];
  const write = async (pcm: string) => {
    job.stop = () => void voice!.stopUnderstanding().catch(() => {});
    const text = await voice!.writeBangla(model("bangla").uri, pcm);
    job.stop = undefined;
    job.check();
    return text;
  };
  const listen = async (pcm: string) => {
    const { initWhisper } =
      require("whisper.rn/index") as typeof import("../../node_modules/whisper.rn/lib/typescript/index");
    const open = (whisper ??= await initWhisper({
      filePath: model("ears").uri,
      useGpu: false,
      useCoreMLIos: false,
    }));
    const task = open.transcribeData(pcm, {
      language: "auto",
      maxThreads: cores(),
    });
    job.stop = () => void task.stop().catch(() => {});
    const result = await task.promise;
    job.stop = undefined;
    job.check();
    if (result.isAborted) throw Error("Stopped");
    if (!nearBangla.test(result.language) || !hearsBangla())
      return result.result;
    inBangla = true;
    whisper = null;
    await open.release();
    return write(pcm);
  };
  try {
    for await (const pcm of chunks) {
      job.check();
      const words = heardWords(await (inBangla ? write(pcm) : listen(pcm)));
      if (words) said.push(words);
    }
    return said.join(" ");
  } finally {
    job.stop = undefined;
    await (whisper as WhisperContext | null)?.release();
  }
}
async function* pieces(uri: string, most: number) {
  for (let from = 0; from < most; from += 120) {
    const pcm = await native.speech(uri, from);
    if (pcm) yield pcm;
    // Base64 of two full minutes. Anything shorter was the end.
    if (pcm.length < 5000000) return;
  }
}
export async function transcribe(uri: string, job: Job, bangla = false) {
  job.status("Listening on this phone…");
  const words = await hear(pieces(uri, 1200), job, bangla);
  if (!words) throw Error("No words");
  return words;
}
// What can honestly be known about a song: its measured sound, and any words
// that came through clearly.
async function song(uri: string, job: Job, thorough: boolean) {
  job.status("Listening to the song…");
  const pcm = await native.speech(uri, 0);
  if (!pcm) return "";
  const lines = [describeSound(measure(samples(pcm)))];
  if (thorough && ready("ears")) {
    const once = (sound: string) =>
      hear(
        (async function* () {
          yield sound;
        })(),
        job,
      );
    const first = await once(pcm);
    const words = first && agreed(first, await once(later(pcm)));
    if (words)
      lines.push(`Some words heard in it, roughly: “${words.slice(0, 160)}”`);
  }
  return lines.join(" ");
}
async function small(
  source: Parameters<typeof ImageManipulator.manipulate>[0],
  width: number,
) {
  const op = ImageManipulator.manipulate(source);
  const image = await op.resize({ width }).renderAsync();
  try {
    return (await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.88 }))
      .uri;
  } finally {
    image.release();
    op.release();
  }
}
async function frames(uri: string, job: Job) {
  const player = createVideoPlayer(null);
  const shots: string[] = [];
  try {
    player.muted = true;
    await player.replaceAsync({ uri });
    for (let i = 0; i < 100 && !player.duration; i++) {
      job.check();
      if (player.status === "error") throw Error("Video");
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!Number.isFinite(player.duration) || player.duration <= 0)
      throw Error("Video");
    for (const part of [0.08, 0.36, 0.64, 0.92]) {
      job.check();
      const [thumb] = await player.generateThumbnailsAsync(
        player.duration * part,
        { maxWidth: 640, maxHeight: 640 },
      );
      if (!thumb) continue;
      try {
        shots.push(await small(thumb, 384));
      } finally {
        thumb.release();
      }
    }
    if (!shots.length) throw Error("Video");
    return shots;
  } finally {
    player.release();
  }
}
export const lookAt = {
  photo:
    "Describe this photo for someone who cannot see it, in two or three plain sentences. Say who or what is there, what they are doing, the place and the light. Read out any clear writing. Do not describe a mood or guess what happens next. Mention only what you can actually see. If you are unsure, leave it out. Never name a person, a city or a landmark, and never guess relationships or a date.",
  video:
    "These pictures are moments from one short video, in order. Describe the video in two or three plain sentences: who or what is there, the place, and what changes from the first picture to the last. Begin with what is there, with no introduction. Do not describe a mood. Mention only what you can actually see. Never name a person, a city or a landmark, and never guess relationships or a date.",
};
export async function describeMedia(uri: string, video: boolean, job: Job) {
  job.status(video ? "Watching the video…" : "Looking at the photo…");
  const shots = video ? await frames(uri, job) : [await small(uri, 672)];
  let seen = "";
  try {
    seen = await awake(job, true, async (ctx) => {
      job.status(video ? "Watching the video…" : "Looking at the photo…");
      const answer = await ctx.completion({
        ...settings,
        messages: [
          {
            role: "user",
            content: [
              ...shots.map((url) => ({
                type: "image_url" as const,
                image_url: { url },
              })),
              {
                type: "text" as const,
                text: lookAt[video ? "video" : "photo"],
              },
            ],
          },
        ],
        enable_thinking: false,
        n_predict: 150,
        temperature: 0,
      });
      job.check();
      return whole(answer.text);
    });
  } finally {
    for (const uri of shots) {
      const f = new File(uri);
      if (f.exists) f.delete();
    }
  }
  if (video && ready("ears")) {
    // Many videos have no sound at all, which is fine.
    const said = await transcribe(uri, job).catch(() => "");
    job.check();
    if (said) seen += ` Words heard in it: “${said.slice(0, 400)}”`;
  }
  return seen;
}
// Drop a last sentence that ran out of room.
const whole = (raw: string) => {
  const text = raw
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, "")
    .replace(/[*_#`]+/g, "")
    .replace(/\s+/g, " ")
    // Some answers begin by announcing themselves.
    .replace(/^(?:based on|here is|here’s|here's|sure)\b[^:.]{0,140}:\s*/i, "")
    .trim();
  const end = Math.max(
    ...[".", "!", "?", "。"].map((c) => text.lastIndexOf(c)),
  );
  return end > 20 ? text.slice(0, end + 1) : text;
};
export const canRead = (kind: string) =>
  kind === "voice"
    ? ready("ears") || hearsBangla()
    : kind === "audio"
      ? true
      : !!sightReady();
export async function readPart(
  part: Pick<Unread, "kind" | "path">,
  job: Job,
  thorough = true,
) {
  const uri = photo(part.path!).uri;
  if (part.kind === "voice") return transcribe(uri, job);
  if (part.kind === "audio") {
    // Kinds of file that recorders and message apps use for speech.
    if (ready("ears") && /\.(opus|ogg|oga|amr|3gpp?|wav|aac)$/i.test(uri)) {
      const words = await hear(pieces(uri, 1200), job);
      if (words) return `Words heard in it: “${words}”`;
    }
    return song(uri, job, thorough);
  }
  return describeMedia(uri, part.kind === "video", job);
}
// Look at everything still unseen, one at a time, saving after each one.
export async function readAll(
  db: DB,
  job: Job,
  memories?: number[],
  most = Infinity,
) {
  // Without a list of memories, this is a full look at everything.
  const thorough = !memories;
  const list = unread(db, memories, thorough).filter((x) => canRead(x.kind));
  let done = 0;
  for (const part of list.slice(0, most)) {
    job.check();
    const step: Job = {
      check: job.check,
      status: (v) =>
        job.status(
          list.length > 1
            ? `${v} ${done + 1} of ${Math.min(list.length, most)}`
            : v,
        ),
      set stop(v) {
        job.stop = v;
      },
      get stop() {
        return job.stop;
      },
    };
    try {
      keepReading(
        db,
        part.id,
        await readPart(part, step, thorough),
        part.kind === "audio" && !thorough && ready("ears")
          ? "glance"
          : sightReady() || "ears",
      );
    } catch {
      job.check();
      // Tried and unclear. Asking again is one tap away.
      keepReading(db, part.id, "", sightReady() || "ears");
    }
    done++;
  }
  return done;
}
