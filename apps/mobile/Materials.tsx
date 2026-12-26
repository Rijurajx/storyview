import React, { useRef, useEffect } from "react";
import {
  Animated,
  Easing,
  Image,
  type ViewProps,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import type { Memory } from "./store";
import { photo } from "./library";
import { Bubble, useLook } from "./kit";
const art = {
  day: require("./assets/river/day.jpg"),
  night: require("./assets/river/night.jpg"),
  paper: require("./assets/river/paper.png"),
  vinyl: require("./assets/river/vinyl.png"),
  tape: require("./assets/river/tape.png"),
  envelope: require("./assets/river/envelope.png"),
  boat: require("./assets/river/boat.jpg"),
  ferry: require("./assets/river/ferry.jpg"),
  hands: require("./assets/river/hands.jpg"),
  bench: require("./assets/river/bench.jpg"),
};
const raised = { boxShadow: "1px 5px 9px #180d0633" };
function Paper({ style, children }: ViewProps) {
  return (
    <View style={style}>
      <Image
        source={art.paper}
        resizeMode="stretch"
        style={[
          StyleSheet.absoluteFill,
          { width: undefined, height: undefined },
        ]}
      />
      {children}
    </View>
  );
}
export function Landscape({ children }: { children?: React.ReactNode }) {
  const { dark, still } = useLook();
  const fade = useRef(new Animated.Value(Number(dark))).current;
  useEffect(() => {
    const anim = Animated.timing(fade, {
      toValue: Number(dark),
      duration: still ? 0 : 1200,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [dark, still, fade]);
  return (
    <View style={{ aspectRatio: 1.72, overflow: "hidden", borderRadius: 30 }}>
      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityRole="image"
        accessibilityLabel={dark ? "Moonlit river" : "Sunrise on the river"}
      />
      <Image style={styles.river} source={art.day} resizeMode="stretch" />
      <Animated.Image
        style={[styles.river, { opacity: fade }]}
        source={art.night}
        resizeMode="stretch"
      />
      {children}
    </View>
  );
}
export function Record({ size = 52 }: { size?: number }) {
  return (
    <Image
      style={{ width: size, height: size, borderRadius: size / 2, ...raised }}
      source={art.vinyl}
    />
  );
}
export function Print({
  source,
  full = false,
  caption,
}: {
  source: ImageSourcePropType;
  full?: boolean;
  caption?: string;
}) {
  return (
    <Paper
      style={[
        styles.frame,
        { transform: [{ rotate: full ? "0deg" : "-1.5deg" }] },
      ]}
    >
      <Image
        accessible={!!caption}
        accessibilityLabel={caption}
        source={source}
        resizeMethod="resize"
        resizeMode={full ? "contain" : "cover"}
        style={{ width: "100%", height: full ? 354 : 218 }}
      />
      <Image resizeMode="stretch" style={styles.tape} source={art.tape} />
    </Paper>
  );
}
export function SamplePhoto({ kind }: { kind: Memory["illustration"] }) {
  return kind ? (
    <Print
      source={kind === "boat" ? art.hands : art.ferry}
      caption={
        kind === "boat"
          ? "Sample photograph of hands folding a paper boat"
          : "Sample photograph of a ferry"
      }
    />
  ) : null;
}
export function Stationery({ body }: { body: string }) {
  const { fonts: loaded } = useLook();
  return (
    <Paper style={{ padding: 24, paddingTop: 32, minHeight: 136, ...raised }}>
      <Text
        selectable
        style={{
          color: "#18372c",
          fontFamily: loaded ? "Hand" : undefined,
          fontSize: 26,
        }}
      >
        {body}
      </Text>
    </Paper>
  );
}
// One memory as a small stack of paper, sized to its place on the table.
export function Cutting({
  item,
  cover,
  words,
  width: w,
  tilt = 0,
  record,
}: {
  item: Pick<Memory, "title" | "illustration" | "feeling">;
  cover?: string | null;
  words?: string | null;
  width: number;
  tilt?: number;
  record?: boolean;
}) {
  const { fonts } = useLook();
  const image = preview(cover, item.illustration);
  const pad = w * 0.055;
  return (
    <View style={{ width: w, alignItems: "center" }}>
      <Image
        source={item.illustration ? art.envelope : art.paper}
        resizeMode="stretch"
        style={{
          position: "absolute",
          width: w * 0.86,
          height: w * 0.72,
          top: w * 0.04,
          left: w * 0.1,
          transform: [{ rotate: tilt * -1.6 + 3 + "deg" }],
        }}
      />
      {record && (
        <Image
          source={art.vinyl}
          style={{
            position: "absolute",
            width: w * 0.46,
            height: w * 0.46,
            right: -w * 0.03,
            top: w * 0.14,
          }}
        />
      )}
      <Paper
        style={{
          width: w * 0.88,
          marginRight: w * 0.06,
          padding: pad,
          transform: [{ rotate: tilt + "deg" }],
          ...raised,
        }}
      >
        {image ? (
          <Image
            source={image}
            resizeMethod="resize"
            resizeMode="cover"
            style={{ width: "100%", height: w * 0.58 }}
          />
        ) : (
          <View
            style={{
              height: w * 0.58,
              padding: w * 0.04,
              justifyContent: "center",
            }}
          >
            <Text
              maxFontSizeMultiplier={1.4}
              numberOfLines={4}
              style={{
                color: "#294131",
                fontFamily: fonts ? "Italic" : undefined,
                fontSize: Math.max(14, w * 0.078),
                textAlign: "center",
              }}
            >
              {words || "Still empty"}
            </Text>
          </View>
        )}
        <Image
          source={art.tape}
          resizeMode="stretch"
          style={{
            position: "absolute",
            alignSelf: "center",
            top: -w * 0.03,
            width: w * 0.3,
            height: w * 0.09,
            transform: [{ rotate: "-4deg" }],
          }}
        />
      </Paper>
      {!!item.title && (
        <Paper
          style={{
            marginTop: -w * 0.09,
            maxWidth: w,
            paddingHorizontal: w * 0.08,
            paddingVertical: w * 0.018,
            transform: [{ rotate: -tilt * 0.7 + "deg" }],
            ...raised,
          }}
        >
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={1.4}
            style={{
              fontFamily: fonts ? "Hand" : undefined,
              fontSize: Math.min(26, Math.max(17, w * 0.105)),
              color: "#18372c",
              textAlign: "center",
            }}
          >
            {item.title}
          </Text>
        </Paper>
      )}
    </View>
  );
}
// Lights over the river. Each one opens a memory that is really there.
export function Lights({
  items,
  active,
  open,
}: {
  items: { id: number; title: string }[];
  active: boolean;
  open: (id: number) => void;
}) {
  return (
    <View
      pointerEvents="box-none"
      style={[StyleSheet.absoluteFill, { left: 0, right: 0 }]}
    >
      {items.map((m, i) => (
        <Light
          key={m.id}
          order={i}
          active={active}
          title={m.title}
          press={() => open(m.id)}
          style={{
            position: "absolute",
            left: `${6 + (i * 78) / Math.max(1, items.length - 1 || 1)}%`,
            top: `${[46, 14, 58, 26, 50, 10][i % 6]}%`,
          }}
        />
      ))}
    </View>
  );
}
function Light({
  order,
  active,
  title,
  press,
  style,
}: {
  order: number;
  active: boolean;
  title: string;
  press: () => void;
  style: ViewProps["style"];
}) {
  const { still } = useLook();
  const t = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    if (still || !active) return;
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0, 0.5].map((toValue) =>
          Animated.timing(t, {
            toValue,
            duration: 2100 + order * 370,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ),
      ),
    );
    loop.start();
    return () => loop.stop();
  }, [still, active]);
  return (
    <Bubble
      kind="bare"
      label={"Open " + title}
      press={press}
      style={style}
      inner={{
        width: 48,
        height: 48,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Animated.View
        style={{
          width: 9,
          height: 9,
          borderRadius: 5,
          backgroundColor: "#FFF3C4",
          boxShadow: "0 0 5px 2px #FFC259, 0 0 18px 7px #F7AC4FAA",
          opacity: t.interpolate({
            inputRange: [0, 1],
            outputRange: [0.55, 1],
          }),
          transform: [
            {
              translateX: t.interpolate({
                inputRange: [0, 1],
                outputRange: [-5, 6],
              }),
            },
            {
              translateY: t.interpolate({
                inputRange: [0, 1],
                outputRange: [5, -7],
              }),
            },
          ],
        }}
      />
    </Bubble>
  );
}
export function BoardCover({
  source,
  title,
  detail,
}: {
  source?: ImageSourcePropType;
  title: string;
  detail?: string;
}) {
  const { p, fonts } = useLook();
  return (
    <View
      style={{
        flexDirection: "row",
        width: "100%",
        alignItems: "center",
        gap: 22,
        paddingVertical: 10,
      }}
    >
      <Paper
        style={{
          width: 94,
          height: 78,
          padding: 6,
          transform: [{ rotate: "-5deg" }],
          ...raised,
        }}
      >
        {source && (
          <Image source={source} style={{ width: "100%", height: "100%" }} />
        )}
        <Image
          source={art.tape}
          style={{
            position: "absolute",
            width: 40,
            height: 12,
            top: -3,
            alignSelf: "center",
          }}
        />
      </Paper>
      <View style={{ flex: 1, gap: 3 }}>
        <Text
          style={{
            color: p.ink,
            fontFamily: fonts ? "Italic" : undefined,
            fontSize: 24,
          }}
        >
          {title}
        </Text>
        {!!detail && (
          <Text style={{ color: p.soft, fontSize: 14.5 }}>{detail}</Text>
        )}
      </View>
    </View>
  );
}
export function preview(
  path?: string | null,
  illustration?: Memory["illustration"],
) {
  return path
    ? { uri: photo(path).uri }
    : illustration
      ? art[illustration]
      : undefined;
}
export const sampleCover = art.bench;
const styles = StyleSheet.create({
  river: { position: "absolute", bottom: 0, width: "100%", height: "105%" },
  frame: { padding: 16, marginVertical: 8, width: "100%", ...raised },
  tape: {
    position: "absolute",
    width: "33%",
    height: 22,
    alignSelf: "center",
    top: -7,
    opacity: 0.9,
    transform: [{ rotate: "-4deg" }],
  },
});
