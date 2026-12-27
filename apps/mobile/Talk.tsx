import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Easing,
  Linking,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useKeepAwake } from "expo-keep-awake";
import { requestRecordingPermissionsAsync } from "expo-audio";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bubble, Chip, Copy, Row, Title, sheet, useLook } from "./kit";
import { Icon } from "./icons";
import { Models, mindReady, model, ready, type Pack } from "./LocalAI";
import { Page, useGuard, useHere } from "./nav";
import { heardWords } from "./hearing";
import { awake, settings as sampling } from "./mind";
import { feeling, pieces } from "./saying";
import { holdVoice, roomy, voice } from "./voice";
import { promptBangla } from "./bangla";
import { forGemma, inDanger, type Exchange, type Mood } from "./dialogue";
import type { DB } from "./store";

// A conversation out loud. It listens, thinks, answers and listens again until
// someone ends it. No sound is saved, and none leaves the phone.
type Stage =
  | "waking"
  | "listening"
  | "understanding"
  | "thinking"
  | "speaking"
  | "resting";
const says: Record<Stage, [string, string]> = {
  waking: ["Waking up…", "Firefly is waking up"],
  listening: ["I’m listening", "Tap when you’ve finished speaking"],
  understanding: ["Taking that in…", "Tap to start again"],
  thinking: ["Thinking…", "Tap to start again"],
  speaking: ["Tap to interrupt", "Tap to interrupt and speak"],
  resting: ["Tap when you’d like to talk", "Tap to talk"],
};
const tongues = {
  bangla: { label: "বাংলা + English", code: "bn", pack: "bangla" },
  english: { label: "English", code: "en", pack: "ears" },
  any: { label: "Other", code: "auto", pack: "ears" },
} as const;
type Tongue = keyof typeof tongues;
function savedTongue(db: DB): Tongue {
  let t: string | undefined;
  try {
    t = db.getAllSync<{ value: string }>(
      "SELECT value FROM prefs WHERE id=3",
    )[0]?.value;
  } catch {}
  if (t && t in tongues && ready(tongues[t as Tongue].pack)) return t as Tongue;
  return ready("bangla") ? "bangla" : "english";
}

