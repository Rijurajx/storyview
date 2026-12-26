import React, {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  AccessibilityInfo,
  AppState,
  BackHandler,
  StatusBar,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useAudioPlayer } from "expo-audio";
import { useFonts } from "expo-font";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import * as SplashScreen from "expo-splash-screen";
import {
  palettes,
  restore,
  volume,
  type Settings as Values,
} from "../../packages/tokens";
import { BackupPanel } from "./BackupPanel";
import { Firefly } from "./Firefly";
import { deck, restAudio, trackOf, useDeck } from "./deck";
import { wonder } from "./knowledge";
import { Copy, Overlays, Theme, Title, sheet, toast, type Look } from "./kit";
import { open } from "./library";
import { NavContext, Page, Stage, TabBar, type Travel } from "./nav";
import {
  below,
  browsing,
  canLeave,
  start,
  top,
  travel,
  type Route,
  type Target,
} from "./route";
import * as store from "./store";
import { invitation } from "./visits";
import { reach, sync } from "./invitations";
import { addSheet } from "./screens/Add";
import { Arrival } from "./screens/Arrival";
import { Board, tableView } from "./screens/Board";
import { Boards, copySample, newBoard, wander } from "./screens/Boards";
import { Details } from "./screens/Details";
import { CapturePage, Held, Media } from "./screens/Media";
import { FireflyModels } from "./screens/FireflyModels";
import { Music } from "./screens/Music";
import { MiniPlayer, Playing } from "./screens/Playing";
import { levels } from "./screens/sound";
import { Memory } from "./screens/Memory";
import { Moments } from "./screens/Moments";
import { PlacePage, Places } from "./screens/Places";
import { Settings, settingsChange } from "./screens/Settings";
import { Songs } from "./screens/Songs";
import { VisitPage } from "./screens/Visit";
import { Welcome } from "./screens/Welcome";
import { SongPage, Write } from "./screens/Write";
import { Years } from "./screens/Years";

void SplashScreen.preventAutoHideAsync().catch(() => {});
type Base = ReturnType<typeof open>;

