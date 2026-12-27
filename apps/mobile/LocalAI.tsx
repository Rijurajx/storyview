import { getDocumentAsync } from "expo-document-picker";
import { useKeepAwake } from "expo-keep-awake";
import React, { useEffect, useState, useRef } from "react";
import { AppState, Text, View } from "react-native";
import { requireNativeModule, requireOptionalNativeModule } from "expo";
import { DownloadTask, File, Paths } from "expo-file-system";
import { Alert, Bubble, Card, Copy, Row, Title, useLook } from "./kit";
export type DeviceSong = {
  uri: string;
  title: string;
  artist: string | null;
  name: string;
  seconds: number;
};
export const native = requireNativeModule<{
  speak: (
    text: string,
    volume: number,
    pace: number,
    pitch: number,
  ) => Promise<string>;
  stopSpeaking: () => Promise<void>;
  digest: (uri: string) => Promise<string>;
  // Up to two minutes of 16 kHz sound from the given second. Empty is silence.
  speech: (uri: string, from: number) => Promise<string>;
  memory: () => number;
  tags: (
    uri: string,
  ) => Promise<Record<"title" | "artist" | "album" | "art", string | null>>;
  songs: () => Promise<DeviceSong[]>;
  // How many gallery apps can be opened directly, and a visit to one of them.
  galleries: () => number;
  gallery: () => Promise<{ uri: string; type: string; taken: string | null }[]>;
  bring: (uri: string, to: string) => Promise<void>;
}>("Keepsake");
// Name, pinned source, exact size and SHA-256 of every model file.
const files = {
  full: [
    "model-full.gguf",
    "unsloth/Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/Qwen3.5-2B-Q4_K_M.gguf",
    1280835840,
    "aaf42c8b7c3cab2bf3d69c355048d4a0ee9973d48f16c731c0520ee914699223",
  ],
  fullEyes: [
    "model-full-eyes.gguf",
    "unsloth/Qwen3.5-2B-GGUF/resolve/f6d5376be1edb4d416d56da11e5397a961aca8ae/mmproj-F16.gguf",
    668227264,
    "7035e9cb8d7c6a9681d07eef9a364783e86ea4cd73faab2eabb4f43a101830c7",
  ],
  light: [
    "model-light.gguf",
    "ggml-org/Qwen3.5-0.8B-GGUF/resolve/1c0b5292de5ccd62235595d1557c0d70d46c3d9d/Qwen3.5-0.8B-Q4_0.gguf",
    563036064,
    "57d1997790d1744fba5b40a7317df71ea5e2acee28c47e78f0cce39c0703f8cf",
  ],
  lightEyes: [
    "model-light-eyes.gguf",
    "ggml-org/Qwen3.5-0.8B-GGUF/resolve/1c0b5292de5ccd62235595d1557c0d70d46c3d9d/mmproj-Qwen3.5-0.8B-Q8_0.gguf",
    115923616,
    "6c956be1be0cedf25f0c0452c0ec3d084608a5207ffca064f28ced88ace4d84d",
  ],
  ears: [
    "model-ears.bin",
    "ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-small-q5_1.bin",
    190085487,
    "ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb",
  ],
  wide: [
    "model-wide.litertlm",
    "litert-community/gemma-4-E2B-it-litert-lm/resolve/c6a1202a829ddd234650c1adaebfa7215c935c8b/gemma-4-E2B-it.litertlm",
    2481831936,
    "3bbd6af6e175fec302cf1a0ebbbf13a0dd15a446215e20abec980042d9f27415",
  ],
  bangla: [
    "model-ears-bangla.onnx",
    "OpenVoiceOS-Model-Exports/ai4bharat-indicconformer-bn-onnx/resolve/46053d8f1c1b1ed12eb1b34f3f7ccf8512fb08b1/model.int8.onnx",
    137677313,
    "800f1dd216bc85ebd0ab9b18f35e83d34665b61f24db382683a68616922bf753",
  ],
  voiceWords: [
    "model-voice-words.gguf",
    "Zyphra/ZONOS3-Mini/resolve/8843977b1f3340c2bd8d7082692809ad5189e33c/gguf/backbone-ptq.gguf",
    663150624,
    "66fceb6d73a8c30bde80249e4112bb308380ab7f3384fa11c8e4048115e4ceec",
  ],
  voiceSound: [
    "model-voice-sound.gguf",
    "Zyphra/ZONOS3-Mini/resolve/8843977b1f3340c2bd8d7082692809ad5189e33c/gguf/zac-keep2.gguf",
    452325440,
    "834e5b70b88294afc3c702a478487e0664dcc6b574c16fc6167d72444aabeafd",
  ],
  voiceSteer: [
    "model-voice-steer.gguf",
    "Zyphra/ZONOS3-Mini/resolve/8843977b1f3340c2bd8d7082692809ad5189e33c/gguf/steer.gguf",
    204960,
    "6e8e3f86e89a09801ce083b9286f43263ec696acfaff72e25aca537aa9efa90c",
  ],
} as const;
type Asset = keyof typeof files;
// Files from earlier versions. The new one does the same work better, so the
// old one goes as soon as the new one is here.
const replaced: Partial<Record<Asset, string>> = {
  bangla: "model-ears-bangla.bin",
  wide: "model-wide.gguf",
};
export type Mind = "full" | "light" | "wide";
export type Pack = Mind | "ears" | "bangla" | "voice";
const groups: Record<Pack, Asset[]> = {
  full: ["full", "fullEyes"],
  light: ["light", "lightEyes"],
  ears: ["ears"],
  wide: ["wide"],
  bangla: ["bangla"],
  voice: ["voiceWords", "voiceSound", "voiceSteer"],
};
const size = (pack: Pack) => groups[pack].reduce((n, k) => n + files[k][2], 0);
const spoken = (bytes: number) =>
  bytes > 950e6
    ? (bytes / 1e9).toFixed(1) + " GB"
    : Math.round(bytes / 1e6) + " MB";
