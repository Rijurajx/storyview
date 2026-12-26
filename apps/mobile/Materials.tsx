import React, { useRef, useEffect } from "react";
import {
  Animated,
  Image,
  type ViewProps,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import type { Memory, Part } from "./store";
import { photo } from "./library";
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
export function Landscape({ dark, still }: { dark: boolean; still: boolean }) {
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
    <View
      style={{ aspectRatio: 2.52, overflow: "hidden", marginHorizontal: -22 }}
      accessible
      accessibilityLabel={dark ? "Moonlit Hooghly" : "Sunrise on the Hooghly"}
    >
      <Image style={styles.river} source={art.day} resizeMode="stretch" />
      <Animated.Image
        style={[styles.river, { opacity: fade }]}
        source={art.night}
        resizeMode="stretch"
      />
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
export function Stationery({
  body,
  loaded,
}: {
  body: string;
  loaded: boolean;
}) {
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
export function Stack({
  item,
  cover,
  reverse,
  loaded,
  record,
}: {
  item: Memory;
  cover?: Part | null;
  reverse: boolean;
  loaded: boolean;
  record: boolean;
}) {
  const image = cover?.path
    ? { uri: photo(cover.path).uri }
    : item.illustration
      ? art[item.illustration]
      : null;
  return (
    <View style={styles.stack}>
      <Image
        source={item.illustration ? art.envelope : art.paper}
        style={{
          position: "absolute",
          width: "90%",
          height: "86%",
          transform: [{ rotate: reverse ? "-5deg" : "6deg" }],
        }}
        resizeMode="stretch"
      />
      {(record || !!item.illustration) && (
        <Image style={styles.record} source={art.vinyl} />
      )}
      <Paper
        style={[
          styles.mount,
          { transform: [{ rotate: reverse ? "3deg" : "-4deg" }] },
        ]}
      >
        {image ? (
          <View style={styles.picture}>
            <Image
              source={image}
              style={
                !cover?.path && item.illustration === "boat"
                  ? { width: "100%", height: 210, top: -57 }
                  : { width: "100%", height: 144 }
              }
              resizeMode="cover"
            />
          </View>
        ) : (
          <Text
            numberOfLines={3}
            style={{
              color: "#294131",
              fontFamily: loaded ? "Italic" : undefined,
              fontSize: 19,
              padding: 15,
            }}
          >
            {cover?.body || item.title}
          </Text>
        )}
        <Image style={styles.tape} resizeMode="stretch" source={art.tape} />
      </Paper>
      <Paper style={styles.tag}>
        <Text
          style={{
            fontFamily: loaded ? "Hand" : undefined,
            fontSize: 24,
            color: "#18372c",
            textAlign: "center",
          }}
        >
          {item.title}
        </Text>
      </Paper>
    </View>
  );
}
export function BoardCover({
  source,
  title,
  ink,
  font,
}: {
  source?: ImageSourcePropType;
  title: string;
  ink: string;
  font?: string;
}) {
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
      <Text style={{ flex: 1, color: ink, fontFamily: font, fontSize: 24 }}>
        {title} ›
      </Text>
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
  stack: {
    alignItems: "center",
    width: "100%",
    maxWidth: 480,
    marginVertical: 14,
    justifyContent: "center",
  },
  mount: {
    width: "80%",
    marginRight: "12%",
    padding: 13,
    minHeight: 130,
    justifyContent: "center",
    ...raised,
  },
  picture: { width: "100%", height: 144, overflow: "hidden" },
  tape: {
    position: "absolute",
    width: "33%",
    height: 22,
    alignSelf: "center",
    top: -7,
    opacity: 0.9,
    transform: [{ rotate: "-4deg" }],
  },
  record: { position: "absolute", width: 145, height: 145, right: 0 },
  tag: {
    paddingHorizontal: 23,
    paddingVertical: 5,
    marginTop: -20,
    transform: [{ rotate: "-3deg" }],
    maxWidth: "94%",
    ...raised,
  },
});
