import React, { useState } from "react";
import { View } from "react-native";
import { Bubble, Card, Copy, Field, Row, Title, toast } from "./kit";
import { Models, sightReady, useJob } from "./LocalAI";
import { canRead, readPart } from "./understand";
import { keepReading, readingOf } from "./knowledge";
import { useNav } from "./nav";
import type { Part } from "./store";

const words = {
  photo: ["What Firefly sees", "Let Firefly look"],
  video: ["What Firefly sees", "Let Firefly watch"],
  voice: ["What Firefly heard", "Let Firefly listen"],
  audio: ["What Firefly hears", "Let Firefly listen"],
} as const;
// Shows what the model made of one photo or recording, and lets its owner put
// it right. Their correction is what Firefly believes from then on.
export function ReadMedia({
  part,
  accept,
}: {
  part: Part;
  accept: (text: string) => void;
}) {
  const nav = useNav();
  const { db } = nav;
  const { run, status, cancel } = useJob();
  const saved = readingOf(db, part.id);
  const [text, edit] = useState(saved?.text ?? "");
  const [tried, tryOnce] = useState(!!saved);
  const [need, ask] = useState(false);
  const [, refresh] = useState(0);
  const [title, verb] = words[part.kind as keyof typeof words] ?? words.photo;
  if (!part.path) return null;
  const start = () => {
    if (!canRead(part.kind)) return ask(true);
    void run(async (job) => {
      const seen = await readPart(part, job);
      job.check();
      keepReading(db, part.id, seen, sightReady() || "ears");
      edit(seen);
      tryOnce(true);
    }, "It couldn’t make this one out. You can write a caption instead.");
  };
  if (need && !canRead(part.kind))
    return (
      <Models
        only={part.kind === "voice" ? ["ears", "bangla"] : undefined}
        changed={() => refresh((n) => n + 1)}
      />
    );
  return (
    <Card>
      <Title size={21}>{title}</Title>
      {status ? (
        <>
          <Copy>{status}</Copy>
          <Bubble kind="soft" label="Stop" press={cancel} />
        </>
      ) : tried ? (
        <>
          <Copy style={{ fontSize: 14.5 }}>
            {text
              ? "Only for Firefly, on this phone. Change anything it got wrong."
              : "Nothing clear came through. You can tell Firefly yourself."}
          </Copy>
          <Field label={title} multiline value={text} onChangeText={edit} />
          <Row>
            {text.trim() !== (saved?.text ?? "") && (
              <Bubble
                kind="solid"
                label="Correct it"
                press={() => {
                  if (
                    nav.save(() => keepReading(db, part.id, text, "own", true))
                  )
                    toast("Firefly will remember that");
                }}
              />
            )}
            {!!text.trim() && (
              <Bubble
                kind="soft"
                label="Use as caption"
                press={() => accept(text.trim())}
              />
            )}
            <Bubble label="Try again" press={start} />
          </Row>
        </>
      ) : (
        <View style={{ gap: 12 }}>
          <Copy>
            So it can talk with you about this. It happens here, on this phone.
          </Copy>
          <Bubble kind="soft" icon="spark" label={verb} press={start} />
        </View>
      )}
    </Card>
  );
}
