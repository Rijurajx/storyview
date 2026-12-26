import { useReading } from "./useReading";
import { playerFor } from "./context";
import type { Subject } from "./dialogue";
import { Models } from "./LocalAI";
import React, {
  useEffect,
  useState,
  useRef,
  createContext,
  useContext,
} from "react";
import {
  AccessibilityInfo,
  Alert,
  Animated,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  Switch,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path, Circle } from "react-native-svg";
import Slider from "@react-native-community/slider";
import { useFonts } from "expo-font";
import { useAudioPlayer, setAudioModeAsync } from "expo-audio";
import { Details } from "./Details";
import { Capture } from "./Capture";
import { OnlineSong, Playback } from "./Playback";
import { chooseMedia } from "./media";
import { BackupPanel } from "./BackupPanel";
import { recordShelf } from "./context";
import { Places } from "./Places";
import { Firefly } from "./Firefly";
import {
  palettes,
  defaults,
  restore,
  volume,
  type Settings,
} from "../../packages/tokens";
import {
  BoardCover,
  Landscape,
  Print,
  Record,
  SamplePhoto,
  Stack,
  Stationery,
  preview,
  sampleCover,
} from "./Materials";
import * as store from "./store";
import { files, open, photo } from "./library";
const Theme = createContext({
  p: palettes.light,
  still: true,
  font: undefined as string | undefined,
});
function Button({
  label,
  action,
  primary = false,
  children,
}: {
  label: string;
  action: () => void;
  primary?: boolean;
  children?: React.ReactNode;
}) {
  const { p, still } = useContext(Theme);
  const scale = useRef(new Animated.Value(1)).current;
  const press = (down: boolean) => {
    if (still) return scale.setValue(1);
    const opts = { toValue: down ? 0.96 : 1, useNativeDriver: true };
    (down
      ? Animated.timing(scale, { ...opts, duration: 85 })
      : Animated.spring(scale, {
          ...opts,
          stiffness: 330,
          damping: 21,
          mass: 0.7,
        })
    ).start();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={action}
      onPressIn={() => press(true)}
      onPressOut={() => press(false)}
    >
      <Animated.View
        style={{
          minHeight: 48,
          minWidth: 48,
          paddingHorizontal: 8,
          justifyContent: "center",
          alignItems: "center",
          transform: [{ scale }],
          borderRadius: 26,
          backgroundColor: primary ? p.accent : "transparent",
        }}
      >
        {children ?? (
          <Text style={{ fontSize: 16, color: primary ? p.paper : p.ink }}>
            {label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}
function Library({ db }: { db: ReturnType<typeof open> }) {
  const [settings, set] = useState(() =>
    restore(
      db.getFirstSync<{ value: string }>("SELECT value FROM prefs WHERE id=1")
        ?.value ?? null,
    ),
  );
  const [systemStill, reduce] = useState(true);
  const [fonts] = useFonts({
    Hand: require("@expo-google-fonts/caveat/500Medium/Caveat_500Medium.ttf"),
    Lora: require("@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf"),
    Italic: require("@expo-google-fonts/lora/400Regular_Italic/Lora_400Regular_Italic.ttf"),
  });
  const system = useColorScheme();
  const dark =
    (settings.theme === "system" ? system : settings.theme) === "dark";
  const p = dark ? palettes.dark : palettes.light;
  const still = systemStill || settings.still;
  const font = fonts ? "Italic" : undefined;
  const river = useAudioPlayer(require("./assets/river.wav"));
  const tap = useAudioPlayer(require("./assets/drop.wav"));
  const [playing, play] = useState(false);
  const [busy, working] = useState(false);
  const [bid, board] = useState(0),
    [mid, memory] = useState(0),
    [pid, print] = useState(0);
  const [panel, show] = useState<
    | ""
    | "settings"
    | "board"
    | "memory"
    | "note"
    | "letter"
    | "song"
    | "link"
    | "attach"
    | "details"
    | "camera"
    | "voice"
    | "firefly"
    | "models"
    | "records"
    | "places"
    | "backup"
    | "online"
  >("");
  const [arranging, arrange] = useState(false);
  const [editing, choose] = useState<store.Part | null>(null);
  const [undo, remember] = useState<{
    memory: number;
    apply: () => void;
  } | null>(null);
  const [text, edit] = useState(""),
    [url, link] = useState("");
  const [, refresh] = React.useReducer((n) => n + 1, 0);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const last = useRef(0);
  const sound = () => {
    if (volume(settings, "effects") && Date.now() - last.current > 320) {
      last.current = Date.now();
      tap
        .seekTo(0)
        .then(() => {
          if (AppState.currentState === "active") tap.play();
        })
        .catch(() => {});
    }
  };
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(reduce);
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      reduce,
    );
    setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
    }).catch(() => {});
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") {
        play(false);
        river.pause();
        tap.pause();
      }
    });
    return () => {
      sub.remove();
      motion.remove();
    };
  }, [river, tap]);
  useEffect(() => {
    river.volume = volume(settings, "ambience");
    tap.volume = volume(settings, "effects");
    river.loop = true;
    if (playing && river.volume) river.play();
    else river.pause();
    if (!tap.volume) tap.pause();
  }, [playing, settings, river, tap]);
  function run(fn: () => void) {
    try {
      fn();
      refresh();
    } catch {
      Alert.alert("Couldn’t save", "Check the available space and try again.");
    }
  }
  function update(change: Partial<Settings>) {
    run(() => {
      const next = { ...settings, ...change };
      db.runSync(
        "INSERT OR REPLACE INTO prefs VALUES(1,?)",
        JSON.stringify(next),
      );
      set(next);
      if (next.muted || !next.river) play(false);
    });
  }
  const boards = db.getAllSync<
    store.Board & {
      cover: string | null;
      illustration: store.Memory["illustration"];
    }
  >(`
 SELECT boards.*,
 (SELECT path FROM parts JOIN memories ON parts.memory=memories.id WHERE memories.board=boards.id AND path IS NOT NULL AND parts.kind='photo' ORDER BY memories.id,position LIMIT 1) AS cover,
 (SELECT illustration FROM memories WHERE board=boards.id AND illustration IS NOT NULL ORDER BY id LIMIT 1) AS illustration
 FROM boards ORDER BY id DESC`);
  const b = boards.find((i) => i.id === bid);
  const memories = db.getAllSync<store.Memory>(
    "SELECT * FROM memories WHERE board=? ORDER BY id",
    bid,
  );
  const m = memories.find((i) => i.id === mid);
  const parts = db.getAllSync<store.Part>(
    "SELECT * FROM parts WHERE memory=? ORDER BY position",
    mid,
  );
  const image = parts.find((i) => i.id === pid);
  const edges = db.getAllSync<{ a: number; b: number }>(
    "SELECT a,b FROM threads WHERE board=?",
    bid,
  );
  const adjacent = (id: number) =>
    edges.some(
      (e) => (e.a === mid && e.b === id) || (e.b === mid && e.a === id),
    );
  function back() {
    if (busy) return true;
    if (!panel && !pid && arranging) {
      arrange(false);
      return true;
    }
    if (panel) show("");
    else if (pid) print(0);
    else if (mid) memory(0);
    else if (bid) board(0);
    else return false;
    return true;
  }
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    const sub = BackHandler.addEventListener("hardwareBackPress", back);
    return () => sub.remove();
  }, [panel, bid, mid, pid, arranging, busy]);
  function form(kind: typeof panel, part?: store.Part) {
    choose(part || null);
    edit(part?.body || "");
    link("");
    show(kind);
  }
  const owner = image || m || b;
  const [detailsId, setDetails] = useState(0);
  const places = db.getAllSync<{ id: number; name: string }>(
    "SELECT id,name FROM places",
  );
  const describe = (item: store.Moment) =>
    [
      item.stamp,
      places.find((place) => place.id === item.place_id)?.name,
      item.lat !== null ? "Position saved" : null,
    ]
      .filter(Boolean)
      .join(" · ");
  function quiet() {
    play(false);
    river.pause();
    tap.pause();
  }
  function metadata(id: number) {
    setDetails(id);
    show("details");
  }
  const selected = parts.find((part) => part.id === detailsId) || m!;

  const target = image ? "parts" : m ? "memories" : "boards";
  function save() {
    if (!text.trim()) return Alert.alert("Write a few words to save.");
    run(() => {
      if (panel === "board") board(store.addBoard(db, text.trim()));
      if (panel === "memory") memory(store.addMemory(db, bid, text.trim()));
      if (panel === "note" || panel === "letter") {
        if (editing) {
          store.revise(db, editing.id, text.trim());
          remember({
            memory: mid,
            apply: () => store.revise(db, editing.id, editing.body!),
          });
        } else if (panel === "letter") store.addLetter(db, mid, text.trim());
        else store.write(db, mid, text.trim());
      }
      if (panel === "song" && owner) {
        try {
          store.setSong(db, target, owner.id, text.trim(), url.trim());
        } catch {
          Alert.alert(
            "Check the song",
            "Use a full HTTPS link without a username or password.",
          );
          return;
        }
      }
      show("");
      sound();
    });
  }
  async function keep(media: store.Media) {
    try {
      const id = await store.attach(db, files, mid, media);
      refresh();
      metadata(id);
      return true;
    } catch {
      Alert.alert(
        "Couldn’t save",
        "Check the available storage or try another format.",
      );
      return false;
    }
  }
  async function pick(fromFiles: boolean) {
    if (busy) return;
    working(true);
    try {
      const items = await chooseMedia(fromFiles);
      let failures = 0,
        first = 0;
      for (const item of items) {
        try {
          const id = await store.attach(db, files, mid, item);
          if (!first) first = id;
        } catch {
          failures++;
        }
      }
      if (first) {
        refresh();
        if (items.length === 1) metadata(first);
        else show("");
      }
      if (failures)
        Alert.alert(
          "Some items were unavailable",
          String(items.length - failures) +
            " saved. Try a standard JPEG, MP4, M4A, MP3 or WAV file.",
        );
    } catch {
      Alert.alert("Picker unavailable", "Choose another file or write a note.");
    } finally {
      working(false);
    }
  }
  const previewVoice = useReading(settings.master, settings.muted);
  useEffect(() => {
    if (panel !== "settings") previewVoice.stop();
  }, [panel]);
  const [subject, setSubject] = useState<Subject | null>(null);
  function talk(to: Subject) {
    quiet();
    setSubject(to);
    show("firefly");
  }
  const tracks = panel === "records" ? recordShelf(db) : [];
  const title = (value: string) => (
    <Text
      accessibilityRole="header"
      style={{ color: p.ink, fontFamily: font, fontSize: 35 }}
    >
      {value}
    </Text>
  );
  const copy = (value: string) => (
    <Text selectable style={{ fontSize: 17, lineHeight: 26, color: p.soft }}>
      {value}
    </Text>
  );
  const row = {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
  } as const;
  const input = {
    color: p.ink,
    borderBottomWidth: 1,
    borderColor: p.soft,
    fontSize: 19,
    minHeight: 52,
    padding: 10,
  };
  const song = owner && (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
      <Record size={image ? 72 : 50} />
      <View style={{ flex: 1 }}>
        <Text style={{ color: p.soft, letterSpacing: 1.4, fontSize: 12 }}>
          {image
            ? "LINKED TO THIS " + image.kind.toUpperCase()
            : m
              ? "MEMORY SONG"
              : "BOARD SONG"}
        </Text>
        {owner.url && (
          <Button
            label={owner.song + " ↗"}
            action={() => {
              quiet();
              show("online");
            }}
          />
        )}
        <View style={row}>
          <Button
            label={owner.url ? "Change song" : "＋ Link song"}
            action={() => {
              edit(owner.song || "");
              link(owner.url || "");
              show("song");
            }}
          />
          {owner.url && (
            <Button
              label="Remove song"
              action={() =>
                Alert.alert("Remove this link?", undefined, [
                  { text: "Cancel" },
                  {
                    text: "Remove",
                    onPress: () =>
                      run(() =>
                        store.setSong(db, target, owner.id, null, null),
                      ),
                  },
                ])
              }
            />
          )}
        </View>
      </View>
    </View>
  );
  return (
    <Theme.Provider value={{ p, still, font }}>
      <SafeAreaView style={{ flex: 1, backgroundColor: p.paper }}>
        <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView
            ref={scroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 22, gap: 18, paddingBottom: 70 }}
          >
            <View style={row}>
              {panel || bid ? (
                <Button label="‹ Back" action={back} />
              ) : (
                <View style={{ ...row, gap: 7 }}>
                  <Svg width={34} height={30}>
                    <Path
                      stroke={p.ink}
                      fill="none"
                      d="M1 19Q9 16 17 19T33 19M1 24Q9 21 17 24T33 24M8 16A9 9 0 0 1 26 16M17 1V5M3 7L6 10M31 7L28 10"
                    />
                  </Svg>
                  <Text
                    style={{
                      fontFamily: fonts ? "Lora" : undefined,
                      fontSize: 22,
                      color: p.ink,
                    }}
                  >
                    Storyview
                  </Text>
                </View>
              )}
              {panel === "" && (
                <Button label="Sound & light" action={() => show("settings")} />
              )}
            </View>
            {panel === "models" ? (
              <>
                {title("On-device AI")}
                <Models p={p} />
              </>
            ) : panel === "records" ? (
              <>
                {title("Songs")}
                {tracks.length === 0 &&
                  copy("Link a song or add music from Files to see it here.")}
                {tracks.map((group, i) => (
                  <View key={i} style={{ gap: 6 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 15,
                      }}
                    >
                      <Record size={70} />
                      <Text
                        style={{
                          fontFamily: font,
                          fontSize: 23,
                          color: p.ink,
                          flex: 1,
                        }}
                      >
                        {group[0].title}
                      </Text>
                    </View>
                    <Button
                      label={"✦ Talk to " + group[0].title}
                      action={() =>
                        talk({
                          kind: "song",
                          name: group[0].title,
                          identity: group[0].url
                            ? playerFor(group[0].url)?.src || group[0].url
                            : "file-" + group[0].part,
                          memories: group.flatMap((item) =>
                            item.memory
                              ? [item.memory]
                              : db
                                  .getAllSync<{ id: number }>(
                                    "SELECT id FROM memories WHERE board=?",
                                    item.board,
                                  )
                                  .map((m) => m.id),
                          ),
                        })
                      }
                    />
                    {group.map((item, j) => (
                      <Button
                        key={j}
                        label={item.description + " ›"}
                        action={() => {
                          quiet();
                          board(item.board);
                          memory(item.memory);
                          print(item.part);
                          show(item.url ? "online" : "");
                        }}
                      />
                    ))}
                  </View>
                ))}
              </>
            ) : panel === "places" ? (
              <>
                {title("Places")}
                <Places
                  talk={(name, ids) =>
                    talk({ kind: "place", name, memories: ids })
                  }
                  db={db}
                  p={p}
                  open={(b, m, a) => {
                    quiet();
                    board(b);
                    memory(m);
                    print(a);
                    show("");
                  }}
                />
              </>
            ) : panel === "backup" ? (
              <>
                {title("Your backup")}
                <BackupPanel db={db} p={p} busy={busy} working={working} />
              </>
            ) : panel === "details" ? (
              <>
                {title("When & where")}
                <Details
                  p={p}
                  db={db}
                  item={selected}
                  close={() => {
                    show("");
                    refresh();
                  }}
                />
              </>
            ) : panel === "online" ? (
              <>
                {title(owner!.song!)}
                <OnlineSong p={p} url={owner!.url!} />
              </>
            ) : panel === "firefly" ? (
              <>
                {title("✦ " + subject!.name)}
                <Firefly
                  p={p}
                  db={db}
                  subject={subject!}
                  master={settings.master}
                  muted={settings.muted}
                  mute={(muted) =>
                    update({ muted, master: settings.master || 65 })
                  }
                  reply={(destination, value) =>
                    run(() => {
                      store.write(db, destination, value);
                      show("");
                    })
                  }
                />
              </>
            ) : panel === "camera" || panel === "voice" ? (
              <>
                {title(panel === "voice" ? "A voice note" : "Through my eyes")}
                {copy("For " + m!.title + " · " + b!.title)}
                <Capture voice={panel === "voice"} p={p} save={keep} />
              </>
            ) : panel === "attach" ? (
              <>
                {title("Add to " + m!.title)}
                {copy(
                  "Only the items you choose are copied here. Your picker may download cloud files. Video and audio files may include metadata.",
                )}
                {busy ? (
                  copy("Saving on this device…")
                ) : (
                  <>
                    <Button
                      label="Photos & videos"
                      primary
                      action={() => pick(false)}
                    />
                    <Button
                      label="Camera · photo or video"
                      action={() => show("camera")}
                    />
                    <Button
                      label="Record a voice note"
                      action={() => show("voice")}
                    />
                    <Button
                      label="Files · photos, videos or music"
                      action={() => pick(true)}
                    />
                    <View style={row}>
                      <Button
                        label="Write a note"
                        action={() => form("note")}
                      />
                      <Button
                        label="Write a letter"
                        action={() => form("letter")}
                      />
                    </View>
                    {song}
                    {copy(
                      "Paste a Spotify, YouTube Music or other HTTPS link. Downloaded songs must be accessible audio files.",
                    )}
                  </>
                )}
              </>
            ) : panel === "settings" ? (
              <>
                {title("Sound & light")}
                <Landscape dark={dark} still={still} />
                <View style={row}>
                  {(["system", "light", "dark"] as const).map((theme) => (
                    <Button
                      key={theme}
                      label={
                        theme === "system"
                          ? "System"
                          : theme === "light"
                            ? "Day"
                            : "Night"
                      }
                      primary={theme === settings.theme}
                      action={() => update({ theme })}
                    />
                  ))}
                </View>
                {(["still", "muted", "river", "taps"] as const).map((k, i) => {
                  const label = [
                    "Still scene",
                    "Mute all",
                    "River ambience",
                    "Water drops",
                  ][i];
                  return (
                    <View key={k} style={row}>
                      {copy(label)}
                      <Switch
                        accessibilityLabel={label}
                        trackColor={{ false: p.soft, true: p.accent }}
                        thumbColor={p.paper}
                        value={settings[k]}
                        onValueChange={(v) => update({ [k]: v })}
                      />
                    </View>
                  );
                })}
                {(["master", "effects", "ambience"] as const).map((k) => (
                  <View key={k}>
                    {copy(k + " · " + settings[k])}
                    <Slider
                      style={{ height: 48 }}
                      accessibilityLabel={k}
                      minimumTrackTintColor={p.accent}
                      maximumTrackTintColor={p.soft}
                      thumbTintColor={p.accent}
                      maximumValue={100}
                      step={1}
                      value={settings[k]}
                      onSlidingComplete={(v) => update({ [k]: v })}
                    />
                  </View>
                ))}
                {copy(
                  "Read replies aloud with an installed offline system voice. Your device’s speech service receives the text only when you ask.",
                )}
                {!settings.muted && settings.master > 0 && (
                  <Button
                    label={
                      previewVoice.active === 0
                        ? "Stop voice preview"
                        : "Preview spoken replies"
                    }
                    action={() => {
                      quiet();
                      void previewVoice.read(
                        0,
                        "What sound would you keep from that afternoon?",
                        "memory",
                        "Tender",
                      );
                    }}
                  />
                )}
                {!!previewVoice.notice && copy(previewVoice.notice)}
                <Button
                  label={
                    settings.muted
                      ? "Unmute & preview"
                      : playing
                        ? "Stop river"
                        : "Preview sound"
                  }
                  primary
                  action={() => {
                    previewVoice.stop();
                    if (playing) {
                      play(false);
                      return;
                    }
                    update({ muted: false });
                    play(settings.river);
                    tap.volume = volume(
                      { ...settings, muted: false },
                      "effects",
                    );
                    if (tap.volume) {
                      tap.seekTo(0).then(() => tap.play());
                    }
                  }}
                />
              </>
            ) : panel === "link" ? (
              <>
                {title("Threads")}
                {memories.length < 2 &&
                  copy("Add another memory to this board to make a thread.")}
                {memories
                  .filter((n) => n.id !== mid)
                  .map((n) => (
                    <Button
                      key={n.id}
                      label={
                        (adjacent(n.id) ? "Unlink " : "Connect to ") + n.title
                      }
                      action={() =>
                        run(() => {
                          store.connect(db, bid, mid, n.id, adjacent(n.id));
                          show("");
                          sound();
                        })
                      }
                    />
                  ))}
              </>
            ) : panel ? (
              <>
                {title(
                  {
                    letter: "A letter",
                    note: "A few words",
                    song: "A song",
                    board: "New board",
                    memory: "New memory",
                  }[panel],
                )}
                <TextInput
                  autoFocus
                  multiline={panel === "note" || panel === "letter"}
                  accessibilityLabel={
                    panel === "letter"
                      ? "Letter"
                      : panel === "note"
                        ? "Note"
                        : "Title"
                  }
                  style={input}
                  placeholderTextColor={p.soft}
                  placeholder={
                    panel === "letter"
                      ? "Dear…"
                      : panel === "note"
                        ? "What stayed with you?"
                        : "Title"
                  }
                  value={text}
                  onChangeText={edit}
                />
                {panel === "song" && (
                  <TextInput
                    style={input}
                    accessibilityLabel="Song URL"
                    placeholderTextColor={p.soft}
                    placeholder="https://"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={url}
                    onChangeText={link}
                  />
                )}
                <Button primary label="Save" action={save} />
              </>
            ) : image ? (
              <>
                {title(m!.title)}
                {image.kind === "photo" ? (
                  <Print
                    full
                    caption="Selected photograph"
                    source={{ uri: photo(image.path!).uri }}
                  />
                ) : (
                  <Playback
                    p={p}
                    part={image}
                    volume={settings.muted ? 0 : settings.master / 100}
                    unmute={() =>
                      update({ muted: false, master: settings.master || 65 })
                    }
                  />
                )}
                {image.caption && copy(image.caption)}
                <Button
                  label={describe(image) || "Add time, place or caption"}
                  action={() => metadata(image.id)}
                />
                {song}
              </>
            ) : m ? (
              <>
                {title(m.title)}
                <Button
                  label={describe(m) || "＋ Date & place"}
                  action={() => metadata(0)}
                />
                <View style={row}>
                  <Button
                    primary
                    label="＋ Add"
                    action={() => {
                      quiet();
                      show("attach");
                    }}
                  />
                  <Button label="Threads" action={() => show("link")} />
                  <Button
                    label="✦ Firefly"
                    action={() => {
                      talk({ kind: "memory", name: m.title, memories: [m.id] });
                    }}
                  />
                </View>
                {m.song && song}
                <SamplePhoto kind={m.illustration} />
                {parts.map((part, i) => (
                  <View key={part.id}>
                    {part.path ? (
                      <Button
                        label={"Open " + part.kind + " " + part.id}
                        action={() => {
                          quiet();
                          print(part.id);
                        }}
                      >
                        {part.kind === "photo" ? (
                          <Print source={{ uri: photo(part.path).uri }} />
                        ) : (
                          <View
                            style={{
                              ...row,
                              width: "100%",
                              paddingVertical: 10,
                              borderBottomColor: p.soft,
                              borderBottomWidth: 1,
                            }}
                          >
                            {part.kind === "audio" ? (
                              <Record />
                            ) : (
                              <Text style={{ color: p.ink, fontSize: 24 }}>
                                ▶
                              </Text>
                            )}
                            <Text
                              style={{
                                color: p.ink,
                                fontFamily: font,
                                fontSize: 20,
                                flex: 1,
                                paddingLeft: 16,
                              }}
                            >
                              {part.caption ||
                                (
                                  {
                                    video: "Video",
                                    voice: "Voice note",
                                    audio: "Local song",
                                  } as Record<string, string>
                                )[part.kind]}
                            </Text>
                          </View>
                        )}
                      </Button>
                    ) : part.kind === "letter" ? (
                      <Stationery loaded={fonts} body={part.body || ""} />
                    ) : (
                      <Text
                        selectable
                        style={{ fontFamily: font, color: p.ink, fontSize: 23 }}
                      >
                        {part.body}
                      </Text>
                    )}
                    {describe(part) ? copy(describe(part)) : null}
                    {arranging && (
                      <View style={row}>
                        <Button
                          label="Details"
                          action={() => metadata(part.id)}
                        />
                        <Button
                          label="Remove"
                          action={() =>
                            Alert.alert(
                              "Remove this " + part.kind + "?",
                              "This permanently removes its Storyview copy and any attached link. Your original stays in its library.",
                              [
                                { text: "Cancel" },
                                {
                                  text: "Remove",
                                  style: "destructive",
                                  onPress: () =>
                                    run(() => {
                                      remember(null);
                                      store.removePart(db, files, part.id);
                                    }),
                                },
                              ],
                            )
                          }
                        />
                      </View>
                    )}
                    {arranging && (
                      <View style={row}>
                        {!part.path && (
                          <Button
                            label={
                              part.kind === "letter"
                                ? "Edit letter"
                                : "Edit note"
                            }
                            action={() =>
                              form(
                                part.kind === "letter" ? "letter" : "note",
                                part,
                              )
                            }
                          />
                        )}
                        {[-1, 1].map((delta) => {
                          const neighbor = parts[i + delta];
                          return (
                            neighbor && (
                              <Button
                                key={delta}
                                label={delta < 0 ? "Move up" : "Move down"}
                                action={() =>
                                  run(() => {
                                    store.swap(db, part, neighbor);
                                    remember({
                                      memory: mid,
                                      apply: () =>
                                        store.swap(
                                          db,
                                          {
                                            ...part,
                                            position: neighbor.position,
                                          },
                                          {
                                            ...neighbor,
                                            position: part.position,
                                          },
                                        ),
                                    });
                                  })
                                }
                              />
                            )
                          );
                        })}
                      </View>
                    )}
                  </View>
                ))}
                {undo?.memory === mid && (
                  <Button
                    label="Undo last edit or move"
                    action={() =>
                      run(() => {
                        undo.apply();
                        remember(null);
                      })
                    }
                  />
                )}
                {parts.length > 0 && (
                  <Button
                    label={arranging ? "Done arranging" : "Edit & arrange"}
                    action={() => arrange(!arranging)}
                  />
                )}
                {memories
                  .filter((n) => adjacent(n.id))
                  .map((n) => (
                    <Button
                      key={n.id}
                      label={"↝ " + n.title}
                      action={() => {
                        arrange(false);
                        memory(n.id);
                      }}
                    />
                  ))}
              </>
            ) : b ? (
              <>
                {title(b.title)}
                {song}
                {memories.map((n, i) => {
                  const cover = db.getFirstSync<store.Part>(
                    "SELECT * FROM parts WHERE memory=? AND (kind='photo' OR path IS NULL) ORDER BY path IS NULL,position LIMIT 1",
                    n.id,
                  );
                  const connected = edges.filter((e) => e.a === n.id);
                  return (
                    <View key={n.id}>
                      <Button
                        label={n.title}
                        action={() => {
                          arrange(false);
                          memory(n.id);
                        }}
                      >
                        <Stack
                          loaded={fonts}
                          item={n}
                          reverse={!!(i % 2)}
                          cover={cover}
                          record={!!cover?.song || !!n.song}
                        />
                      </Button>
                      {connected.map((e) => (
                        <Button
                          key={e.b}
                          action={() => memory(e.b)}
                          label={
                            "Connected to " +
                            memories.find((v) => v.id === e.b)?.title
                          }
                        >
                          <View style={row}>
                            <Svg width={75} height={52}>
                              <Path
                                d="M12 4C12 36 60 12 60 48"
                                stroke={p.soft}
                                fill="none"
                              />
                              <Circle cx={12} cy={4} r={4} fill="#F7B958" />
                              <Circle cx={60} cy={48} r={4} fill="#F7B958" />
                            </Svg>
                            {copy(memories.find((v) => v.id === e.b)!.title)}
                          </View>
                        </Button>
                      ))}
                    </View>
                  );
                })}
                <Button
                  primary
                  label="＋ Add memory"
                  action={() => form("memory")}
                />
              </>
            ) : (
              <>
                {title("My boards")}
                <Landscape dark={dark} still={still} />
                {boards.map((n) => (
                  <Button key={n.id} label={n.title} action={() => board(n.id)}>
                    <BoardCover
                      title={n.title}
                      source={preview(n.cover, n.illustration)}
                      ink={p.ink}
                      font={font}
                    />
                  </Button>
                ))}
                <Button
                  primary
                  label="＋ New board"
                  action={() => form("board")}
                />
                <Button
                  label="Copy sample · By the river"
                  action={() => run(() => board(store.demoCopy(db)))}
                >
                  <BoardCover
                    title="Copy sample · By the river"
                    source={sampleCover}
                    ink={p.ink}
                    font={font}
                  />
                </Button>
                <View style={row}>
                  <Button label="Places" action={() => show("places")} />
                  <Button label="Songs" action={() => show("records")} />
                </View>
                <Button label="On-device AI" action={() => show("models")} />
                <Button
                  label="Backup & restore"
                  action={() => {
                    quiet();
                    show("backup");
                  }}
                />
                {copy(
                  "Saved on this device. Without a backup, uninstalling or losing your device can erase your memories.",
                )}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Theme.Provider>
  );
}
export default function App() {
  const [db] = useState(() => {
    try {
      return open();
    } catch {
      return null;
    }
  });
  return (
    <SafeAreaProvider>
      {db ? (
        <Library db={db} />
      ) : (
        <SafeAreaView
          style={{ backgroundColor: "white", flex: 1, padding: 24 }}
        >
          <Text style={{ color: "black" }}>
            Couldn’t open your boards. Check storage and restart. Keep the app
            installed to protect your data.
          </Text>
        </SafeAreaView>
      )}
    </SafeAreaProvider>
  );
}
