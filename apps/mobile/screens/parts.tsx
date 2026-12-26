import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import type { Feeling, Season } from "../store";
import type { IconName } from "../icons";

export const seasonIcon = (s: Season): IconName => s;
export const tint: Record<Feeling, string> = {
  Warm: "#E9A15B",
  Calm: "#7FB0A6",
  Joyful: "#F0C24B",
  Grateful: "#B7B26A",
  Longing: "#9C8FC0",
  Heavy: "#7E8894",
};
// Keeps words readable over the river in both lights.
export function LinearFade() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.42" stopColor="#0B1B1C" stopOpacity="0" />
            <Stop offset="1" stopColor="#0B1B1C" stopOpacity="0.68" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
}