const about: Record<Pack, [string, string]> = {
  full: [
    "Firefly, full",
    "Understands more, and listens better. For phones with 6 GB of memory or more.",
  ],
  light: [
    "Firefly, light",
    "Quicker and smaller. Simpler replies, and it misses more in photos.",
  ],
  ears: [
    "Listening",
    "Turns voice notes and spoken words into text, in many languages.",
  ],
  wide: [
    "Firefly, Bengali and English",
    "Chats in Bengali as warmly as in English, however you type it, and is the best talker of the three. It has no eyes, so keep one of the others too if you want photos looked at. For phones with 6 GB of memory or more.",
  ],
  bangla: [
    "Listening in Bengali",
    "Quick and careful with spoken Bengali, with English words mixed in. It writes everything in Bengali letters.",
  ],
  voice: [
    "Firefly’s voice",
    "A warm, natural voice for talking out loud, in Bengali, English and both at once. For phones with 8 GB of memory or more.",
  ],
};
const local = (name: string) => new File(Paths.document, "prints", name);
export const model = (k: Asset) => local(files[k][0]);
const has = (k: Asset) => model(k).size === files[k][2];
// Google's engine, and whether this phone gets along with it.
const engine = requireOptionalNativeModule<{ works: () => boolean }>("Mind");
// The earlier, slower copy of the one that talks. It works until it is replaced.
const slower = () => local(replaced.wide!).size === 2620370976;
export const quickMind = () => !!engine && has("wide") && engine.works();
export const ready = (pack: Pack) => groups[pack].every(has);
// The one that can look at pictures, and the one that talks.
export const sightReady = (): "full" | "light" | null =>
  ready("full") ? "full" : ready("light") ? "light" : null;
export const mindReady = (): Mind | null =>
  quickMind() || slower() ? "wide" : sightReady();
