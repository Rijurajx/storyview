import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { open } from "./library";
import { Icon } from "./icons";
import { Bubble, Round, Title, spring, useLook } from "./kit";
import { trackOf, useDeck } from "./deck";
import {
  browsing,
  tabs,
  type Nav,
  type Params,
  type Name,
  type Route,
  type Tab,
} from "./route";

export type Travel = {
  db: ReturnType<typeof open>;
  go: <N extends Name>(name: N, params: Params[N]) => void;
  swap: <N extends Name>(name: N, params: Params[N], side?: -1 | 1) => void;
  back: () => void;
  // Asked before a page closes. Return true to stay.
  guard: (key: number, ask: (() => boolean) | null) => void;
  tab: (tab: Tab) => void;
  // Run a change, redraw, and say something kind if it fails.
  save: (action: () => void) => boolean;
  refresh: () => void;
  prune: () => void;
  quiet: () => void;
  busy: (on: boolean) => void;
  add: (from?: { board?: number; memory?: number }) => void;
};
export const NavContext = createContext<Travel>(null as unknown as Travel);
export const useNav = () => useContext(NavContext);
type Here = { key: number; active: boolean; back: string | null };
export const Here = createContext<Here>({ key: 0, active: true, back: null });
export const useHere = () => useContext(Here);
export function useGuard(ask: (() => boolean) | null) {
  const { guard } = useNav();
  const { key } = useHere();
  const latest = useRef(ask);
  latest.current = ask;
  useEffect(() => {
    guard(key, () => latest.current?.() ?? false);
    return () => guard(key, null);
  }, [key]);
}

