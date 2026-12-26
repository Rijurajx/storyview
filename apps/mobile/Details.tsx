import { ReadMedia } from "./ReadMedia";
import React, { useState } from "react";
import { Alert, View, TextInput, Text, Pressable } from "react-native";
import * as Location from "expo-location";
import { details, now, type DB, type Memory, type Part } from "./store";
import { palettes } from "../../packages/tokens";
export type Palette = typeof palettes.light;
export function Action({
  label,
  press,
  p,
  solid = false,
}: {
  label: string;
  press: () => void;
  p: Palette;
  solid?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={press}
      style={({ pressed }) => ({
        opacity: pressed ? 0.65 : 1,
        minHeight: 49,
        justifyContent: "center",
        padding: 10,
        backgroundColor: solid ? p.accent : undefined,
        borderRadius: 25,
      })}
    >
      <Text
        style={{
          color: solid ? p.paper : p.ink,
          fontSize: 17,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Details({
  db,
  item,
  p,
  close,
}: {
  db: DB;
  item: Memory | Part;
  p: Palette;
  close: () => void;
}) {
  const places = db.getAllSync<{ id: number; name: string }>(
    "SELECT id,name FROM places ORDER BY name",
  );
  const [date, setDate] = useState(item.stamp || "");
  const [place, setPlace] = useState(
    places.find((x) => x.id === item.place_id)?.name || "",
  );
  const [coords, setCoords] = useState<[number, number] | null>(
    item.lat != null && item.lon != null ? [item.lat, item.lon] : null,
  );
  const audio = "kind" in item && item.kind === "audio";
  const saved = "kind" in item ? item.caption || "" : "";
  const [track, nameTrack] = useState(audio ? saved.split("\n")[0] : "");
  const [caption, setCaption] = useState(
    audio ? saved.split("\n").slice(1).join("\n") : saved,
  );
  const [busy, wait] = useState(false);
  async function locate() {
    if (busy) return;
    wait(true);
    try {
      if (!(await Location.requestForegroundPermissionsAsync()).granted)
        throw Error();
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setCoords([loc.coords.latitude, loc.coords.longitude]);
    } catch {
      Alert.alert("Location unavailable", "You can still name this place.");
    } finally {
      wait(false);
    }
  }
  const field = (
    label: string,
    value: string,
    change: (s: string) => void,
    placeholder: string,
  ) => (
    <View>
      <Text style={{ color: p.soft }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        multiline={change === setCaption}
        style={{
          color: p.ink,
          fontSize: 18,
          borderBottomWidth: 1,
          borderColor: p.soft,
          minHeight: 54,
        }}
        value={value}
        placeholder={placeholder}
        placeholderTextColor={p.soft}
        onChangeText={change}
      />
    </View>
  );
  return (
    <>
      {audio && field("Track title", track, nameTrack, "Local audio")}
      {"kind" in item &&
        field(
          "Caption or transcript",
          caption,
          setCaption,
          "What should you remember?",
        )}
      {"kind" in item && item.path && (
        <ReadMedia
          part={item}
          p={p}
          accept={(v) => setCaption((c) => [c, v].filter(Boolean).join("\n"))}
        />
      )}
      {field("Date and local time", date, setDate, "YYYY-MM-DD HH:MM")}
      <Action label="Use now" p={p} press={() => setDate(now())} />
      {field("Place name", place, setPlace, "Name this place")}
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {places
          .filter((x) => x.name.toLowerCase().includes(place.toLowerCase()))
          .slice(0, 6)
          .map((x) => (
            <Action
              key={x.id}
              label={x.name}
              p={p}
              press={() => setPlace(x.name)}
            />
          ))}
      </View>
      <Text style={{ color: p.soft }}>
        A name is enough. Using your current position adds coordinates to this
        item on this device.
      </Text>
      <Action
        label={
          coords
            ? "Remove saved position"
            : busy
              ? "Finding location…"
              : "Use my location"
        }
        p={p}
        press={() => (coords ? setCoords(null) : locate())}
      />
      <Action
        label="Save details"
        solid
        p={p}
        press={() => {
          if (busy) return;
          try {
            details(
              db,
              "kind" in item ? "parts" : "memories",
              item.id,
              date,
              place,
              coords,
              audio
                ? [track.split("\n")[0].trim() || "Local audio", caption].join(
                    "\n",
                  )
                : caption,
            );
            close();
          } catch {
            Alert.alert(
              "Check the date",
              "Use YYYY-MM-DD with optional 24-hour HH:MM, or leave it empty.",
            );
          }
        }}
      />
    </>
  );
}
