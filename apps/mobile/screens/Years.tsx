import React, { useState } from "react";
import { Image, Text, View, useWindowDimensions } from "react-native";
import Slider from "@react-native-community/slider";
import {
  Bubble,
  Chip,
  Copy,
  Dots,
  Empty,
  Eyebrow,
  Reel,
  Row,
  Title,
  useLook,
} from "../kit";
import { preview } from "../Materials";
import { Page, useNav } from "../nav";
import * as store from "../store";
import { seasonIcon } from "./parts";

// Two times, side by side. Only years and seasons that were really kept.
type Group = { name: string; entries: store.Trace[] };
export function Years({ place }: { place: number | null }) {
  const nav = useNav();
  const { db } = nav;
  const { p } = useLook();
  const [by, sort] = useState<"year" | "season">("year");
  const [ends, set] = useState<[string | null, string | null]>([null, null]);
  const [over, lay] = useState(false);
  const [mix, blend] = useState(0.5);
  const traces = store.traces(db, place);
  const groups = store.group(traces, by);
  const [row] = place
    ? db.getAllSync<store.Place>("SELECT * FROM places WHERE id=?", place)
    : [];
  const names = groups.map((g) => g.name);
  const at = (i: 0 | 1) =>
    groups.find((g) => g.name === ends[i]) ?? (i ? groups.at(-1) : groups[0]);
  const then = at(0),
    now = at(1);
  const pick = (i: 0 | 1, v: string) =>
    set(i ? [then!.name, v] : [v, now!.name]);
  const face = (g?: Group) => {
    const x = g?.entries.find((e) => e.kind === "photo" && e.path);
    return x
      ? preview(x.path)
      : preview(null, g?.entries.find((e) => e.illustration)?.illustration);
  };
  const photos = [face(then), face(now)];
  return (
    <Page
      title="Then & now"
      eyebrow={row ? row.name : "Everything you’ve kept"}
    >
      <Row>
        <Chip
          label="By year"
          on={by === "year"}
          press={() => {
            sort("year");
            set([null, null]);
          }}
        />
        <Chip
          label="By season"
          on={by === "season"}
          press={() => {
            sort("season");
            set([null, null]);
          }}
        />
      </Row>
      {groups.length < 2 ? (
        <Empty
          icon="years"
          title={
            groups.length ? `Only ${groups[0].name} so far` : "No dates yet"
          }
        >
          {by === "year"
            ? "When another year joins it, they’ll meet here. A year on its own is enough of a date."
            : "Give two memories different seasons and they’ll meet here."}
        </Empty>
      ) : (
        <>
          {photos[0] && photos[1] && then !== now && (
            <Row>
              <Chip
                icon="tidy"
                label="Side by side"
                on={!over}
                press={() => lay(false)}
              />
              <Chip
                icon="front"
                label="One over the other"
                on={over}
                press={() => lay(true)}
              />
            </Row>
          )}
          {over && photos[0] && photos[1] && then !== now ? (
            <View style={{ gap: 8 }}>
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={`${then!.name} fading into ${now!.name}`}
                style={{
                  backgroundColor: "#FFF9EC",
                  padding: 12,
                  borderRadius: 6,
                  boxShadow: "0 8px 20px #2a18082e",
                }}
              >
                <Image
                  source={photos[0]}
                  resizeMethod="resize"
                  style={{ width: "100%", height: 340 }}
                />
                <Image
                  source={photos[1]}
                  resizeMethod="resize"
                  style={{
                    position: "absolute",
                    top: 12,
                    left: 12,
                    right: 12,
                    width: undefined,
                    height: 340,
                    opacity: mix,
                  }}
                />
              </View>
              <Row style={{ justifyContent: "space-between" }}>
                <Title size={22}>{then!.name}</Title>
                <Title size={22}>{now!.name}</Title>
              </Row>
              <Slider
                style={{ height: 48 }}
                accessibilityLabel={`Between ${then!.name} and ${now!.name}`}
                minimumTrackTintColor={p.accent}
                maximumTrackTintColor={p.soft}
                thumbTintColor={p.glow}
                minimumValue={0}
                maximumValue={1}
                value={mix}
                onValueChange={blend}
              />
            </View>
          ) : (
            <View style={{ flexDirection: "row", gap: 14 }}>
              {[then!, now!].map((g, i) => (
                <Side key={i + g.name} group={g} lean={i ? 1.6 : -1.6} />
              ))}
            </View>
          )}
          {([0, 1] as const).map((i) => (
            <View key={i} style={{ gap: 8 }}>
              <Eyebrow>{i ? "Now" : "Then"}</Eyebrow>
              <Reel
                label={i ? "Later time" : "Earlier time"}
                width={by === "year" ? 76 : 104}
                options={names}
                value={at(i)!.name}
                choose={(v) => pick(i, v)}
              />
            </View>
          ))}
        </>
      )}
    </Page>
  );
}
function Side({ group: g, lean }: { group: Group; lean: number }) {
  const nav = useNav();
  const { p, fonts } = useLook();
  const [i, turn] = useState(0);
  const x = g.entries[Math.min(i, g.entries.length - 1)];
  const image = preview(x.kind === "photo" ? x.path : null, x.illustration);
  const width = Math.min(useWindowDimensions().width, 640) / 2 - 29;
  const kinds: Record<string, string> = {
    video: "A video",
    voice: "A voice note",
    audio: "A song",
  };
  return (
    <View style={{ width, gap: 8 }}>
      <Title size={25}>{g.name}</Title>
      <Bubble
        kind="bare"
        label={`Open ${x.title}, ${g.name}`}
        press={() =>
          x.path && x.part
            ? nav.go("media", { memory: x.memory, part: x.part })
            : nav.go("memory", { id: x.memory })
        }
      >
        <View
          style={{
            backgroundColor: "#FFF9EC",
            padding: 9,
            paddingBottom: 14,
            borderRadius: 4,
            transform: [{ rotate: lean + "deg" }],
            boxShadow: "0 8px 18px #2a18082e",
          }}
        >
          {image ? (
            <Image
              source={image}
              resizeMethod="resize"
              style={{ width: "100%", height: width * 1.15 }}
            />
          ) : (
            <Text
              numberOfLines={7}
              style={{
                minHeight: width * 1.15,
                color: "#294131",
                fontFamily: fonts ? "Italic" : undefined,
                fontSize: 17,
                lineHeight: 25,
                padding: 8,
              }}
            >
              {x.words || kinds[x.kind || ""] || x.title}
            </Text>
          )}
        </View>
      </Bubble>
      <Text style={{ color: p.ink, fontSize: 16, marginTop: 4 }}>
        {x.title}
      </Text>
      <Copy style={{ fontSize: 14, lineHeight: 20 }}>
        {[store.when(x.stamp), x.season, x.feeling].filter(Boolean).join(" · ")}
      </Copy>
      {g.entries.length > 1 && (
        <>
          <Dots count={g.entries.length} at={i} />
          <Bubble
            kind="soft"
            label={`${i + 1} of ${g.entries.length} · Next`}
            press={() => turn((i + 1) % g.entries.length)}
          />
        </>
      )}
    </View>
  );
}
