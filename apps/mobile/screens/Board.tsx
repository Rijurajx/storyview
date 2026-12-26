import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type PanResponderGestureState,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Alert,
  Bubble,
  Copy,
  Empty,
  Round,
  Row,
  Settle,
  Title,
  Way,
  askName,
  sheet,
  spring,
  toast,
  useLook,
} from "../kit";
import { Cutting, Record } from "../Materials";
import { Page, useNav } from "../nav";
import { files } from "../library";
import { Icon } from "../icons";
import * as store from "../store";
import { playlist, tracks } from "../context";
import { listen } from "./sound";
import { many } from "./Boards";
import { newMemory } from "./Add";

type Piece = store.Memory & {
  cover: string | null;
  words: string | null;
  music: number;
};
type Edge = { a: number; b: number; note: string | null };
const lean = (id: number) => [-3, 2.4, -1.6, 3.2, -2.4][id % 5];

export function Board({ id }: { id: number }) {
  const nav = useNav();
  const { db } = nav;
  const { p, settings, feel } = useLook();
  const edge = useSafeAreaInsets();
  const [board] = db.getAllSync<store.Board>(
    "SELECT * FROM boards WHERE id=?",
    id,
  );
  const items = db.getAllSync<Piece>(
    `SELECT m.*,(SELECT path FROM parts WHERE memory=m.id AND kind='photo' ORDER BY position LIMIT 1) cover,
 (SELECT coalesce(body,caption) FROM parts WHERE memory=m.id AND coalesce(body,caption) IS NOT NULL ORDER BY position LIMIT 1) words,
 (m.song IS NOT NULL OR EXISTS(SELECT 1 FROM parts WHERE memory=m.id AND (kind='audio' OR song IS NOT NULL))) music
 FROM memories m WHERE board=? ORDER BY id`,
    id,
  );
  const edges = db.getAllSync<Edge>(
    "SELECT a,b,note FROM threads WHERE board=?",
    id,
  );
  const [chosen, choose] = useState(0);
  const [tying, tie] = useState(false);
  const [locked, lock] = useState(false);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  if (!board) return null;
  const picked = items.find((m) => m.id === chosen);
  const finish = () => {
    choose(0);
    tie(false);
  };
  const tap = (mid: number) => {
    if (tying && chosen && mid !== chosen)
      return thread(nav, id, chosen, mid, edges, finish);
    if (chosen) return mid === chosen ? finish() : choose(mid);
    nav.go("memory", { id: mid });
  };
  const nudge = (dx: number, dy: number) => {
    const spot = store.layout(items).get(chosen)!;
    nav.save(() =>
      store.settle(db, id, { id: chosen, x: spot.x + dx, y: spot.y + dy }),
    );
  };
  return (
    <View style={{ flex: 1 }}>
      <Page
        title={board.title}
        menu={() => boardMenu(nav, board, items.length)}
        locked={locked}
        scroller={scroller}
        onScroll={(y) => (offset.current = y)}
      >
        {board.url ? (
          <Bubble
            kind="bare"
            label={"Board song, " + board.song}
            press={() =>
              listen(nav, playlist(tracks(db, { board: id })), undefined)
            }
          >
            <Row style={{ gap: 14 }}>
              <Record size={46} />
              <View>
                <Copy style={{ fontSize: 13.5 }}>This board’s song</Copy>
                <Text style={{ color: p.ink, fontSize: 17 }}>{board.song}</Text>
              </View>
              <Icon name="play" fill color={p.accent} size={20} />
            </Row>
          </Bubble>
        ) : null}
        {items.length > 1 && (
          <Row style={{ justifyContent: "space-between" }}>
            <Copy style={{ fontSize: 14.5, flex: 1 }}>
              {settings.table ? "Hold a memory to move it" : many(items.length)}
            </Copy>
            <ViewSwitch />
          </Row>
        )}
        {!items.length ? (
          <Empty title="A clear table">
            Add a first memory with ＋. One photo or one sentence is enough.
          </Empty>
        ) : settings.table ? (
          <Table
            items={items}
            edges={edges}
            chosen={chosen}
            tap={tap}
            lock={lock}
            scroller={scroller}
            offset={offset}
            pick={(mid) => {
              choose(mid);
              tie(false);
            }}
            drop={(spot) => {
              nav.save(() => store.settle(db, id, spot));
              feel("keep");
            }}
            pull={(e) => threadMenu(nav, id, e, items)}
          />
        ) : (
          items.map((m, i) => (
            <Settle key={m.id} order={i}>
              <Bubble
                kind="bare"
                label={m.title}
                press={() => nav.go("memory", { id: m.id })}
                inner={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 18,
                  paddingVertical: 8,
                }}
              >
                <Cutting
                  item={m}
                  cover={m.cover}
                  words={m.words}
                  record={!!m.music || !!m.illustration}
                  width={150}
                  tilt={lean(m.id)}
                />
                <View style={{ flex: 1, gap: 4 }}>
                  <Title size={21}>{m.title}</Title>
                  <Copy style={{ fontSize: 14.5 }}>
                    {[store.when(m.stamp), m.season, m.feeling]
                      .filter(Boolean)
                      .join(" · ") || "No date yet"}
                  </Copy>
                  {edges
                    .filter((e) => e.a === m.id || e.b === m.id)
                    .map((e) => (
                      <Copy key={e.a + "-" + e.b} style={{ fontSize: 14 }}>
                        {"↝ " +
                          items.find((x) => x.id === (e.a === m.id ? e.b : e.a))
                            ?.title}
                      </Copy>
                    ))}
                </View>
              </Bubble>
            </Settle>
          ))
        )}
      </Page>
      {picked && settings.table && (
        <Settle
          style={{
            position: "absolute",
            left: 14,
            right: 14,
            bottom: Math.max(edge.bottom, 10) + 88,
            backgroundColor: p.card,
            borderColor: p.line,
            borderWidth: 1,
            borderRadius: 30,
            padding: 14,
            gap: 10,
            boxShadow: "0 8px 24px #00000033",
          }}
        >
          <Row style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: p.ink, fontSize: 16, flex: 1, paddingLeft: 8 }}
            >
              {tying
                ? "Now tap the memory it belongs with"
                : "Moving " + picked.title}
            </Text>
            <Bubble label="Done" kind="solid" press={finish} />
          </Row>
          {!tying && (
            <Row style={{ justifyContent: "space-between" }}>
              <Round
                label="Move left"
                icon="left"
                press={() => nudge(-0.08, 0)}
              />
              <Round
                label="Move right"
                icon="right"
                press={() => nudge(0.08, 0)}
              />
              <Round label="Move up" icon="up" press={() => nudge(0, -0.1)} />
              <Round
                label="Move down"
                icon="down"
                press={() => nudge(0, 0.1)}
              />
              <Round
                label="Bring to front"
                icon="front"
                press={() => nav.save(() => store.lift(db, id, chosen))}
              />
              <Round
                label="Tie a thread to another memory"
                icon="thread"
                press={() => tie(true)}
              />
            </Row>
          )}
        </Settle>
      )}
    </View>
  );
}
function ViewSwitch() {
  const { settings } = useLook();
  const nav = useNav();
  return (
    <Row style={{ gap: 6 }}>
      <Round
        label={settings.table ? "Table view, showing" : "Show as a table"}
        icon="boards"
        solid={settings.table}
        press={() => tableView.set(true)}
      />
      <Round
        label={settings.table ? "Show as a list" : "List view, showing"}
        icon="list"
        solid={!settings.table}
        press={() => {
          tableView.set(false);
          nav.refresh();
        }}
      />
    </Row>
  );
}
export const tableView = { set: (_: boolean) => {} };

