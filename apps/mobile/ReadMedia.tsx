import React, { useEffect, useState } from "react";
import { AppState, Text, TextInput, View } from "react-native";
import { Action, type Palette } from "./Details";
import { Models, ready, useJob } from "./LocalAI";
import { transcribe, describeMedia } from "./understand";
import { photo } from "./library";
import type { Part } from "./store";
export function ReadMedia({
  part,
  p,
  accept,
}: {
  part: Part;
  p: Palette;
  accept: (text: string) => void;
}) {
  const { run, status, cancel } = useJob();
  const [draft, edit] = useState("");
  const [pack, select] = useState<"voice" | "sight" | null>(null);
  const [, refresh] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") edit("");
    });
    return () => sub.remove();
  }, []);
  const note = (s: string) => (
    <Text style={{ fontSize: 16, lineHeight: 24, color: p.soft }}>{s}</Text>
  );
  if (!part.path) return null;
  const video = part.kind === "video";
  function start(voice: boolean) {
    const key = voice ? "voice" : "sight";
    if (!ready(key)) {
      select(key);
      return;
    }
    const uri = photo(part.path!).uri;
    run(
      async (job) => {
        const text = voice
          ? await transcribe(uri, job)
          : await describeMedia(uri, video, job);
        job.check();
        edit(text);
      },
      voice
        ? "Check for clear speech in the first two minutes, or type a transcript."
        : "This device couldn’t describe the image. Try a smaller file or type a caption.",
    );
  }
  if (status)
    return (
      <>
        {note(status)}
        <Action p={p} label="Cancel" press={cancel} />
      </>
    );
  if (pack && !ready(pack))
    return (
      <>
        <Models p={p} only={pack} changed={() => refresh((n) => n + 1)} />
        <Action p={p} label="Back to details" press={() => select(null)} />
      </>
    );
  if (draft)
    return (
      <View style={{ gap: 10 }}>
        {note(
          "AI draft · Check for mistakes. Add it to the caption only if it feels right. Save details to keep it.",
        )}
        <TextInput
          accessibilityLabel="Review AI draft"
          value={draft}
          onChangeText={edit}
          multiline
          style={{ color: p.ink, fontSize: 18, minHeight: 72 }}
        />
        <Action
          label="Append to caption"
          solid
          p={p}
          press={() => {
            if (draft.trim()) accept(draft.trim());
            edit("");
          }}
        />
        <Action label="Discard draft" p={p} press={() => edit("")} />
      </View>
    );
  return (
    <>
      {note("✦ Private draft · Only this file is processed on this device.")}
      {(video || part.kind === "photo") && (
        <Action
          p={p}
          label={video ? "Describe 3 video frames" : "Describe this photo"}
          press={() => start(false)}
        />
      )}
      {part.kind !== "photo" && (
        <Action
          p={p}
          label="Transcribe speech · first 2 minutes"
          press={() => start(true)}
        />
      )}
    </>
  );
}
