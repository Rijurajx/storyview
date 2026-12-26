import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useLook } from "../kit";

const sun =
  "M12 19A12 12 0 0 1 36 19M24 0V5M13 3L15 7M4 10L9 13M35 3L33 7M44 10L39 13";
const near = "M2 23Q13 19 24 23T46 23";
const far = "M2 30Q13 26 24 30T46 30";
export function Mark({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size} height={size * 0.75} viewBox="0 -1 48 36">
      <Path
        d={sun + near + far}
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}
// Continues the native splash: the sun lifts, two ripples cross, the page opens.
export function Arrival({ done }: { done: () => void }) {
  const { p, still, fonts } = useLook();
  const t = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const ended = useRef(false);
  const leave = () => {
    if (ended.current) return;
    ended.current = true;
    Animated.timing(out, {
      toValue: 0,
      duration: still ? 120 : 420,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    }).start(done);
  };
  useEffect(() => {
    if (!fonts) return;
    const anim = Animated.timing(t, {
      toValue: 1,
      duration: still ? 200 : 1500,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => finished && leave());
    return () => anim.stop();
  }, [fonts]);
  const line = (d: string, style: object) => (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={144} height={108} viewBox="0 -1 48 36">
        <Path
          d={d}
          stroke={p.ink}
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
  const between = (a: number, b: number, from: number, to: number) =>
    t.interpolate({
      inputRange: [0, a, b, 1].map((x, i) => x + i * 1e-4),
      outputRange: [from, from, to, to],
    });
  const m = still ? 0 : 1;
  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: p.paper, opacity: out, zIndex: 9 },
      ]}
    >
      <Pressable
        accessibilityLabel="Storyview is opening"
        onPress={leave}
        style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
      >
        <Animated.View style={{ width: 144, height: 108, overflow: "hidden" }}>
          {line(sun, {
            opacity: between(0, 0.45, 0.2, 1),
            transform: [{ translateY: between(0, 0.6, 26 * m, 0) }],
          })}
          {line(near, {
            opacity: between(0.1, 0.5, 0.2, 1),
            transform: [{ translateX: between(0, 0.8, -16 * m, 0) }],
          })}
          {line(far, {
            opacity: between(0.2, 0.6, 0.2, 1),
            transform: [{ translateX: between(0, 0.9, 16 * m, 0) }],
          })}
        </Animated.View>
        <Animated.Text
          style={{
            color: p.ink,
            fontFamily: fonts ? "Lora" : undefined,
            fontSize: 34,
            position: "absolute",
            top: "50%",
            marginTop: 66,
            opacity: between(0.25, 0.65, 0, 1),
            transform: [{ translateY: between(0.25, 0.8, 10 * m, 0) }],
          }}
        >
          Storyview
        </Animated.Text>
      </Pressable>
    </Animated.View>
  );
}
