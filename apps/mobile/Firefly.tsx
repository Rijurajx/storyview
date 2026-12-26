import { useReading } from "./useReading";
import React, { useEffect, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import {
  Action,
  Alert,
  Drift,
  Field,
  Settle,
  useLook,
  type Palette,
} from "./kit";
import { Icon } from "./icons";
import { Capture } from "./Capture";
import { Models, model, ready, useJob } from "./LocalAI";
import { transcribe } from "./understand";
import { excerptsFor, reflectionSources, threadsFor } from "./context";
import {
  conversation,
  passages,
  preferredMood,
  saveMood,
  moods,
  groundedReply,
  plainInvitation,
  related,
  type Subject,
  type Turn,
} from "./dialogue";
import type { DB } from "./store";

export function Firefly({
  subject,
  master,
  muted,
  mute,
  db,
  p,
  reply,
}: {
  subject: Subject;
  master: number;
  muted: boolean;
  mute: (muted: boolean) => void;
  db: DB;
  p: Palette;
  reply: (mid: number, value: string) => void;
}) {
  const { fonts } = useLook();
  const speech = useReading(master, muted);
  const silent = muted || master <= 0;
  const [mid, select] = useState(
    subject.kind === "memory" ? subject.memories[0] : 0,
  );
  const [linked, link] = useState(0);
  const [mood, tone] = useState(() => preferredMood(db, subject));
  const [allowed, set] = useState(new Set<string>());
  const [focus, choose] = useState("");
  const [draft, edit] = useState("");
  const [lastWords, keepWords] = useState("");
  const [turns, remember] = useState<Turn[]>([]);
  const [details, expand] = useState(false);
  const [recording, record] = useState(false);
  const [, refresh] = useState(0);
  const { run, status, cancel } = useJob();
  const target =
    mid &&
    db.getAllSync<{ title: string }>(
      "SELECT title FROM memories WHERE id=?",
      mid,
    )[0];
  const entries = mid ? passages(reflectionSources(db, mid, linked)) : [];
  const threads = mid ? threadsFor(db, mid) : [];
  const selected = allowed.size ? excerptsFor(entries, allowed, focus) : [];
  const reset = () => {
    speech.stop();
    remember([]);
    keepWords("");
    set(new Set());
    choose("");
    link(0);
    expand(false);
    record(false);
    if (subject.kind !== "memory") select(0);
  };
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "background") {
        reset();
        edit("");
      }
    });
    return () => sub.remove();
  }, []);
  function include(key: string, on: boolean, prefer = false) {
    speech.stop();
    const next = new Set(allowed);
    if (on) next.add(key);
    else next.delete(key);
    if (next.size > 5) return Alert.alert("Choose up to five details.");
    if (prefer) choose(key);
    else if (!next.has(focus)) choose([...next][0] || "");
    set(next);
    remember([]);
    keepWords("");
  }
  function ask(message: string, starter = false) {
    if (!message.trim()) return;
    speech.stop();
    run(async (job) => {
      job.status("Thinking here on your device…");
      const messages = conversation(
        subject,
        mood,
        entries,
        allowed,
        focus,
        turns,
        message.trim(),
      );
      const { initLlama } = require("llama.rn") as typeof import("llama.rn");
      const ctx = await initLlama({
        model: model("chat").uri,
        n_ctx: 3072,
        n_batch: 128,
        n_threads: 2,
        n_gpu_layers: 0,
        use_mlock: false,
      });
      try {
        job.check();
        job.stop = () => void ctx.stopCompletion().catch(() => {});
        const result = await ctx.completion({
          messages,
          n_predict: 96,
          temperature: 0.45,
          stop: ["<|im_end|>", "<|im_start|>"],
        });
        job.check();
        // If the reply can't be traced to their words, hand those words back.
        const answer =
          groundedReply(result.text, subject, selected, turns, message) ??
          plainInvitation(subject, selected);
        if (!starter) keepWords(message.trim());
        remember([...turns, { user: message.trim(), reply: answer, starter }]);
        edit("");
        expand(false);
      } finally {
        job.stop = undefined;
        await ctx.release();
      }
    }, "Try fewer details or a shorter message. Your words are still here.");
  }
  const btn = (label: string, press: () => void, solid = false) => (
    <Action label={label} p={p} press={press} solid={solid} />
  );
  const note = (s: string) => (
    <Text style={{ fontSize: 16, color: p.soft, lineHeight: 24 }}>{s}</Text>
  );
  const input = (
    <Field
      label="Your message"
      value={draft}
      multiline
      maxLength={360}
      onChangeText={edit}
      placeholder={"Write to " + subject.name + "…"}
      style={{ minHeight: 92 }}
    />
  );
  if (recording)
    return (
      <>
        {note(
          "Speak for up to two minutes. Review the transcript before sending. This recording is temporary.",
        )}
        <Capture
          voice
          dictation
          save={async (media) => {
            let ok = false;
            await run(async (job) => {
              const words = await transcribe(media.source, job);
              job.check();
              const next = [draft, words].filter(Boolean).join(" ");
              if (next.length > 360)
                return Alert.alert(
                  "Try a shorter message",
                  "There is room for 360 characters.",
                );
              edit(next);
              ok = true;
              record(false);
            }, "Try again with clear speech or type your message.");
            return ok;
          }}
        />
        {btn("Cancel voice message", () => {
          cancel();
          record(false);
        })}
      </>
    );
  if (status)
    return (
      <>
        <View style={{ alignItems: "center", paddingVertical: 40 }}>
          <Drift distance={9}>
            <Icon name="spark" size={54} color={p.glow} />
          </Drift>
        </View>
        {note(status)}
        {btn("Cancel", cancel)}
      </>
    );
  return (
    <>
      {note(
        "An imagined " +
          subject.kind +
          " voice · AI can be wrong. Only the name, selected details and your recent exchange are used here. This device remembers the tone. Leaving clears the conversation.",
      )}
      {!ready("chat") ? (
        <>
          <Models only="chat" p={p} changed={() => refresh((n) => n + 1)} />
          {input}
        </>
      ) : (
        <>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            {moods.map((m) => (
              <View key={m}>
                {btn(
                  m,
                  () => {
                    speech.stop();
                    tone(m);
                    try {
                      saveMood(db, subject, m);
                    } catch {
                      Alert.alert("Tone changed only for this visit.");
                    }
                  },
                  mood === m,
                )}
              </View>
            ))}
          </View>
          {selected.length > 0 &&
            selected.map((s) => (
              <View key={s.key}>
                {note(
                  (s.key === focus ? "✦ Focus · " : "Also included · ") +
                    s.label +
                    "\n" +
                    s.text.slice(0, 160),
                )}
              </View>
            ))}
          {btn(
            details
              ? "Close details"
              : "Choose details · " + allowed.size + " of 5",
            () => {
              speech.stop();
              expand(!details);
            },
          )}
          {details && (
            <>
              {note(
                "Changing sources clears the conversation. Select a line to focus on it. Up to 160 characters per detail.",
              )}
              {subject.kind !== "memory" &&
                related(db, subject).map((m) => (
                  <View key={m.id}>
                    {btn(
                      (m.id === mid ? "✦ " : "") +
                        m.boardName +
                        " · " +
                        m.title,
                      () => {
                        select(m.id);
                        link(0);
                        set(new Set());
                        choose("");
                        remember([]);
                        keepWords("");
                      },
                    )}
                  </View>
                ))}
              {threads.map((t) => (
                <View key={t.id}>
                  {btn(
                    (linked === t.id ? "Hide · " : "Show thread · ") + t.title,
                    () => {
                      link(linked === t.id ? 0 : t.id);
                      const keep = new Set(
                        [...allowed].filter((k) => !k.startsWith("linked-")),
                      );
                      set(keep);
                      if (!keep.has(focus)) choose([...keep][0] || "");
                      remember([]);
                      keepWords("");
                    },
                  )}
                </View>
              ))}
              {entries.map((e) => (
                <View
                  key={e.key}
                  style={{ flexDirection: "row", alignItems: "center" }}
                >
                  <View style={{ flex: 1 }}>
                    {btn(
                      (focus === e.key ? "✦ " : "") +
                        e.label +
                        " · " +
                        e.text.slice(0, 160),
                      () => include(e.key, true, true),
                    )}
                  </View>
                  <Switch
                    accessibilityLabel={"Include " + e.label + " " + e.key}
                    value={allowed.has(e.key)}
                    onValueChange={(on) => include(e.key, on)}
                  />
                </View>
              ))}
            </>
          )}
          {turns.length > 0 && (
            <>
              {note(
                "Listen with your device’s offline speech service. It receives the chosen reply only when you tap Listen.",
              )}
              {btn(silent ? "Turn sound on" : "Mute all", () => {
                speech.stop();
                mute(!silent);
              })}
              {!!speech.notice && note(speech.notice)}
            </>
          )}
          {turns.map((t, i) => (
            <View key={i} style={{ gap: 9, paddingVertical: 10 }}>
              {t.starter ? (
                note("A question for you")
              ) : (
                <View
                  style={{
                    alignSelf: "flex-end",
                    maxWidth: "86%",
                    backgroundColor: p.wash,
                    borderRadius: 24,
                    borderBottomRightRadius: 8,
                    paddingHorizontal: 18,
                    paddingVertical: 12,
                  }}
                >
                  <Text
                    accessibilityLabel={"You: " + t.user}
                    style={{ color: p.ink, fontSize: 17, lineHeight: 25 }}
                  >
                    {t.user}
                  </Text>
                </View>
              )}
              <Settle
                style={{
                  backgroundColor: p.card,
                  borderColor: p.line,
                  borderWidth: 1,
                  borderRadius: 26,
                  borderTopLeftRadius: 8,
                  padding: 20,
                }}
              >
                <Text style={{ color: p.soft, fontSize: 14 }}>
                  {subject.name + ", imagined"}
                </Text>
                <Text
                  selectable
                  accessibilityLiveRegion="polite"
                  style={{
                    color: p.ink,
                    fontSize: 21,
                    lineHeight: 31,
                    fontFamily: fonts ? "Italic" : undefined,
                  }}
                >
                  {t.reply}
                </Text>
              </Settle>
              {!silent &&
                btn(
                  speech.active === i
                    ? "Stop reading"
                    : "Listen to reply " + (i + 1),
                  () => void speech.read(i, t.reply, subject.kind, mood),
                )}
            </View>
          ))}
          {input}
          {draft.trim()
            ? btn("Send on this device", () => ask(draft), true)
            : btn(
                "Ask about this moment",
                () =>
                  ask(
                    "Ask me one gentle question about a detail I shared.",
                    true,
                  ),
                true,
              )}
          {ready("voice")
            ? btn("Record a message", () => {
                speech.stop();
                record(true);
              })
            : note("For voice messages, download Voice in On-device AI.")}
          {btn("Clear access & conversation", () => {
            reset();
            edit("");
          })}
        </>
      )}
      {!!mid &&
        !!(draft.trim() || lastWords) &&
        btn("Keep my words in " + (target && target.title), () =>
          reply(mid, draft.trim() || lastWords),
        )}
    </>
  );
}
