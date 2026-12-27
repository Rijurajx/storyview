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
import {
  Models,
  mindReady,
  ready,
  useJob,
  type Job,
  type Pack,
} from "./LocalAI";
import { deck } from "./deck";
import { Talk } from "./Talk";
import { canSay, hearsBangla, voice as mouth } from "./voice";
import { prepare, think } from "./mind";
import { Page, useHere, useNav } from "./nav";
import { canRead, readAll, transcribe } from "./understand";
import { useReading } from "./useReading";
import { inBangla, isBangla, noBangla, startBangla } from "./bangla";
import {
  careFor,
  givesUp,
  inDanger,
  moods,
  preferredMood,
  respond,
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
  const [talking, talkAloud] = useState(false);
  const [waiting, wait] = useState<string | null>(null);
  const [partial, stream] = useState("");
  const [tick, refresh] = useState(0);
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
  const said = useRef<Exchange[]>(
    [
      ...first.past.slice(-4),
      ...(first.line ? [{ user: null, reply: first.line }] : []),
    ]
      // Old answers that gave up would only teach it to give up again.
      .filter((t) => !givesUp(t.reply))
      .map((t) => ({ user: t.user, reply: t.reply })),
  );
  const mind = mindReady();
  // Not on every letter typed.
  const known = useMemo(() => know.open(db), [tick, active]);
  const scope = known
    .filter((m) =>
      subject.kind === "all"
        ? true
        : subject.kind === "board"
          ? m.board === subject.id
          : subject.memories.includes(m.id),
    )
    .map((m) => m.id);
  // The names of what is kept help tell a question about them from any other.
  const names = [
    ...new Set(known.flatMap((m) => [m.title, m.boardTitle, m.place ?? ""])),
  ].filter(Boolean);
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
  async function answer(
    message: string,
    job: Job,
    // Hears each part of the reply as soon as it has passed the check.
    part: (text: string) => void = stream,
  ) {
    const reply = await respond({
      message,
      said: said.current,
      mood,
      names,
      anywhere: subject.kind === "all",
      full: mind !== "light",
      bangla: mind === "wide",
      notes: (words) =>
        know.notes(
          db,
          subject,
          words,
          Date.now(),
          mind === "light" ? 1400 : 2200,
        ),
      closest: (words, told) => know.closest(db, subject, words, told),
      think: (prompt, temperature, check) =>
        think(job, prompt, temperature, (raw) => {
          // Only whole sentences that pass the check are ever shown.
          if (live.current) part(check(raw));
        }),
    });
    said.current = [...said.current, { user: message, reply }];
    return reply;
  }
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    setFresh(
      know.unread(db, scope).filter((x) => mind && canRead(x.kind)).length,
    );
  }, [known, status === ""]);
  const look = () =>
    void run(
      async (job) => void (await readAll(db, job, scope, 6)),
      "Try again, or close other apps to free some memory.",
    ).finally(() => live.current && void getReady());
  // Opens the model and reads what was said, while they read or type.
  const getReady = () =>
    prepare(
      mind === "wide" && inBangla({ message: draft || "a", said: said.current })
        ? startBangla({ said: said.current, mood })
        : null,
    );
  function talk(message: string | null) {
    const text = message?.trim() || null;
    if (message !== null && !text) return;
    voice.stop();
    if (text && inDanger(text)) {
      // Answered by people's words, and never kept or brought up again.
      setLines((l) => [...l, { user: text, reply: careFor(text), care: true }]);
      edit("");
      return end();
    }
    wait(text);
    stream("");
    end();
    void run(async (job) => {
      // Beside a memory, it looks at that first. Anywhere else it answers at
      // once, and offers to look at what is new.
      if (subject.kind === "memory" && know.unread(db, scope).length)
        await readAll(db, job, scope, text ? 1 : 2);
      // Its first words come straight from what was kept, never made up.
      const reply = text
        ? await answer(text, job)
        : know.opening(db, subject, Date.now());
      if (!text) said.current = [...said.current, { user: null, reply }];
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
        void getReady();
      },
    );
  }
  // One spoken turn. The words are kept like typed ones.
  async function spokenTurn(text: string, part: (text: string) => void) {
    let reply: string | null = null;
    await run(async (job) => {
      reply = await answer(text, job, part);
      know.say(db, key, text, reply, Date.now());
      if (live.current) setLines((l) => [...l, { user: text, reply: reply! }]);
    }, "Try again, or close other apps to free some memory.");
    return reply;
  }
  // What a spoken conversation needs: a voice, and ears for one language.
  const missing = (): Pack[] => [
    ...(canSay() ? [] : (["voice"] as const)),
    ...(hearsBangla() || ready("ears") ? [] : (["bangla", "ears"] as const)),
  ];
  function startTalking() {
    if (missing().length)
      return sheet.open(() => (
        <View style={{ gap: 14 }}>
          <Title size={26}>Talk out loud</Title>
          <Copy>
            Firefly listens, answers in its own voice, and waits for you again.
            It all happens on this phone. For that it needs a voice, and ears
            for Bengali or for other languages.
          </Copy>
          <Models only={missing()} changed={() => refresh((n) => n + 1)} />
        </View>
      ));
    voice.stop();
    deck.pause();
    talkAloud(true);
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
  // Again once it is clear that they are writing Bengali.
  const typing = draft.trim() ? (isBangla(draft) ? "bangla" : "yes") : "";
  useEffect(() => {
    if (mind && !secret && active && !talking && !recording && !status)
      void getReady();
  }, [typing]);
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
                nav.save(() => saveMood(db, subject, m));
              }}
            />
          ))}
        </Row>
        <View>
          <Way
            icon="spark"
            label="What Firefly knows here"
            detail="The pages it looks at before it answers"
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
  if (talking)
    return (
      <Talk
        db={db}
        mood={mood}
        // Asking to talk out loud is asking for sound, even while the river is
        // silenced. The phone’s own volume and silent switch still count.
        volume={Math.min(1, Math.max(0.3, settings.master / 100))}
        said={() => said.current}
        turn={spokenTurn}
        stop={cancel}
        care={(text) => {
          const reply = careFor(text);
          setLines((l) => [...l, { user: text, reply, care: true }]);
          return reply;
        }}
        close={() => {
          talkAloud(false);
          end(false);
        }}
      />
    );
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
              const words = await transcribe(
                media.source,
                job,
                /[\u0980-\u09ff]/.test(said.current.at(-1)?.reply ?? ""),
              );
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
          <Row>
            <Bubble
              label={voice.active === i ? "Stop" : "Listen"}
              icon={voice.active === i ? "pause" : "play"}
              inner={{ alignSelf: "flex-start", marginLeft: 22 }}
              press={() => {
                deck.pause();
                void voice.read(i, text, subject.kind, mood);
              }}
            />
            {text === noBangla && !ready("wide") && (
              <Bubble
                kind="solid"
                label="Add Bengali"
                press={() =>
                  sheet.open(() => (
                    <Models
                      only={["wide"]}
                      changed={() => refresh((n) => n + 1)}
                    />
                  ))
                }
              />
            )}
          </Row>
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
            {!busy && fresh > 0 && (
              <Bubble
                label={`Look at what’s new · ${fresh}`}
                hint="Firefly looks at photos, videos and recordings it hasn’t seen yet"
                icon="spark"
                press={look}
              />
            )}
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
            <>
              <Round
                label="Write by speaking"
                icon="mic"
                press={() => {
                  if (!ready("ears") && !hearsBangla())
                    return sheet.open(() => (
                      <View style={{ gap: 14 }}>
                        <Models
                          only={["ears", "bangla"]}
                          changed={() => refresh((n) => n + 1)}
                        />
                      </View>
                    ));
                  voice.stop();
                  deck.pause();
                  record(true);
                }}
              />
              {!!mouth && (
                <Round
                  label="Talk out loud with Firefly"
                  icon="wave"
                  solid
                  press={startTalking}
                />
              )}
            </>
          )}
        </View>
      )}
    </Page>
  );
}
