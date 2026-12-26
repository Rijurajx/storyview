import React, { useEffect, useMemo, useRef, useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Alert,
  Bubble,
  Chip,
  Copy,
  Drift,
  Eyebrow,
  Field,
  Round,
  Row,
  Settle,
  Title,
  Way,
  sheet,
  toast,
  useLook,
} from "./kit";
import { Icon } from "./icons";
import { Capture } from "./Capture";
import { Models, mindReady, ready, useJob, type Job } from "./LocalAI";
import { deck } from "./deck";
import { awake, settings as sampling } from "./mind";
import { Page, useHere, useNav } from "./nav";
import { readAll, transcribe } from "./understand";
import { useReading } from "./useReading";
import {
  asks,
  care,
  character,
  conversation,
  grounded,
  inDanger,
  introduction,
  tender,
  moods,
  plainReply,
  preferredMood,
  saveMood,
  type Exchange,
  type Subject,
} from "./dialogue";
import * as know from "./knowledge";
import * as store from "./store";

type Line = {
  user: string | null;
  reply: string;
  care?: boolean;
  old?: boolean;
};
const today = () =>
  new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
export function Firefly({
  subject,
  opener,
}: {
  subject: Subject;
  opener?: string;
}) {
  const nav = useNav();
  const { db } = nav;
  const { active } = useHere();
  const { p, fonts, settings } = useLook();
  const edge = useSafeAreaInsets();
  const key = know.subjectKey(db, subject);
  const voice = useReading(settings.master, settings.muted);
  const { run, status, cancel } = useJob();
  const [mood, tone] = useState(() => preferredMood(db, subject));
  const [draft, edit] = useState("");
  const [recording, record] = useState(false);
  const [waiting, wait] = useState<string | null>(null);
  const [partial, stream] = useState("");
  const [, refresh] = useState(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const live = useRef(true);
  const first = useMemo(() => {
    const past = know.talks(db, key, 30);
    const line = opener && past.at(-1)?.reply !== opener ? opener : null;
    if (line) know.say(db, key, null, line, Date.now());
    return { past, line };
  }, []);
  const [lines, setLines] = useState<Line[]>(() => [
    ...first.past.map((t) => ({ user: t.user, reply: t.reply, old: true })),
    ...(first.line ? [{ user: null, reply: first.line }] : []),
  ]);
  // What the open model has read so far. It only grows, which keeps it quick.
  const session = useRef<{
    system: string;
    support: string;
    used: Set<number>;
    turns: Exchange[];
  } | null>(null);
  const said = useRef<Exchange[]>(
    [
      ...first.past.slice(-4),
      ...(first.line ? [{ user: null, reply: first.line }] : []),
    ].map((t) => ({ user: t.user, reply: t.reply, aside: "" })),
  );
  const mind = mindReady();
  const known = know.open(db);
  const scope = known
    .filter((m) =>
      subject.kind === "all"
        ? true
        : subject.kind === "board"
          ? m.board === subject.id
          : subject.memories.includes(m.id),
    )
    .map((m) => m.id);
  const secret = subject.kind !== "all" && !scope.length;
  const hidden =
    secret &&
    db.getAllSync(
      subject.kind === "board"
        ? "SELECT 1 FROM boards WHERE hidden=1 AND id=?"
        : "SELECT 1 FROM boards b JOIN memories m ON m.board=b.id WHERE b.hidden=1 AND m.id IN (SELECT value FROM json_each(?))",
      subject.kind === "board"
        ? (subject.id ?? 0)
        : JSON.stringify(subject.memories),
    ).length > 0;
  const target =
    subject.kind === "memory"
      ? known.find((m) => m.id === subject.id)
      : undefined;

  const end = (animated = true) =>
    setTimeout(() => scroller.current?.scrollToEnd({ animated }), 60);
  function begin(budget: number) {
    const book = know.scrapbook(db, subject, "", budget);
    session.current = {
      system: character(subject, mood, book.text, today()),
      support: book.text + " " + today(),
      used: book.used,
      turns: said.current.slice(-4),
    };
    return session.current;
  }
  async function answer(message: string, job: Job) {
    return awake(job, false, async (ctx) => {
      job.status("Thinking…");
      let now =
        session.current && session.current.turns.length < 10
          ? session.current
          : begin(mind === "full" ? 4200 : 3000);
      const aside = () =>
        know.reminded(db, key, message, now.used, Date.now(), 900);
      let extra = aside();
      let prompt = conversation(now.system, now.turns, message, extra);
      // Some scripts take far more room. Read less rather than fail.
      for (const budget of [2200, 1000]) {
        if ((await ctx.tokenize(prompt)).tokens.length < 3800) break;
        now = begin(budget);
        now.turns = now.turns.slice(-2);
        extra = "";
        prompt = conversation(now.system, now.turns, message, extra);
      }
      job.check();
      const support = [
        now.support,
        ...now.turns.flatMap((t) => [t.user || "", t.aside]),
        extra,
        message,
      ].join(" ");
      const asked = asks(said.current.at(-1)?.reply);
      let raw = "";
      const result = await ctx.completion({ ...sampling, prompt }, (t) => {
        raw += t.token;
        // Only whole sentences that pass the check are ever shown.
        const done = Math.max(
          ...[".", "!", "?", "।", "。", "？"].map((c) => raw.lastIndexOf(c)),
        );
        if (done > 0 && live.current)
          stream(
            grounded(raw.slice(0, done + 1), support, asked, message).text,
          );
      });
      job.check();
      const checked = grounded(result.text || raw, support, asked, message);
      const own = db.getAllSync<{ body: string }>(
        `SELECT coalesce(body,caption) body FROM parts WHERE memory IN (${scope.slice(0, 40).map(Number).join(",") || 0}) AND kind IN ('note','letter','photo','video') AND coalesce(body,caption) IS NOT NULL ORDER BY id DESC LIMIT 1`,
      )[0]?.body;
      const plain = plainReply(message, own ?? null, subject.name);
      const reply =
        checked.text ||
        (said.current.at(-1)?.reply === plain
          ? "I’m here, and I’m listening."
          : plain);
      const turn: Exchange = {
        user: message,
        aside: extra,
        reply:
          checked.whole && checked.text ? (result.text || raw).trim() : reply,
      };
      now.turns = [...now.turns, turn];
      said.current = [...said.current, turn];
      return reply;
    });
  }
  // Who Firefly is, and the first answer to something painful, are in words
  // written by people. They stay part of the conversation.
  function byHand(message: string) {
    const reply =
      introduction(message) ??
      tender(
        message,
        said.current.map((t) => t.reply),
        mind === "full",
      );
    if (!reply) return null;
    const turn: Exchange = { user: message, aside: "", reply };
    if (session.current)
      session.current.turns = [...session.current.turns, turn];
    said.current = [...said.current, turn];
    return reply;
  }
  function talk(message: string | null) {
    const text = message?.trim() || null;
    if (message !== null && !text) return;
    voice.stop();
    if (text && inDanger(text)) {
      // Answered by people's words, and never kept or brought up again.
      setLines((l) => [...l, { user: text, reply: care, care: true }]);
      edit("");
      return end();
    }
    wait(text);
    stream("");
    end();
    void run(async (job) => {
      const fresh = know.unread(db, scope).length;
      if (fresh) {
        // Look at what this conversation is about before saying anything.
        if (await readAll(db, job, scope, text ? 2 : 6)) session.current = null;
      }
      // Its first words come straight from what was kept, never made up.
      const reply = text
        ? (byHand(text) ?? (await answer(text, job)))
        : know.opening(db, subject, Date.now());
      if (!text)
        said.current = [...said.current, { user: null, aside: "", reply }];
      know.say(db, key, text, reply, Date.now());
      if (!live.current) return;
      setLines((l) => [...l, { user: text, reply }]);
      if (text) edit("");
    }, "Your words are still here. Try again, or close other apps to free some memory.").finally(
      () => {
        if (!live.current) return;
        wait(null);
        stream("");
        end();
      },
    );
  }
  useEffect(() => {
    live.current = true;
    end(false);
    const last = first.past.at(-1);
    // Firefly speaks first, unless you were talking only a little while ago.
    if (
      mind &&
      !secret &&
      !first.line &&
      (!last || Date.now() - last.made > 6 * 3600000)
    ) {
      const id = setTimeout(() => talk(null), 450);
      return () => {
        clearTimeout(id);
        live.current = false;
      };
    }
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (!active) {
      voice.stop();
      cancel();
    }
  }, [active]);

  const options = () =>
    sheet.open(() => (
      <View style={{ gap: 14 }}>
        <Title size={26}>Talking with Firefly</Title>
        <Eyebrow>Its manner</Eyebrow>
        <Row>
          {moods.map((m) => (
            <Chip
              key={m}
              label={m}
              on={m === mood}
              press={() => {
                sheet.close();
                tone(m);
                session.current = null;
                nav.save(() => saveMood(db, subject, m));
              }}
            />
          ))}
        </Row>
        <View>
          <Way
            icon="spark"
            label="What Firefly knows here"
            detail="Exactly what it reads before it answers"
            press={() =>
              sheet.open(() => (
                <View style={{ gap: 14 }}>
                  <Title size={26}>What Firefly knows here</Title>
                  <Copy>
                    This stays on your phone. If something it saw is wrong, open
                    that photo or recording’s details and correct it.
                  </Copy>
                  <Text
                    selectable
                    style={{ color: p.ink, fontSize: 15.5, lineHeight: 24 }}
                  >
                    {know.scrapbook(db, subject, "", 4200).text}
                  </Text>
                </View>
              ))
            }
          />
          <Way
            icon="trash"
            danger
            end={null}
            label="Forget this conversation"
            press={() =>
              Alert.alert(
                "Forget this conversation?",
                "Firefly won’t remember any of it. Your memories stay.",
                [
                  {
                    text: "Forget it",
                    style: "destructive",
                    onPress: () => {
                      cancel();
                      if (!nav.save(() => know.forget(db, key))) return;
                      session.current = null;
                      said.current = [];
                      setLines([]);
                      toast("Forgotten");
                    },
                  },
                  { text: "Keep it", style: "cancel" },
                ],
              )
            }
          />
        </View>
      </View>
    ));
  if (recording)
    return (
      <Page title="Say it as it comes" eyebrow={"For Firefly"}>
        <Copy>
          Speak for as long as you like. You can change the words before
          sending. The recording isn’t kept.
        </Copy>
        <Capture
          voice
          dictation
          save={async (media) => {
            let ok = false;
            await run(async (job) => {
              const words = await transcribe(media.source, job);
              job.check();
              edit([draft, words].filter(Boolean).join(" ").slice(0, 1000));
              ok = true;
              record(false);
            }, "No clear words came through. Try again somewhere quieter, or type instead.");
            return ok;
          }}
        />
        {!!status && <Copy>{status}</Copy>}
        <Bubble
          label="Type instead"
          press={() => {
            cancel();
            record(false);
          }}
        />
      </Page>
    );
  const spoken = (text: string, i: number, caring?: boolean) => (
    <Settle style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        <View style={{ marginTop: 5 }}>
          <Icon name="spark" size={22} color={p.glow} />
        </View>
        <Text
          selectable
          accessibilityLabel={"Firefly: " + text}
          style={{
            flex: 1,
            color: p.ink,
            fontSize: 20,
            lineHeight: 30,
            fontFamily: fonts ? "Italic" : undefined,
          }}
        >
          {text}
        </Text>
      </View>
      {caring ? (
        <Bubble
          kind="solid"
          label="Find someone to talk to"
          hint="Opens findahelpline.com in your browser"
          press={() =>
            void Linking.openURL("https://findahelpline.com").catch(() => {})
          }
        />
      ) : (
        i >= 0 &&
        !settings.muted && (
          <Bubble
            label={voice.active === i ? "Stop" : "Listen"}
            icon={voice.active === i ? "pause" : "play"}
            inner={{ alignSelf: "flex-start", marginLeft: 22 }}
            press={() => {
              deck.pause();
              void voice.read(i, text, subject.kind, mood);
            }}
          />
        )
      )}
    </Settle>
  );
  const mine = (text: string) => (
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
        selectable
        accessibilityLabel={"You: " + text}
        style={{ color: p.ink, fontSize: 17, lineHeight: 25 }}
      >
        {text}
      </Text>
    </View>
  );
  const busy = !!status;
  const last = [...lines].reverse().find((l) => l.user && !l.care)?.user;
  return (
    <Page scroll={false} menu={options}>
      <ScrollView
        ref={scroller}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => busy && end()}
        contentContainerStyle={{
          padding: 22,
          paddingTop: 4,
          gap: 20,
          paddingBottom: 26,
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
        }}
      >
        <View style={{ gap: 4 }}>
          <Title>{subject.kind === "all" ? "Firefly" : subject.name}</Title>
          <Copy style={{ fontSize: 14.5 }}>
            Firefly is an AI on this phone. It knows what you’ve kept here and
            what you tell it. It can be wrong.
          </Copy>
        </View>
        {secret ? (
          <Copy>
            {hidden
              ? "This board is private from Firefly. You can change that in the board’s options."
              : "There’s nothing here yet for Firefly to know."}
          </Copy>
        ) : (
          <>
            {lines.map((l, i) => (
              <View key={i} style={{ gap: 18 }}>
                {l.user && mine(l.user)}
                {spoken(l.reply, i, l.care)}
                {l.old && !lines[i + 1]?.old && lines.length > i + 1 && (
                  <Copy center style={{ fontSize: 13.5 }}>
                    Today
                  </Copy>
                )}
              </View>
            ))}
            {busy && waiting && mine(waiting)}
            {busy &&
              (partial ? (
                spoken(partial, -1)
              ) : (
                <View
                  accessibilityLiveRegion="polite"
                  style={{
                    flexDirection: "row",
                    gap: 12,
                    alignItems: "center",
                  }}
                >
                  <Drift distance={4}>
                    <Icon name="spark" size={26} color={p.glow} />
                  </Drift>
                  <Copy>{status}</Copy>
                </View>
              ))}
            {!!voice.notice && <Copy>{voice.notice}</Copy>}
            {!mind && <Models changed={() => refresh((n) => n + 1)} />}
            {!busy && target && last && (
              <Bubble
                label={"Keep my words in " + target.title}
                icon="quill"
                press={() => {
                  if (!nav.save(() => store.write(db, target.id, last))) return;
                  toast("Your words are kept in " + target.title);
                }}
              />
            )}
          </>
        )}
      </ScrollView>
      {!!mind && !secret && (
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            gap: 8,
            paddingHorizontal: 14,
            paddingTop: 8,
            paddingBottom: Math.max(edge.bottom, 10) + 6,
            width: "100%",
            maxWidth: 640,
            alignSelf: "center",
          }}
        >
          <Field
            label="Tell Firefly"
            placeholder="Tell Firefly…"
            value={draft}
            onChangeText={edit}
            multiline
            maxLength={1000}
            style={{ flex: 1, maxHeight: 150 }}
          />
          {busy ? (
            <Round label="Stop" icon="close" press={cancel} />
          ) : draft.trim() ? (
            <Round label="Send" icon="up" solid press={() => talk(draft)} />
          ) : (
            <Round
              label="Speak instead"
              icon="mic"
              press={() => {
                if (!ready("ears"))
                  return sheet.open(() => (
                    <View style={{ gap: 14 }}>
                      <Models
                        only="ears"
                        changed={() => refresh((n) => n + 1)}
                      />
                    </View>
                  ));
                voice.stop();
                deck.pause();
                record(true);
              }}
            />
          )}
        </View>
      )}
    </Page>
  );
}