export function Talk({
  db,
  mood,
  volume,
  said,
  turn,
  care,
  stop,
  close,
}: {
  db: DB;
  mood: Mood;
  volume: number;
  said: () => Exchange[];
  turn: (text: string, part: (text: string) => void) => Promise<string | null>;
  care: (text: string) => string;
  stop: () => void;
  close: () => void;
}) {
  useKeepAwake();
  const { p, fonts, still } = useLook();
  const { active } = useHere();
  const edge = useSafeAreaInsets();
  const mouth = voice!;
  const [stage, setStage] = useState<Stage>("waking");
  const [tongue, setTongue] = useState<Tongue>(() => savedTongue(db));
  const [heard, setHeard] = useState("");
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const [caring, setCaring] = useState(false);
  // Everything still running belongs to one turn. A newer turn silences it.
  const now = useRef(0);
  const speaking = useRef(false);
  const chosen = useRef(tongue);
  chosen.current = tongue;
  const level = useRef(new Animated.Value(0)).current;
  const ring = useRef(new Animated.Value(0)).current;

  const quiet = () => {
    void mouth.stopListening().catch(() => {});
    void mouth.stopUnderstanding().catch(() => {});
    void mouth.hush().catch(() => {});
  };
  function rest(why = "") {
    now.current++;
    quiet();
    stop();
    setNote(why);
    setStage("resting");
  }
  async function understood(live: () => boolean) {
    const { code, pack } = tongues[chosen.current];
    if (!(await mouth.openEars(model(pack).uri))) throw Error("Ears");
    const text = live() ? await mouth.understand(code) : "";
    if (!roomy()) void mouth.closeEars().catch(() => {});
    return heardWords(text) ?? "";
  }
  // Says a reply, starting before all of it is thought of. Answers whether
  // someone spoke over it, in which case their words are already waiting.
  async function answerAloud(text: string, live: () => boolean) {
    let spoken = "";
    let interrupted = false;
    let over: Promise<number> | null = null;
    let line: Promise<string> = Promise.resolve("done");
    const speak = (words: string) => {
      if (!words.trim() || !live()) return;
      over ??= mouth.listen(true).catch(() => 0);
      line = line.then(async (before) => {
        if (before !== "done" || !live()) return before;
        setStage("speaking");
        speaking.current = true;
        return mouth.say(pieces(words), feeling(words, mood), volume);
      });
    };
    const sub = mouth.addListener("interrupted", () => {
      interrupted = true;
      stop();
    });
    try {
      let whole: string | null;
      if (inDanger(text)) {
        whole = care(text);
        setCaring(true);
      } else {
        setStage("thinking");
        whole = await turn(text, (part) => {
          if (!live()) return;
          setReply(part);
          // The first sentence is said while the rest is still on its way.
          if (!spoken && part.length > 18) speak((spoken = part));
        });
      }
      if (!live()) return false;
      if (whole === null && !interrupted) {
        rest();
        return false;
      }
      if (whole !== null && !interrupted) {
        setReply(whole);
        if (whole.startsWith(spoken)) speak(whole.slice(spoken.length));
        else {
          // It thought better of its first sentence.
          await mouth.hush().catch(() => {});
          await line;
          line = Promise.resolve("done");
          speak(whole);
        }
      }
      const result = await line;
      speaking.current = false;
      if (!live()) return false;
      if (interrupted) return (await (over ?? 0)) > 0;
      if (result === "silent")
        setNote("Your phone is silent. Turn the volume up to hear Firefly.");
      if (result === "failed")
        setNote("Firefly’s voice didn’t start this time.");
      return false;
    } finally {
      sub.remove();
      speaking.current = false;
      if (!interrupted) await mouth.stopListening().catch(() => {});
    }
  }
  async function converse() {
    const mine = ++now.current;
    const live = () => now.current === mine;
    let waiting = false;
    let silent = 0;
    try {
      while (live()) {
        if (!waiting) {
          setStage("listening");
          const seconds = await mouth.listen(false);
          if (!live()) return;
          if (!seconds) {
            // Nobody has spoken for a while. The microphone goes off.
            if (++silent > 1) return rest();
            continue;
          }
        }
        waiting = false;
        silent = 0;
        setNote("");
        setStage("understanding");
        const text = await understood(live);
        if (!live()) return;
        if (!text) {
          setNote("I didn’t catch that. Say it once more?");
          continue;
        }
        setHeard(text);
        setReply("");
        setCaring(false);
        waiting = await answerAloud(text, live);
        // After words like these, nothing should hurry anyone.
        if (live() && inDanger(text)) return rest();
      }
    } catch {
      if (live())
        rest("Something got in the way. Close other apps to free some memory.");
    }
  }
  function touch() {
    if (stage === "waking") return;
    if (stage === "listening") return void mouth.finish().catch(() => {});
    quiet();
    stop();
    setNote("");
    // A moment for the last turn to let go of the model.
    now.current++;
    setTimeout(() => void converse(), 120);
  }
  function choose(next: Tongue) {
    const { pack } = tongues[next];
    if (!ready(pack))
      return sheet.open(() => (
        <Models only={[pack as Pack]} changed={() => choose(next)} />
      ));
    sheet.close();
    setTongue(next);
    chosen.current = next;
    try {
      db.runSync("INSERT OR REPLACE INTO prefs VALUES(3,?)", next);
    } catch {}
  }

  useEffect(() => {
    let gone = false;
    const hold = holdVoice();
    const leave = AppState.addEventListener("change", (s) => {
      if (s === "background") rest();
    });
    const loud = mouth.addListener("level", (e) => {
      if (still) return;
      Animated.timing(level, {
        toValue: Math.min(1, e.level * (e.mine ? 5 : 9)),
        duration: 90,
        useNativeDriver: true,
      }).start();
    });
    void (async () => {
      const mic = await requestRecordingPermissionsAsync().catch(() => null);
      if (gone) return;
      if (!mic?.granted) {
        setStage("resting");
        return setNote(
          "Firefly needs the microphone to hear you. You can allow it in your phone’s settings.",
        );
      }
      // The voice, the ears and the mind wake together, and the mind reads its
      // first page now, so the first answer isn’t the slowest one.
      const mind = mindReady();
      const [opened] = await Promise.all([
        hold.opened,
        mouth
          .openEars(model(tongues[chosen.current].pack).uri)
          .catch(() => false),
        mind
          ? awake({ check() {}, status() {} }, false, async (ctx) =>
              mind === "wide" && chosen.current === "bangla"
                ? void (await ctx.completion({
                    ...sampling,
                    n_predict: 1,
                    prompt: forGemma(
                      promptBangla({ said: said(), message: "হুম", mood }),
                    ),
                  }))
                : undefined,
            ).catch(() => {})
          : null,
      ]);
      if (gone) return;
      if (!opened)
        return rest(
          "Firefly’s voice didn’t start. Close other apps to free some memory, then tap to try again.",
        );
      void converse();
    })();
    return () => {
      gone = true;
      now.current++;
      quiet();
      stop();
      leave.remove();
      loud.remove();
      hold.release();
      void mouth.closeEars().catch(() => {});
    };
  }, []);
  useEffect(() => {
    if (!active) rest();
  }, [active]);
  useGuard(() => {
    close();
    return true;
  });
  // Slow rings on water while it listens, quicker ones while it thinks.
  useEffect(() => {
    ring.setValue(0);
    if (stage !== "listening" && stage !== "speaking") level.setValue(0);
    if (still || stage === "resting") return;
    const loop = Animated.loop(
      Animated.timing(ring, {
        toValue: 1,
        duration:
          stage === "thinking" || stage === "understanding" ? 1500 : 3200,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [stage, still]);

  const awakeNow = stage !== "resting";
  const circle = (size: number, color: string, style: object) => (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
  const swell = (most: number) => ({
    transform: [
      {
        scale: level.interpolate({
          inputRange: [0, 1],
          outputRange: [1, most],
        }),
      },
    ],
  });
  return (
    <Page scroll={false}>
      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: 640,
          alignSelf: "center",
          paddingHorizontal: 22,
          paddingBottom: Math.max(edge.bottom, 10) + 12,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={says[stage][1]}
          onPress={touch}
          style={{
            height: heard || reply ? 224 : 290,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {awakeNow &&
            circle(190, p.glow, {
              opacity: ring.interpolate({
                inputRange: [0, 1],
                outputRange: [still ? 0 : 0.22, 0],
              }),
              transform: [
                {
                  scale: ring.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.8, 1.45],
                  }),
                },
              ],
            })}
          {circle(176, p.wash, swell(1.32))}
          {circle(136, p.glow, {
            opacity: awakeNow ? 0.32 : 0.12,
            ...swell(1.24),
          })}
          {circle(98, p.glow, {
            opacity: awakeNow ? 0.95 : 0.4,
            ...swell(1.12),
          })}
          <Icon
            name={
              stage === "listening"
                ? "mic"
                : stage === "speaking"
                  ? "wave"
                  : "spark"
            }
            size={38}
            color="#18372C"
          />
        </Pressable>
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: p.soft, fontSize: 16, textAlign: "center" }}
        >
          {says[stage][0]}
        </Text>
        <ScrollView
          style={{ flex: 1, marginTop: 14 }}
          contentContainerStyle={{ gap: 14, paddingBottom: 16 }}
        >
          {!!heard && (
            <Text
              accessibilityLabel={"You: " + heard}
              style={{
                color: p.soft,
                fontSize: 16.5,
                lineHeight: 25,
                textAlign: "center",
              }}
            >
              {heard}
            </Text>
          )}
          {!!reply && (
            <Text
              accessibilityLabel={"Firefly: " + reply}
              style={{
                color: p.ink,
                fontSize: 21,
                lineHeight: 33,
                textAlign: "center",
                fontFamily: fonts ? "Italic" : undefined,
              }}
            >
              {reply}
            </Text>
          )}
          {!heard && !reply && (
            <Title size={24} style={{ textAlign: "center" }}>
              Say anything
            </Title>
          )}
        </ScrollView>
        <View style={{ gap: 12, alignItems: "center", paddingTop: 12 }}>
          {caring && (
            <Bubble
              kind="solid"
              label="Find someone to talk to"
              hint="Opens findahelpline.com in your browser"
              press={() =>
                void Linking.openURL("https://findahelpline.com").catch(
                  () => {},
                )
              }
            />
          )}
          {!!note && <Copy center>{note}</Copy>}
          <Row>
            {(Object.keys(tongues) as Tongue[]).map((t) => (
              <Chip
                key={t}
                label={tongues[t].label}
                on={t === tongue}
                press={() => choose(t)}
              />
            ))}
          </Row>
          <Bubble kind="solid" icon="close" label="End" press={close} />
          <Copy center style={{ fontSize: 13.5 }}>
            Firefly is an AI, and its voice is made on this phone. No sound is
            saved.
          </Copy>
        </View>
      </View>
    </Page>
  );
}