function Library({ db }: { db: Base }) {
  const [settings, set] = useState(() =>
    restore(
      db.getFirstSync<{ value: string }>("SELECT value FROM prefs WHERE id=1")
        ?.value ?? null,
    ),
  );
  const [systemStill, reduce] = useState(false);
  const [loaded, failed] = useFonts({
    Hand: require("@expo-google-fonts/caveat/500Medium/Caveat_500Medium.ttf"),
    Lora: require("@expo-google-fonts/lora/400Regular/Lora_400Regular.ttf"),
    Italic: require("@expo-google-fonts/lora/400Regular_Italic/Lora_400Regular_Italic.ttf"),
  });
  const system = useColorScheme();
  const dark =
    (settings.theme === "system" ? system : settings.theme) === "dark";
  const p = dark ? palettes.dark : palettes.light;
  const still = systemStill || settings.still;
  const river = useAudioPlayer(require("./assets/river.wav"));
  const drop = useAudioPlayer(require("./assets/drop.wav"));
  const [playing, play] = useState(false);
  const mini = useDeck((s) => !!trackOf(s)?.path);
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [nav, move] = useReducer(travel, undefined, start);
  const [arriving, arrive] = useState(true);
  const [welcoming, welcome] = useState(
    () =>
      !settings.welcomed &&
      !db.getAllSync("SELECT 1 FROM boards LIMIT 1").length,
  );
  const working = useRef(false);
  const guards = useRef(new Map<number, () => boolean>());
  const now = useRef({ nav, settings });
  now.current = { nav, settings };

  const last = useRef(0);
  const feel = useCallback<Look["feel"]>(
    (kind = "tap") => {
      const { settings } = now.current;
      if (settings.touch)
        void (
          kind === "tap"
            ? Haptics.selectionAsync()
            : Haptics.impactAsync(
                kind === "lift"
                  ? Haptics.ImpactFeedbackStyle.Medium
                  : Haptics.ImpactFeedbackStyle.Soft,
              )
        ).catch(() => {});
      if (volume(settings, "effects") && Date.now() - last.current > 320) {
        last.current = Date.now();
        drop
          .seekTo(0)
          .then(() => {
            if (AppState.currentState === "active") drop.play();
          })
          .catch(() => {});
      }
    },
    [drop],
  );
  const quiet = useCallback(() => {
    play(false);
    river.pause();
    drop.pause();
  }, [river, drop]);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(reduce);
    const motion = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      reduce,
    );
    void restAudio();
    void sync(db).catch(() => {});
    void reach(now.current.settings.reach);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") quiet();
      // An invitation may have come due while the app was away.
      else {
        void reach(now.current.settings.reach);
        refresh();
      }
    });
    return () => {
      sub.remove();
      motion.remove();
    };
  }, [db, quiet]);
  useEffect(() => {
    river.volume = volume(settings, "ambience");
    drop.volume = volume(settings, "effects");
    river.loop = true;
    if (playing && river.volume) river.play();
    else river.pause();
    if (!drop.volume) drop.pause();
    Object.assign(levels, settings);
    deck.volume(settings.muted ? 0 : settings.master / 100);
    if (playing && river.volume) deck.pause();
  }, [playing, settings, river, drop]);

  const save = useCallback((action: () => void) => {
    try {
      action();
      refresh();
      return true;
    } catch {
      toast("That didn’t save. Check the free space and try again.");
      return false;
    }
  }, []);
  const change = useCallback(
    (patch: Partial<Values>) => {
      const next = { ...now.current.settings, ...patch };
      now.current.settings = next;
      set(next);
      save(() =>
        db.runSync(
          "INSERT OR REPLACE INTO prefs VALUES(1,?)",
          JSON.stringify(next),
        ),
      );
      if (next.muted || !next.river) play(false);
    },
    [db, save],
  );
  settingsChange.run = change;
  tableView.set = (table) => change({ table });

  const actions = useMemo<Travel>(() => {
    const exists = (route: Route) => {
      const has = (table: string, id: number) =>
        db.getAllSync(`SELECT 1 FROM ${table} WHERE id=?`, id).length > 0;
      switch (route.name) {
        case "board":
          return has("boards", route.params.id);
        case "memory":
          return has("memories", route.params.id);
        case "place":
          return has("places", route.params.id);
        case "visit":
          return has("places", route.params.place);
        case "years":
          return !route.params.place || has("places", route.params.place);
        case "media":
          return (
            has("memories", route.params.memory) &&
            db.getAllSync(
              "SELECT 1 FROM parts WHERE memory=? AND path IS NOT NULL",
              route.params.memory,
            ).length > 0
          );
        case "write":
        case "capture":
          return has("memories", route.params.memory);
        case "music":
          return route.params.link
            ? has(route.params.link.table, route.params.link.id)
            : has("memories", route.params.memory!);
        case "firefly": {
          const { kind, id } = route.params.subject;
          return kind === "memory"
            ? has("memories", id!)
            : kind === "board"
              ? has("boards", id!)
              : true;
        }
        case "details":
        case "song":
          return has(route.params.table, route.params.id);
        default:
          return true;
      }
    };
    return {
      db,
      go: (name, params) =>
        move({ type: "push", to: { name, params } as unknown as Target }),
      swap: (name, params, side) =>
        move({
          type: "replace",
          to: { name, params } as unknown as Target,
          side,
        }),
      back: () => {
        if (working.current) return;
        const key = top(now.current.nav).key;
        if (guards.current.get(key)?.()) return;
        quiet();
        move({ type: "back" });
      },
      guard: (key, ask) => {
        if (ask) guards.current.set(key, ask);
        else guards.current.delete(key);
      },
      tab: (tab) => {
        quiet();
        move({ type: "tab", tab });
      },
      save,
      refresh,
      prune: () => {
        move({ type: "prune", keep: exists });
        const kept = new Set(
          db
            .getAllSync<{ path: string }>(
              "SELECT path FROM parts WHERE path IS NOT NULL UNION SELECT path FROM drafts WHERE path IS NOT NULL",
            )
            .map((r) => r.path),
        );
        deck.keep((path) => kept.has(path));
      },
      quiet,
      busy: (on) => {
        working.current = on;
      },
      add: () => {},
    };
  }, [db, quiet, save]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (working.current) return true;
      if (sheet.close()) return true;
      if (canLeave(now.current.nav)) return false;
      actions.back();
      return true;
    });
    return () => sub.remove();
  }, [actions]);

  // Opening the notification leads to the page for that visit.
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const data = response?.notification.request.content.data;
    if (data?.wonder) {
      Notifications.clearLastNotificationResponse();
      const idea = wonder(db, Date.now());
      if (idea) wander(actions, idea);
      return;
    }
    if (!data?.visit) return;
    const visit = invitation(db, Date.now());
    if (visit) actions.go("visit", { place: visit.place });
    Notifications.clearLastNotificationResponse();
  }, [response]);

  const look = useMemo<Look>(
    () => ({ p, dark, still, fonts: loaded || !!failed, settings, feel }),
    [p, dark, still, loaded, failed, settings, feel],
  );
  const title = (table: "boards" | "memories" | "places", id: number) =>
    db.getAllSync<{ title: string }>(
      `SELECT ${table === "places" ? "name" : "title"} title FROM ${table} WHERE id=?`,
      id,
    )[0]?.title;
  const name = (r: Route): string => {
    switch (r.name) {
      case "board":
        return title("boards", r.params.id) || "Boards";
      case "memory":
        return title("memories", r.params.id) || "Memory";
      case "place":
        return title("places", r.params.id) || "Places";
      case "media":
        return "This moment";
      case "years":
        return "Then & now";
      case "backup":
        return "Backup";
      case "music":
        return "Music";
      case "playing":
        return "Now playing";
      case "models":
        return "Firefly";
      default:
        return r.name[0].toUpperCase() + r.name.slice(1);
    }
  };
  const here = top(nav);
  const memory = here.name === "memory" ? here.params.id : undefined;
  const board = here.name === "board" ? here.params.id : undefined;
  const add = () => addSheet(actions, { board, memory });
  const hint = memory
    ? "Add to " + title("memories", memory)
    : board
      ? "Add a memory to " + title("boards", board)
      : "Keep something new";
  const draw = (r: Route) => {
    switch (r.name) {
      case "boards":
        return <Boards />;
      case "moments":
        return <Moments />;
      case "places":
        return <Places />;
      case "songs":
        return <Songs />;
      case "board":
        return <Board {...r.params} />;
      case "memory":
        return <Memory {...r.params} />;
      case "place":
        return <PlacePage {...r.params} />;
      case "media":
        return <Media {...r.params} />;
      case "years":
        return <Years {...r.params} />;
      case "write":
        return <Write {...r.params} />;
      case "capture":
        return <CapturePage {...r.params} />;
      case "held":
        return <Held id={r.params.key} />;
      case "details":
        return <Details {...r.params} />;
      case "song":
        return <SongPage {...r.params} />;
      case "playing":
        return <Playing />;
      case "music":
        return <Music {...r.params} />;
      case "visit":
        return <VisitPage {...r.params} />;
      case "firefly":
        return <Firefly key={r.key} {...r.params} />;
      case "settings":
        return (
          <Settings
            playing={playing}
            listen={play}
            welcome={() => welcome(true)}
          />
        );
      case "models":
        return <FireflyModels />;
      case "backup":
        return (
          <Page title="Backup & restore">
            <Backup db={db} />
          </Page>
        );
    }
  };
  const settled = (then?: () => void) => {
    change({ welcomed: true });
    welcome(false);
    then?.();
  };
  return (
    <Theme.Provider value={look}>
      <NavContext.Provider value={actions}>
        <View
          style={{ flex: 1, backgroundColor: p.paper }}
          onLayout={() => void SplashScreen.hideAsync().catch(() => {})}
        >
          <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
          <View
            style={{ flex: 1 }}
            accessibilityElementsHidden={welcoming || arriving}
            importantForAccessibility={
              welcoming || arriving ? "no-hide-descendants" : "auto"
            }
          >
            <Stage
              nav={nav}
              gone={(key) => move({ type: "gone", key })}
              draw={draw}
              name={name}
            />
            <MiniPlayer shown={browsing(here.name)} />
            <TabBar nav={nav} go={actions.tab} add={add} hint={hint} />
          </View>
          {welcoming && (
            <Welcome
              skip={() => settled()}
              begin={() => settled(() => newBoard(actions))}
              sample={() => settled(() => copySample(actions))}
            />
          )}
          <Overlays lift={browsing(here.name) ? 104 + (mini ? 62 : 0) : 26} />
          {arriving && <Arrival done={() => arrive(false)} />}
        </View>
      </NavContext.Provider>
    </Theme.Provider>
  );
}
function Backup({ db }: { db: Base }) {
  const { p } = React.useContext(Theme);
  const nav = React.useContext(NavContext);
  const [busy, set] = useState(false);
  return (
    <BackupPanel
      db={db}
      p={p}
      busy={busy}
      working={(on) => {
        set(on);
        nav.busy(on);
        if (!on) nav.refresh();
      }}
    />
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
  if (db)
    return (
      <SafeAreaProvider>
        <Library db={db} />
      </SafeAreaProvider>
    );
  return (
    <View
      onLayout={() => void SplashScreen.hideAsync().catch(() => {})}
      style={{
        flex: 1,
        backgroundColor: "#FAF4E9",
        padding: 32,
        justifyContent: "center",
        gap: 12,
      }}
    >
      <Text style={{ color: "#18372C", fontSize: 24 }}>
        Your boards didn’t open
      </Text>
      <Text style={{ color: "#536459", fontSize: 17, lineHeight: 26 }}>
        They’re still on this phone. Free up some space and open Storyview
        again. Please don’t remove the app, because that would erase them.
      </Text>
    </View>
  );
}
