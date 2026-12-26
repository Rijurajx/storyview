import React, { useEffect, useState } from "react";
import { FlatList, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Bubble,
  Chip,
  Copy,
  Empty,
  Field,
  Reel,
  Round,
  Row,
  Title,
  sheet,
  useLook,
} from "../kit";
import { Cutting } from "../Materials";
import { Page, useNav } from "../nav";
import * as store from "../store";
import { seasonIcon, tint } from "./parts";

const step = 20;
type Line = { year: string } | store.Glimpse;
export function Moments() {
  const nav = useNav();
  const { db } = nav;
  const { p } = useLook();
  const edge = useSafeAreaInsets();
  const [filter, set] = useState<store.Filter>({});
  const [seeking, seek] = useState(false);
  const [limit, reach] = useState(step);
  const years = store.years(db);
  const found = store.moments(db, filter, limit + 1);
  const more = found.length > limit;
  const lines: Line[] = [];
  let year = "";
  for (const m of found.slice(0, limit)) {
    const y = m.stamp?.slice(0, 4) || "Sometime";
    if (y !== year) lines.push({ year: (year = y) });
    lines.push(m);
  }
  const change = (patch: store.Filter) => {
    set((f) => ({ ...f, ...patch }));
    reach(step);
  };
  // A filter for a year that was just removed would hide everything.
  useEffect(() => {
    if (filter.year && !years.includes(filter.year)) change({ year: null });
  }, [years.join()]);
  const filtered =
    !!filter.year || !!filter.season || !!filter.feeling || !!filter.text;
  return (
    <Page
      scroll={false}
      brand={<Title style={{ paddingLeft: 8 }}>Moments</Title>}
      action={
        <Round
          label={seeking ? "Close search" : "Search moments"}
          icon={seeking ? "close" : "search"}
          press={() => {
            if (seeking) change({ text: "" });
            seek(!seeking);
          }}
        />
      }
    >
      <FlatList
        data={lines}
        keyExtractor={(x) => ("id" in x ? "m" + x.id : "y" + x.year)}
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.6}
        onEndReached={() => more && reach(limit + step)}
        contentContainerStyle={{
          padding: 22,
          paddingTop: 4,
          paddingBottom: edge.bottom + 130,
        }}
        ListHeaderComponent={
          <View style={{ gap: 14, marginBottom: 8 }}>
            {seeking && (
              <Field
                label="Search moments"
                autoFocus
                placeholder="A word, a place, a name"
                value={filter.text || ""}
                onChangeText={(text) => change({ text })}
              />
            )}
            {years.length > 0 && (
              <Reel
                label="Years with memories"
                options={["All", ...years]}
                value={filter.year || "All"}
                choose={(y) => change({ year: y === "All" ? null : y })}
              />
            )}
            {(found.length > 0 || filtered) && (
              <Row>
                <Chip
                  icon={filter.season ? seasonIcon(filter.season) : "sun"}
                  label={filter.season || "Any season"}
                  on={!!filter.season}
                  press={() =>
                    choose(
                      "Which season?",
                      store.seasons,
                      filter.season,
                      (season) => change({ season }),
                    )
                  }
                />
                <Chip
                  dot={filter.feeling ? tint[filter.feeling] : p.soft}
                  label={filter.feeling || "Any feeling"}
                  on={!!filter.feeling}
                  press={() =>
                    choose(
                      "Which feeling?",
                      store.feelings,
                      filter.feeling,
                      (feeling) => change({ feeling }),
                    )
                  }
                />
                <Chip
                  icon="years"
                  label="Then & now"
                  press={() => nav.go("years", { place: null })}
                />
              </Row>
            )}
          </View>
        }
        ListEmptyComponent={
          filtered ? (
            <View>
              <Empty icon="search" title="Nothing kept here">
                No memory matches this yet. That’s all right.
              </Empty>
              <Bubble
                kind="soft"
                label="Show everything"
                press={() => {
                  set({});
                  seek(false);
                }}
              />
            </View>
          ) : (
            <Empty icon="moments" title="Your moments, in time">
              Memories gather here by year. Tap ＋ to keep the first one.
            </Empty>
          )
        }
        ListFooterComponent={
          more ? (
            <Copy center style={{ padding: 20 }}>
              Further back…
            </Copy>
          ) : undefined
        }
        renderItem={({ item: x }) =>
          "year" in x && !("id" in x) ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                marginTop: 18,
                marginBottom: 6,
              }}
            >
              <Title size={27}>{x.year}</Title>
              <View style={{ flex: 1, height: 1, backgroundColor: p.line }} />
            </View>
          ) : (
            <Moment
              item={x as store.Glimpse}
              press={() => nav.go("memory", { id: (x as store.Glimpse).id })}
            />
          )
        }
      />
    </Page>
  );
}
function Moment({
  item: m,
  press,
}: {
  item: store.Glimpse;
  press: () => void;
}) {
  const { p } = useLook();
  const line = [store.when(m.stamp), m.place].filter(Boolean).join(" · ");
  return (
    <Bubble
      kind="bare"
      label={[m.title, line, m.season, m.feeling].filter(Boolean).join(", ")}
      press={press}
      inner={{
        flexDirection: "row",
        alignItems: "center",
        gap: 18,
        paddingVertical: 10,
      }}
    >
      <Cutting
        item={{ ...m, title: "" }}
        cover={m.cover}
        words={m.words}
        width={104}
        tilt={m.id % 2 ? -3 : 3}
      />
      <View style={{ flex: 1, gap: 3 }}>
        <Title size={20}>{m.title}</Title>
        <Copy style={{ fontSize: 14, lineHeight: 20 }}>
          {line || m.collection}
        </Copy>
        {(m.season || m.feeling) && (
          <Row style={{ gap: 6 }}>
            {m.feeling && (
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 5,
                  backgroundColor: tint[m.feeling],
                }}
              />
            )}
            <Text style={{ color: p.soft, fontSize: 14 }}>
              {[m.feeling, m.season].filter(Boolean).join(" · ")}
            </Text>
          </Row>
        )}
      </View>
    </Bubble>
  );
}
function choose<T extends string>(
  title: string,
  options: readonly T[],
  value: T | null | undefined,
  pick: (v: T | null) => void,
) {
  const end = (v: T | null) => {
    sheet.close();
    pick(v);
  };
  sheet.open(() => (
    <View style={{ gap: 16 }}>
      <Title size={26}>{title}</Title>
      <Row>
        <Chip label="Any" on={!value} press={() => end(null)} />
        {options.map((o) => (
          <Chip
            key={o}
            label={o}
            icon={
              (store.seasons as readonly string[]).includes(o)
                ? seasonIcon(o as store.Season)
                : undefined
            }
            dot={tint[o as store.Feeling]}
            on={o === value}
            press={() => end(o)}
          />
        ))}
      </Row>
    </View>
  ));
}