function Table({
  items,
  edges,
  chosen,
  tap,
  pick,
  drop,
  lock,
  scroller,
  offset,
  pull,
}: {
  items: Piece[];
  edges: Edge[];
  chosen: number;
  tap: (id: number) => void;
  pick: (id: number) => void;
  drop: (spot: store.Spot) => void;
  lock: (on: boolean) => void;
  scroller: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  offset: React.RefObject<number>;
  pull: (e: Edge) => void;
}) {
  const { p, fonts } = useLook();
  const [w, measure] = useState(0);
  const [live, move] = useState<store.Spot | null>(null);
  const spots = store.layout(items);
  if (live) spots.set(live.id, live);
  const bottom = Math.max(...[...spots.values()].map((s) => s.y)) + store.tall;
  // Stable handlers, so moving one memory does not redraw the others.
  const latest = useRef({ tap, pick, drop, lock });
  latest.current = { tap, pick, drop, lock };
  const act = useMemo(
    () => ({
      tap: (id: number) => latest.current.tap(id),
      pick: (id: number) => latest.current.pick(id),
      lock: (on: boolean) => latest.current.lock(on),
      move,
      drop: (spot: store.Spot) => {
        latest.current.drop(spot);
        move(null);
      },
    }),
    [],
  );
  return (
    <View
      onLayout={(e) => measure(e.nativeEvent.layout.width)}
      style={{ height: w * (bottom + 0.06), marginHorizontal: -6 }}
    >
      {w > 0 && (
        <>
          <Svg
            pointerEvents="none"
            width={w}
            height={w * (bottom + 0.06)}
            style={{ position: "absolute" }}
          >
            {edges.map((e) => {
              const c = curve(spots.get(e.a), spots.get(e.b), w);
              return (
                c && (
                  <React.Fragment key={e.a + "-" + e.b}>
                    <Path
                      d={c.d}
                      stroke={p.soft}
                      strokeWidth={1.4}
                      fill="none"
                    />
                    {c.ends.map(([x, y], i) => (
                      <Circle key={i} cx={x} cy={y} r={4.5} fill="#F7B958" />
                    ))}
                  </React.Fragment>
                )
              );
            })}
          </Svg>
          {items.map((m) => {
            const s = store.layout(items).get(m.id)!;
            return (
              <Drag
                key={m.id}
                item={m}
                x={s.x}
                y={s.y}
                z={live?.id === m.id ? 9999 : m.z}
                w={w}
                on={chosen === m.id}
                act={act}
                scroller={scroller}
                offset={offset}
              />
            );
          })}
          {edges.map((e) => {
            const c = curve(spots.get(e.a), spots.get(e.b), w);
            const names = [e.a, e.b].map(
              (i) => items.find((m) => m.id === i)?.title,
            );
            return (
              c && (
                <View
                  key={"n" + e.a + "-" + e.b}
                  pointerEvents="box-none"
                  style={{
                    position: "absolute",
                    left: c.mid[0] - 70,
                    top: c.mid[1] - 24,
                    width: 140,
                    alignItems: "center",
                    zIndex: 10000,
                  }}
                >
                  <Bubble
                    kind="bare"
                    label={`Thread between ${names[0]} and ${names[1]}${e.note ? ", " + e.note : ""}`}
                    press={() => pull(e)}
                    inner={{
                      minWidth: 48,
                      minHeight: 48,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {e.note ? (
                      <Text
                        numberOfLines={2}
                        maxFontSizeMultiplier={1.3}
                        style={{
                          fontFamily: fonts ? "Hand" : undefined,
                          fontSize: 19,
                          color: p.ink,
                          backgroundColor: p.paper,
                          paddingHorizontal: 9,
                          borderRadius: 12,
                          overflow: "hidden",
                          textAlign: "center",
                        }}
                      >
                        {e.note}
                      </Text>
                    ) : (
                      <View
                        style={{
                          width: 13,
                          height: 13,
                          borderRadius: 7,
                          borderWidth: 2,
                          borderColor: p.soft,
                          backgroundColor: p.paper,
                        }}
                      />
                    )}
                  </Bubble>
                </View>
              )
            );
          })}
        </>
      )}
    </View>
  );
}
function curve(a?: store.Spot, b?: store.Spot, w = 1) {
  if (!a || !b) return null;
  const [top, low] = a.y <= b.y ? [a, b] : [b, a];
  const beside = low.y - top.y < 0.4;
  const half = store.span / 2;
  const from = beside
    ? [(top.x + half) * w, (top.y + 0.42) * w]
    : [(top.x + half) * w, (top.y + 0.42) * w];
  const to = beside
    ? [(low.x + half) * w, (low.y + 0.42) * w]
    : [(low.x + half) * w, (low.y + 0.02) * w];
  const bend = beside ? 0.16 * w : Math.max(0.1 * w, (to[1] - from[1]) / 2);
  const c1 = [from[0], from[1] + bend];
  const c2 = [to[0], to[1] + (beside ? bend : -bend)];
  return {
    d: `M${from}C${c1} ${c2} ${to}`,
    ends: [from, to],
    mid: [0, 1].map((i) => (from[i] + 3 * c1[i] + 3 * c2[i] + to[i]) / 8),
  };
}
const Drag = memo(function Drag({
  item,
  x,
  y,
  z,
  w,
  on,
  act,
  scroller,
  offset,
}: {
  item: Piece;
  x: number;
  y: number;
  z: number;
  w: number;
  on: boolean;
  act: {
    tap: (id: number) => void;
    pick: (id: number) => void;
    lock: (on: boolean) => void;
    move: (s: store.Spot | null) => void;
    drop: (s: store.Spot) => void;
  };
  scroller: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  offset: React.RefObject<number>;
}) {
  const { still, feel, p } = useLook();
  const height = useWindowDimensions().height;
  const at = useRef(new Animated.ValueXY({ x: x * w, y: y * w })).current;
  const lift = useRef(new Animated.Value(0)).current;
  const held = useRef(false);
  const moving = useRef(false);
  const now = useRef({ x, y, w, height, still });
  now.current = { x, y, w, height, still };
  const drift = useRef({
    timer: 0 as unknown as ReturnType<typeof setInterval>,
    by: 0,
    speed: 0,
  });
  useEffect(() => {
    if (moving.current) return;
    const to = { x: x * w, y: y * w };
    if (still) return at.setValue(to);
    Animated.spring(at, {
      toValue: to,
      stiffness: 260,
      damping: 19,
      mass: 0.8,
      useNativeDriver: false,
    }).start();
  }, [x, y, w, still]);
  useEffect(() => () => clearInterval(drift.current.timer), []);
  const pan = useMemo(() => {
    const spot = (g: PanResponderGestureState) => {
      const n = now.current;
      return {
        id: item.id,
        x: Math.min(1 - store.span, Math.max(0, n.x + g.dx / n.w)),
        y: Math.max(0, n.y + (g.dy + drift.current.by) / n.w),
      };
    };
    const follow = (g: PanResponderGestureState) => {
      const s = spot(g);
      at.setValue({ x: s.x * now.current.w, y: s.y * now.current.w });
      act.move(s);
    };
    const end = (_: GestureResponderEvent, g: PanResponderGestureState) => {
      clearInterval(drift.current.timer);
      const s = spot(g);
      moving.current = held.current = false;
      drift.current = { ...drift.current, by: 0, speed: 0 };
      spring(lift, 0, "release", now.current.still);
      act.lock(false);
      // A finger is never quite still. A hold without a real move opens the
      // buttons for arranging instead.
      if (Math.abs(g.dx) + Math.abs(g.dy) > 10) return act.drop(s);
      const n = now.current;
      at.setValue({ x: n.x * n.w, y: n.y * n.w });
      act.move(null);
      act.pick(item.id);
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: () => held.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        moving.current = true;
      },
      onPanResponderMove: (_, g) => {
        follow(g);
        // Near an edge, the table slides along with you.
        const h = now.current.height;
        const speed = g.moveY > h - 170 ? 9 : g.moveY < 130 ? -9 : 0;
        if (speed === drift.current.speed) return;
        clearInterval(drift.current.timer);
        drift.current.speed = speed;
        if (speed)
          drift.current.timer = setInterval(() => {
            const next = Math.max(0, offset.current + speed);
            const step = next - offset.current;
            if (!step) return;
            offset.current = next;
            drift.current.by += step;
            scroller.current?.scrollTo({ y: next, animated: false });
            follow(g);
          }, 16);
      },
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, [item.id]);
  return (
    <Animated.View
      {...pan.panHandlers}
      style={{
        position: "absolute",
        zIndex: z + 1,
        transform: at.getTranslateTransform(),
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={item.title}
        accessibilityHint="Opens this memory. Hold to move it."
        accessibilityState={{ selected: on }}
        accessibilityActions={[{ name: "longpress", label: "Move or connect" }]}
        onAccessibilityAction={() => act.pick(item.id)}
        delayLongPress={260}
        onPressIn={() => !still && spring(lift, -0.6, "press", false)}
        onLongPress={() => {
          held.current = true;
          feel("lift");
          act.lock(true);
          spring(lift, 1, "release", still);
        }}
        onPressOut={() => {
          if (moving.current) return;
          spring(lift, 0, "release", still);
          if (held.current) {
            held.current = false;
            act.lock(false);
            act.pick(item.id);
          }
        }}
        onPress={() => {
          feel("tap");
          act.tap(item.id);
        }}
      >
        <Animated.View
          style={{
            borderRadius: 20,
            transform: [
              {
                scale: lift.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [0.93, 1, 1.07],
                }),
              },
              {
                rotate: lift.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: ["0deg", "0deg", "-2deg"],
                }),
              },
            ],
          }}
        >
          {on && (
            <View
              style={{
                position: "absolute",
                top: -6,
                left: -6,
                right: -6,
                bottom: -6,
                borderRadius: 24,
                borderWidth: 2,
                borderColor: p.glow,
              }}
            />
          )}
          <Cutting
            item={item}
            cover={item.cover}
            words={item.words}
            record={!!item.music || !!item.illustration}
            width={w * store.span}
            tilt={lean(item.id)}
          />
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
});

type Nav = ReturnType<typeof useNav>;
export function thread(
  nav: Nav,
  board: number,
  a: number,
  b: number,
  edges: Edge[],
  done?: () => void,
) {
  if (edges.some((e) => (e.a === a && e.b === b) || (e.a === b && e.b === a))) {
    done?.();
    return toast("These two are already connected.");
  }
  if (!nav.save(() => store.connect(nav.db, board, a, b))) return;
  done?.();
  askName({
    title: "What ties them together?",
    body: "Optional. A few words to leave on the thread.",
    placeholder: "The same evening",
    action: "Tie the thread",
    optional: true,
    save: (note) => {
      if (note) nav.save(() => store.noteThread(nav.db, board, a, b, note));
    },
  });
}
export function threadMenu(
  nav: Nav,
  board: number,
  e: Edge,
  items: { id: number; title: string }[],
) {
  const [a, b] = [e.a, e.b].map((i) => items.find((m) => m.id === i)!.title);
  sheet.open(() => (
    <View style={{ gap: 8 }}>
      <Title size={24}>{a + " ↝ " + b}</Title>
      {!!e.note && <Copy>{e.note}</Copy>}
      <Way
        icon="quill"
        label={e.note ? "Change the words" : "Add a few words"}
        press={() =>
          askName({
            title: "What ties them together?",
            placeholder: "The same evening",
            action: "Save",
            optional: true,
            value: e.note || "",
            save: (note) =>
              void nav.save(() =>
                store.noteThread(nav.db, board, e.a, e.b, note),
              ),
          })
        }
      />
      <Way
        icon="close"
        label="Untie this thread"
        detail="Both memories stay."
        end={null}
        press={() => {
          sheet.close();
          if (nav.save(() => store.connect(nav.db, board, e.a, e.b, true)))
            toast("Thread untied", {
              label: "Undo",
              act: () =>
                nav.save(() => {
                  store.connect(nav.db, board, e.a, e.b);
                  if (e.note) store.noteThread(nav.db, board, e.a, e.b, e.note);
                }),
            });
        }}
      />
    </View>
  ));
}
function boardMenu(nav: Nav, board: store.Board, count: number) {
  const { db } = nav;
  sheet.open(() => (
    <View>
      <Title size={26} style={{ marginBottom: 8 }}>
        {board.title}
      </Title>
      <Way
        icon="plus"
        label="Add a memory"
        press={() => {
          sheet.close();
          newMemory(nav, board.id);
        }}
      />
      <Way
        icon="song"
        label={board.url ? "Change this board’s song" : "Give it a song"}
        press={() => {
          sheet.close();
          nav.go("song", { table: "boards", id: board.id });
        }}
      />
      <Way
        icon="pencil"
        label="Rename"
        press={() =>
          askName({
            title: "Rename this board",
            value: board.title,
            placeholder: "By the river",
            action: "Save name",
            save: (t) =>
              void nav.save(() => store.rename(db, "boards", board.id, t)),
          })
        }
      />
      {count > 0 && !board.hidden && (
        <Way
          icon="spark"
          label="Talk about this board"
          detail="With Firefly, on this phone"
          press={() => {
            sheet.close();
            nav.go("firefly", {
              subject: {
                kind: "board",
                id: board.id,
                name: board.title,
                memories: [],
              },
            });
          }}
        />
      )}
      <Way
        icon="lock"
        label={
          board.hidden ? "Let Firefly know this board" : "Keep it from Firefly"
        }
        detail={
          board.hidden
            ? "Firefly knows nothing about it now"
            : "Firefly won’t read it, or bring it up"
        }
        end={null}
        press={() => {
          sheet.close();
          const hidden = board.hidden ? 0 : 1;
          const set = (v: number) =>
            nav.save(() =>
              db.runSync("UPDATE boards SET hidden=? WHERE id=?", v, board.id),
            );
          if (set(hidden))
            toast(
              hidden
                ? board.title + " is private from Firefly"
                : "Firefly can know " + board.title,
              { act: () => set(1 - hidden) },
            );
        }}
      />
      <Way
        icon="tidy"
        label="Tidy the table"
        detail="Sets every memory back in order. You can undo it."
        end={null}
        press={() => {
          sheet.close();
          let back = () => {};
          if (nav.save(() => (back = store.tidy(db, board.id))))
            toast("Tidied", { act: () => nav.save(back) });
        }}
      />
      <Way
        icon="trash"
        danger
        label="Delete board"
        end={null}
        press={() =>
          Alert.alert(
            "Delete " + board.title + "?",
            count
              ? `${many(count)} inside will be deleted from Storyview, with their photos, words and recordings. Originals in your gallery stay.`
              : "This board is empty.",
            [
              {
                text: "Delete board",
                style: "destructive",
                onPress: () => {
                  let gone: store.Removal | null = null;
                  if (
                    !nav.save(
                      () => (gone = store.takeBoard(db, files, board.id)),
                    )
                  )
                    return;
                  nav.prune();
                  farewell(nav, "Board deleted", gone!);
                },
              },
              { text: "Keep it", style: "cancel" },
            ],
          )
        }
      />
    </View>
  ));
}
export function farewell(nav: Nav, text: string, gone: store.Removal) {
  toast(text, {
    label: "Undo",
    act: () => nav.save(gone.undo),
    done: () => nav.save(gone.finish),
  });
}