function Leaf({
  route,
  covered,
  leaving,
  gone,
  back,
  children,
  first,
}: {
  route: Route;
  covered: boolean;
  leaving: boolean;
  gone: () => void;
  back: string | null;
  children: ReactNode;
  first: boolean;
}) {
  const { p, still } = useLook();
  const nav = useNav();
  const enter = useRef(new Animated.Value(first ? 1 : 0)).current;
  const cover = useRef(new Animated.Value(0)).current;
  const swipe = useRef(new Animated.Value(0)).current;
  const [hidden, hide] = useState(false);
  const mounted = useRef(false);
  useEffect(() => {
    if (leaving) {
      Animated.timing(enter, {
        toValue: 0,
        duration: still ? 90 : 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start(gone);
      return;
    }
    if (!first) spring(enter, 1, "page", still);
  }, [leaving]);
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      if (!covered) return;
    }
    if (!covered) hide(false);
    const anim = Animated.timing(cover, {
      toValue: covered ? 1 : 0,
      duration: still ? 90 : 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => finished && covered && hide(true));
    return () => anim.stop();
  }, [covered]);
  const canSwipe = useRef(false);
  canSwipe.current = Platform.OS === "ios" && !!back && !leaving && !covered;
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) =>
        canSwipe.current && g.x0 < 26 && g.dx > 8 && Math.abs(g.dy) < 14,
      onPanResponderMove: (_, g) => swipe.setValue(Math.max(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (g.dx > 80 || g.vx > 0.7) nav.back();
        spring(swipe, 0, "page", false);
      },
      onPanResponderTerminate: () => spring(swipe, 0, "page", false),
    }),
  ).current;
  // Browsing turns sideways like a page. Focused tasks rise like paper.
  const sideways = browsing(route.name);
  const side = route.side ? (leaving ? -route.side : route.side) : 1;
  const travel = still ? 0 : sideways ? 72 * side : 90;
  const shift = enter.interpolate({
    inputRange: [0, 1],
    outputRange: [travel, 0],
  });
  return (
    <Animated.View
      {...pan.panHandlers}
      pointerEvents={covered || leaving ? "none" : "auto"}
      accessibilityElementsHidden={covered || leaving}
      importantForAccessibility={
        covered || leaving ? "no-hide-descendants" : "auto"
      }
      style={[
        StyleSheet.absoluteFill,
        {
          backgroundColor: p.paper,
          display: hidden && covered ? "none" : "flex",
          opacity: enter.interpolate({
            inputRange: [0, 0.6, 1],
            outputRange: [0, 1, 1],
            extrapolate: "clamp",
          }),
          transform: [
            { translateX: sideways ? Animated.add(shift, swipe) : swipe },
            { translateY: sideways ? 0 : shift },
            {
              rotate:
                sideways && !still
                  ? enter.interpolate({
                      inputRange: [0, 1],
                      outputRange: [side * 1.2 + "deg", "0deg"],
                    })
                  : "0deg",
            },
            {
              scale: still
                ? 1
                : cover.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 0.965],
                  }),
            },
          ],
        },
      ]}
    >
      <Here.Provider
        value={{ key: route.key, active: !covered && !leaving, back }}
      >
        {children}
      </Here.Provider>
    </Animated.View>
  );
}
export function Stage({
  nav,
  gone,
  draw,
  name,
}: {
  nav: Nav;
  gone: (key: number) => void;
  draw: (route: Route) => ReactNode;
  name: (route: Route) => string;
}) {
  const seen = useRef(new Set<Tab>());
  seen.current.add(nav.tab);
  return (
    // A stacking context of its own, so pages never cover the bar or sheets.
    <View style={{ flex: 1, zIndex: 0 }} collapsable={false}>
      {tabs
        .filter((t) => seen.current.has(t))
        .map((t) => {
          const stack = nav.stacks[t];
          const leaving = nav.leaving.filter((r) => r.tab === t);
          return (
            <Pane key={t} on={t === nav.tab}>
              {[...stack, ...leaving].map((route, i) => {
                const last = i === stack.length - 1;
                const left = i >= stack.length;
                return (
                  <Leaf
                    key={route.key}
                    route={route}
                    first={i === 0 && !left}
                    covered={(!last && !left) || t !== nav.tab}
                    leaving={left}
                    gone={() => gone(route.key)}
                    back={
                      left
                        ? name(stack.at(-1)!)
                        : i > 0
                          ? name(stack[i - 1])
                          : null
                    }
                  >
                    {draw(route)}
                  </Leaf>
                );
              })}
            </Pane>
          );
        })}
    </View>
  );
}
function Pane({ on, children }: { on: boolean; children: ReactNode }) {
  const { still } = useLook();
  const t = useRef(new Animated.Value(on ? 1 : 0)).current;
  const [away, set] = useState(!on);
  useEffect(() => {
    if (on) set(false);
    const anim = Animated.timing(t, {
      toValue: on ? 1 : 0,
      duration: still ? 90 : on ? 280 : 160,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => finished && !on && set(true));
    return () => anim.stop();
  }, [on]);
  return (
    <Animated.View
      pointerEvents={on ? "auto" : "none"}
      style={[
        StyleSheet.absoluteFill,
        {
          opacity: t,
          zIndex: on ? 1 : 0,
          display: away && !on ? "none" : "flex",
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

// The frame every page shares: where you came from, what this is, what it can do.
export function Page({
  title,
  eyebrow,
  menu,
  action,
  children,
  scroll = true,
  brand,
  locked,
  scroller,
  onScroll,
}: {
  title?: string;
  eyebrow?: string;
  menu?: () => void;
  action?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  brand?: ReactNode;
  locked?: boolean;
  scroller?: React.Ref<React.ComponentRef<typeof ScrollView>>;
  onScroll?: (y: number) => void;
}) {
  const { p } = useLook();
  const { back } = useHere();
  const nav = useNav();
  const edge = useSafeAreaInsets();
  const playing = useDeck((s) => !!trackOf(s)?.path);
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <View
        style={{
          paddingTop: edge.top + 6,
          paddingHorizontal: 14,
          minHeight: edge.top + 62,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        {back !== null ? (
          <Bubble
            label={"Back to " + back}
            press={nav.back}
            style={{ flexShrink: 1 }}
            inner={{ paddingLeft: 8, paddingRight: 16, gap: 3 }}
          >
            <Icon name="back" color={p.ink} size={22} />
            <Text
              numberOfLines={1}
              style={{ color: p.ink, fontSize: 16, flexShrink: 1 }}
            >
              {back}
            </Text>
          </Bubble>
        ) : (
          (brand ?? <View />)
        )}
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          {action}
          {menu && <Round label="More options" icon="more" press={menu} />}
        </View>
      </View>
      {scroll ? (
        <ScrollView
          ref={scroller}
          scrollEnabled={!locked}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onScroll={
            onScroll && ((e) => onScroll(e.nativeEvent.contentOffset.y))
          }
          contentContainerStyle={{
            padding: 22,
            paddingTop: 8,
            gap: 16,
            paddingBottom: edge.bottom + 130 + (playing ? 62 : 0),
            width: "100%",
            maxWidth: 640,
            alignSelf: "center",
          }}
        >
          {eyebrow && (
            <Text style={{ color: p.soft, fontSize: 14, marginBottom: -10 }}>
              {eyebrow}
            </Text>
          )}
          {title && <Title>{title}</Title>}
          {children}
        </ScrollView>
      ) : (
        children
      )}
    </KeyboardAvoidingView>
  );
}

const names: Record<Tab, string> = {
  boards: "Boards",
  moments: "Moments",
  places: "Places",
  songs: "Songs",
};
export function TabBar({
  nav,
  go,
  add,
  hint,
}: {
  nav: Nav;
  go: (t: Tab) => void;
  add: () => void;
  hint: string;
}) {
  const { p, still, dark } = useLook();
  const edge = useSafeAreaInsets();
  const shown = browsing(nav.stacks[nav.tab].at(-1)!.name);
  const slide = useRef(new Animated.Value(shown ? 0 : 1)).current;
  const slot = [0, 1, 3, 4][tabs.indexOf(nav.tab)];
  const light = useRef(new Animated.Value(slot)).current;
  const [width, measure] = useState(0);
  useEffect(() => {
    spring(slide, shown ? 0 : 1, "sheet", still);
  }, [shown]);
  useEffect(() => {
    spring(light, slot, "release", still);
  }, [slot]);
  const cell = width / 5;
  const item = (t: Tab) => (
    <Bubble
      key={t}
      kind="bare"
      label={names[t]}
      hint={
        nav.tab === t && nav.stacks[t].length > 1
          ? "Returns to all " + names[t].toLowerCase()
          : undefined
      }
      selected={nav.tab === t}
      press={() => go(t)}
      style={{ flex: 1 }}
      inner={{
        alignItems: "center",
        justifyContent: "center",
        minHeight: 64,
        gap: 3,
      }}
    >
      <Icon name={t} size={24} color={nav.tab === t ? p.ink : p.soft} />
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={{
          fontSize: 12,
          color: nav.tab === t ? p.ink : p.soft,
          fontWeight: nav.tab === t ? "600" : "400",
        }}
      >
        {names[t]}
      </Text>
    </Bubble>
  );
  return (
    <Animated.View
      pointerEvents={shown ? "box-none" : "none"}
      importantForAccessibility={shown ? "auto" : "no-hide-descendants"}
      accessibilityElementsHidden={!shown}
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        bottom: Math.max(edge.bottom, 10) + 4,
        transform: [
          {
            translateY: slide.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 150],
            }),
          },
        ],
      }}
    >
      <View
        accessibilityRole="tablist"
        onLayout={(e) => measure(e.nativeEvent.layout.width)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: p.card,
          borderRadius: 34,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: p.line,
          boxShadow: dark ? "0 8px 24px #00000066" : "0 8px 24px #4a35201f",
          maxWidth: 520,
          width: "100%",
          alignSelf: "center",
        }}
      >
        {width > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 3,
              left: cell / 2 - 3.5,
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: p.glow,
              boxShadow: "0 0 9px 3px #F7B95888",
              transform: [{ translateX: Animated.multiply(light, cell) }],
            }}
          />
        )}
        {tabs.slice(0, 2).map(item)}
        <View style={{ flex: 1, alignItems: "center" }}>
          <Bubble
            label={hint}
            press={add}
            kind="solid"
            inner={{
              width: 58,
              height: 58,
              borderRadius: 29,
              paddingHorizontal: 0,
              marginVertical: 4,
            }}
          >
            <Icon name="plus" color={p.paper} size={27} />
          </Bubble>
        </View>
        {tabs.slice(2).map(item)}
      </View>
    </Animated.View>
  );
}