// Firefly speaks with its own voice only where the phone has the engine for it.
const speaks = !!requireOptionalNativeModule("Voice");
export const mindFiles = (m: Mind) => ({
  words: m === "wide" ? local(replaced.wide!).uri : model(m).uri,
  eyes:
    m === "wide" ? null : model(m === "full" ? "fullEyes" : "lightEyes").uri,
});
// Phones report a little less memory than is printed on the box.
export const suggested = (): Mind => {
  try {
    return native.memory() > 5.2e9 ? "full" : "light";
  } catch {
    return "light";
  }
};
let locked = false;
export type Job = {
  check: () => void;
  status: (v: string) => void;
  stop?: () => void;
};
export function useJob() {
  const [status, show] = useState("");
  const active = useRef<Job | null>(null);
  function cancel() {
    const j = active.current;
    active.current = null;
    j?.stop?.();
  }
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") cancel();
    });
    return () => {
      sub.remove();
      cancel();
    };
  }, []);
  async function run(work: (job: Job) => Promise<void>, warning: string) {
    if (locked)
      return Alert.alert("Please wait for the previous task to finish.");
    locked = true;
    const job: Job = {
      check() {
        if (active.current !== job) throw Error("Cancelled");
      },
      status(v) {
        job.check();
        show(v);
      },
    };
    active.current = job;
    try {
      await work(job);
    } catch {
      if (active.current === job)
        Alert.alert("Firefly couldn’t finish", warning);
    } finally {
      locked = false;
      active.current = null;
      show("");
    }
  }
  return { status, cancel, run };
}
// Checks a finished file before it is ever opened.
async function fetchPack(pack: Pack, job: Job) {
  let before = groups[pack].reduce((n, k) => n + (has(k) ? files[k][2] : 0), 0);
  const total = size(pack);
  for (const key of groups[pack]) {
    job.check();
    if (has(key)) continue;
    const [name, url, bytes, hash] = files[key];
    const temp = local(name + ".tmp");
    const note = local(name + ".resume");
    const progress = (written: number) => {
      try {
        job.status(
          `${about[pack][0]} · ${Math.floor(((before + written) * 100) / total)}% of ${spoken(total)}`,
        );
      } catch {}
    };
    progress(temp.exists ? temp.size : 0);
    if (Paths.availableDiskSpace < bytes - (temp.size || 0) + 150e6)
      throw Error("Space");
    const options = {
      onProgress: (p: { bytesWritten: number }) => progress(p.bytesWritten),
    };
    let task: DownloadTask;
    let resumed = false;
    try {
      if (!note.exists || !temp.exists) throw Error();
      task = DownloadTask.fromSavable(JSON.parse(note.textSync()), options);
      resumed = true;
    } catch {
      if (temp.exists) temp.delete();
      task = new DownloadTask("https://huggingface.co/" + url, temp, options);
    }
    if (note.exists) note.delete();
    job.stop = () => task.pause();
    let kept: unknown = null;
    try {
      kept = await (resumed ? task.resumeAsync() : task.downloadAsync());
      job.stop = undefined;
      if (!kept) {
        // Paused, by hand or by leaving. The part already here is kept.
        note.write(JSON.stringify(task.savable()));
        throw Error("Paused");
      }
      job.status("Checking the download…");
      if (temp.size !== bytes || (await native.digest(temp.uri)) !== hash) {
        kept = null;
        throw Error("Changed");
      }
      job.check();
      if (model(key).exists) model(key).delete();
      temp.moveSync(model(key));
      before += bytes;
      const old = replaced[key] && local(replaced[key]);
      if (old && old.exists) old.delete();
    } catch (e) {
      if (!note.exists && temp.exists) temp.delete();
      throw e;
    }
  }
}
function Awake() {
  useKeepAwake();
  return null;
}
export function Models({
  changed,
  only,
}: {
  only?: Pack[];
  changed?: () => void;
}) {
  const { p } = useLook();
  const { status, cancel, run } = useJob();
  const [, update] = useState(0);
  const best = suggested();
  const refresh = () => {
    update((t) => t + 1);
    changed?.();
  };
  async function importFiles() {
    try {
      const result = await getDocumentAsync({
        type: "*/*",
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const copies = result.assets.map((a) => new File(a.uri));
      try {
        await run(async (job) => {
          for (const file of copies) {
            job.status("Checking the files…");
            const key = (Object.keys(files) as Asset[]).find(
              (k) => files[k][2] === file.size,
            );
            if (
              !key ||
              !file.uri.startsWith(Paths.cache.uri) ||
              (await native.digest(file.uri)) !== files[key][3]
            )
              throw Error();
            job.check();
            if (has(key)) continue;
            if (model(key).exists) model(key).delete();
            file.moveSync(model(key));
          }
        }, "Choose the exact model files named in the project guide. Files already added are kept.");
      } finally {
        for (const file of copies)
          if (file.uri.startsWith(Paths.cache.uri) && file.exists)
            file.delete();
        refresh();
      }
    } catch {
      Alert.alert("Those files didn’t open");
    }
  }
  const download = (pack: Pack) =>
    run(
      (job) => fetchPack(pack, job),
      "Check your connection and free space, then try again. None of your memories were sent.",
    ).finally(refresh);
  const remove = (pack: Pack) =>
    Alert.alert(
      "Remove " + about[pack][0] + "?",
      "Your memories, and what Firefly has already noticed, stay.",
      [
        {
          text: "Remove",
          style: "destructive",
          onPress: () => {
            if (locked) return Alert.alert("Firefly is still busy");
            for (const k of groups[pack])
              for (const f of [
                model(k),
                local(files[k][0] + ".tmp"),
                local(files[k][0] + ".resume"),
                ...(replaced[k] ? [local(replaced[k])] : []),
              ])
                if (f.exists) f.delete();
            refresh();
          },
        },
        { text: "Keep it", style: "cancel" },
      ],
    );
  if (status)
    return (
      <Card>
        <Awake />
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: p.ink, fontSize: 17 }}
        >
          {status}
        </Text>
        <Copy style={{ fontSize: 14.5 }}>
          Keep Storyview open. If you leave, it waits here and carries on when
          you come back.
        </Copy>
        <Bubble kind="soft" label="Pause" press={cancel} />
      </Card>
    );
  const list: Pack[] = only
    ? only
    : [
        best,
        best === "full" ? "light" : "full",
        ...(speaks ? (["wide"] as const) : []),
        "ears",
        ...(speaks ? (["bangla", "voice"] as const) : []),
      ];
  return (
    <>
      <Copy>
        Firefly is optional. It’s downloaded once from Hugging Face, which sees
        your network address and nothing else. After that it works on this
        phone, even offline. It can be wrong.
      </Copy>
      {list.map((pack) => {
        const here = ready(pack);
        const older = groups[pack].some(
          (k) => replaced[k] && local(replaced[k]).exists,
        );
        const waiting = groups[pack].some(
          (k) => local(files[k][0] + ".resume").exists,
        );
        return (
          <Card key={pack}>
            <Title size={22}>{about[pack][0]}</Title>
            <Copy>{about[pack][1]}</Copy>
            {!here && older && (
              <Copy style={{ color: p.ink }}>
                You have the earlier version. This one is much quicker, and
                takes its place.
              </Copy>
            )}
            {pack === best && !here && (
              <Copy style={{ color: p.ink }}>Suggested for this phone.</Copy>
            )}
            {pack === "full" && best !== "full" && !here && (
              <Copy style={{ color: p.ink }}>
                This phone may not have enough memory for it.
              </Copy>
            )}
            <Row>
              {here ? (
                <Copy style={{ flex: 1 }}>
                  {"Ready · " + spoken(size(pack))}
                </Copy>
              ) : (
                <Bubble
                  kind={
                    only || pack === best || pack === "ears" ? "solid" : "soft"
                  }
                  label={
                    (waiting ? "Carry on downloading · " : "Download · ") +
                    spoken(size(pack))
                  }
                  press={() => void download(pack)}
                />
              )}
              {(here || waiting || older) && (
                <Bubble label="Remove" press={() => remove(pack)} />
              )}
            </Row>
          </Card>
        );
      })}
      {!only && (
        <Bubble
          label="Add model files from this phone"
          press={() => void importFiles()}
        />
      )}
    </>
  );
}
