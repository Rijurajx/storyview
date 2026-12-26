import { getDocumentAsync } from "expo-document-picker";
import React, { useEffect, useState, useRef } from "react";
import { Alert, AppState, Text, View } from "react-native";
import { requireNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import { Action, type Palette } from "./Details";
export const native = requireNativeModule<{
  speak: (
    text: string,
    volume: number,
    pace: number,
    pitch: number,
  ) => Promise<string>;
  stopSpeaking: () => Promise<void>;
  digest: (uri: string) => Promise<string>;
  speech: (uri: string) => Promise<string>;
}>("Keepsake");
const visionRoot =
  "ggml-org/SmolVLM-256M-Instruct-GGUF/resolve/b9e4379657e1450d04d02eec8e345667265b0a00/";
const files = {
  chat: [
    "firefly-v1.gguf",
    "bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/41ba88dbac95fed2528c92514c131d73eb5a174b/Qwen2.5-0.5B-Instruct-Q4_K_M.gguf",
    397808192,
    "6eb923e7d26e9cea28811e1a8e852009b21242fb157b26149d3b188f3a8c8653",
  ],
  sight: [
    "sight.gguf",
    visionRoot + "SmolVLM-256M-Instruct-Q8_0.gguf",
    175054528,
    "2a31195d3769c0b0fd0a4906201666108834848db768af11de1d2cef7cd35e65",
  ],
  lens: [
    "lens.gguf",
    visionRoot + "mmproj-SmolVLM-256M-Instruct-Q8_0.gguf",
    103769856,
    "7e943f7c53f0382a6fc41b6ee0c2def63ba4fded9ab8ed039cc9e2ab905e0edd",
  ],
  voice: [
    "speech.bin",
    "ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-tiny-q8_0.bin",
    43537433,
    "c2085835d3f50733e2ff6e4b41ae8a2b8d8110461e18821b09a15c40c42d1cca",
  ],
} as const;
type Asset = keyof typeof files;
const groups = {
  voice: ["voice"],
  sight: ["sight", "lens"],
  chat: ["chat"],
} as const;
type Pack = keyof typeof groups;
const names = {
  chat: "Firefly · Qwen 2.5 · 398 MB",
  sight: "Photos & film · SmolVLM · 279 MB",
  voice: "Voice · Whisper tiny · 44 MB",
};
export const model = (k: Asset) =>
  new File(Paths.document, "prints", files[k][0]);
const has = (k: Asset) => model(k).size === files[k][2];
export const ready = (pack: Pack) => groups[pack].every(has);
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
export function Models({
  p,
  only,
  changed,
}: {
  p: Palette;
  only?: Pack;
  changed?: () => void;
}) {
  const { status, cancel, run } = useJob();
  const [, update] = useState(0);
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
            job.status("Checking selected files…");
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
        }, "Choose the exact supported model files. Verified files already installed are kept.");
      } finally {
        for (const file of copies)
          if (file.uri.startsWith(Paths.cache.uri) && file.exists)
            file.delete();
        refresh();
      }
    } catch {
      Alert.alert("Couldn’t open model files.");
    }
  }
  async function fetchAll(packs: Pack[], job: Job) {
    for (const pack of packs)
      for (const key of groups[pack]) {
        job.check();
        if (has(key)) continue;
        const [name, url, size, hash] = files[key];
        const temp = new File(Paths.document, "prints", name + ".tmp");
        if (temp.name === name + ".tmp" && temp.exists) temp.delete();
        if (Paths.availableDiskSpace < size + 50000000) throw Error();
        try {
          job.status("Downloading " + names[pack]);
          const task = File.createDownloadTask(
            "https://huggingface.co/" + url,
            temp,
            {
              onProgress: ({ bytesWritten }) => {
                try {
                  job.status(
                    names[pack] +
                      " · " +
                      Math.floor((bytesWritten * 100) / size) +
                      "%",
                  );
                } catch {}
              },
            },
          );
          job.stop = () => task.cancel();
          await task.downloadAsync();
          job.stop = undefined;
          job.status("Verifying " + names[pack]);
          if (temp.size !== size || (await native.digest(temp.uri)) !== hash)
            throw Error();
          job.check();
          if (model(key).exists) model(key).delete();
          temp.moveSync(model(key));
        } finally {
          if (temp.name === name + ".tmp" && temp.exists) temp.delete();
        }
      }
  }
  const packs: Pack[] = only ? [only] : ["voice", "sight", "chat"];
  const download = (items: Pack[]) =>
    run(
      (job) => fetchAll(items, job),
      "Check your connection and storage. No memories were sent.",
    ).finally(refresh);
  if (status)
    return (
      <>
        <Text accessibilityLiveRegion="polite" style={{ color: p.ink }}>
          {status}
        </Text>
        <Action p={p} label="Cancel" press={cancel} />
      </>
    );
  return (
    <>
      <Text style={{ color: p.soft, fontSize: 16, lineHeight: 24 }}>
        Optional downloads from Hugging Face reveal your network address.
        Processing stays here. Small models can make mistakes. Removing a model
        keeps your saved words.
      </Text>
      {packs.map((pack) => (
        <View key={pack}>
          <Text style={{ color: p.ink, fontSize: 18 }}>{names[pack]}</Text>
          {!ready(pack) && (
            <Action
              solid
              label="Download"
              p={p}
              press={() => download([pack])}
            />
          )}
          {groups[pack].some((k) => model(k).exists) && (
            <Action
              label={"Remove " + (ready(pack) ? "model" : "partial download")}
              p={p}
              press={() =>
                Alert.alert("Remove " + names[pack] + "?", undefined, [
                  { text: "Cancel" },
                  {
                    text: "Remove",
                    style: "destructive",
                    onPress: () => {
                      if (locked)
                        return Alert.alert("Finish the current task first.");
                      for (const k of groups[pack])
                        if (model(k).exists) model(k).delete();
                      refresh();
                    },
                  },
                ])
              }
            />
          )}
        </View>
      ))}
      {!only && (
        <>
          <Action
            p={p}
            label="Install verified models from Files"
            press={importFiles}
          />
          <Text style={{ color: p.soft }}>
            Use the exact model versions listed in the project guide. Cloud
            folders may download selected files.
          </Text>
        </>
      )}
      {!only && packs.some((p) => !ready(p)) && (
        <Action
          p={p}
          label="Download all missing models"
          press={() => download(packs)}
        />
      )}
    </>
  );
}
