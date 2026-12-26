import React, { useState } from "react";
import { View } from "react-native";
import {
  Alert,
  Bubble,
  Chip,
  Copy,
  Eyebrow,
  Field,
  Reel,
  Row,
  Title,
  toast,
  useLook,
} from "../kit";
import { here } from "../invitations";
import { Page, useGuard, useNav } from "../nav";
import { ReadMedia } from "../ReadMedia";
import * as store from "../store";

const pad = (n: number) => String(n).padStart(2, "0");
const range = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => pad(from + i));
const short = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const thisYear = new Date().getFullYear();
const allYears = Array.from({ length: 120 }, (_, i) =>
  String(thisYear - 119 + i),
);
// Say only as much as you know: a year, a month, a day, a minute.
export function When({
  value,
  change,
}: {
  value: string;
  change: (v: string) => void;
}) {
  const [, y = "", m = "", d = "", hh = "", mm = ""] =
    /^(\d{4})?(?:-(\d\d))?(?:-(\d\d))?(?: (\d\d):(\d\d))?$/.exec(value) || [];
  const days = m ? new Date(Number(y), Number(m), 0).getDate() : 31;
  const set = (y: string, m = "", d = "", time = "") => {
    const last = m ? new Date(Number(y), Number(m), 0).getDate() : 31;
    const day = d && Number(d) > last ? pad(last) : d;
    change(
      y +
        (m && "-" + m) +
        (m && day && "-" + day) +
        (day && time && " " + time),
    );
  };
  const time = hh && hh + ":" + mm;
  return (
    <View style={{ gap: 12 }}>
      <Title size={28}>{store.when(value) || "Not sure when"}</Title>
      <Row>
        <Chip label="Now" press={() => change(store.now())} />
        {!!value && <Chip label="Not sure" press={() => change("")} />}
        {!!m && <Chip label="Just the year" press={() => set(y)} />}
      </Row>
      <Reel
        label="Year"
        options={y && !allYears.includes(y) ? [y, ...allYears] : allYears}
        value={y || null}
        choose={(v) => set(v, m, d, time)}
      />
      {!!y && (
        <Reel
          label="Month"
          options={range(1, 12)}
          name={(v) => short[Number(v) - 1]}
          value={m || null}
          width={68}
          choose={(v) => (v === m ? set(y) : set(y, v, d, time))}
        />
      )}
      {!!m && (
        <Reel
          label="Day"
          options={range(1, days)}
          name={(v) => String(Number(v))}
          value={d || null}
          width={56}
          choose={(v) => (v === d ? set(y, m) : set(y, m, v, time))}
        />
      )}
      {!!d && !hh && (
        <Row>
          <Chip
            icon="clock"
            label="Add a time"
            press={() => set(y, m, d, "12:00")}
          />
        </Row>
      )}
      {!!hh && (
        <>
          <Reel
            label="Hour"
            options={range(0, 23)}
            value={hh}
            width={56}
            choose={(v) => set(y, m, d, v + ":" + mm)}
          />
          <Reel
            label="Minute"
            options={range(0, 59)}
            value={mm}
            width={56}
            choose={(v) => set(y, m, d, hh + ":" + v)}
          />
          <Row>
            <Chip label="Remove the time" press={() => set(y, m, d)} />
          </Row>
        </>
      )}
    </View>
  );
}
export function Details({
  table,
  id,
}: {
  table: "memories" | "parts";
  id: number;
}) {
  const nav = useNav();
  const { db } = nav;
  const { p, feel } = useLook();
  const [item] = db.getAllSync<store.Memory | store.Part>(
    `SELECT * FROM ${table} WHERE id=?`,
    id,
  );
  const places = db.getAllSync<store.Place>(
    "SELECT * FROM places ORDER BY name",
  );
  const part = item && "kind" in item ? item : null;
  const audio = part?.kind === "audio";
  const saved = part?.caption || "";
  const first = {
    date: item?.stamp || "",
    place: places.find((x) => x.id === item?.place_id)?.name || "",
    track: audio ? saved.split("\n")[0] : "",
    caption: audio ? saved.split("\n").slice(1).join("\n") : saved,
    coords: (item && item.lat !== null && item.lon !== null
      ? [item.lat, item.lon]
      : null) as [number, number] | null,
  };
  const [opened] = useState(first);
  const [now, set] = useState(first);
  const [busy, wait] = useState(false);
  const change = (patch: Partial<typeof first>) =>
    set((v) => ({ ...v, ...patch }));
  const dirty = JSON.stringify(opened) !== JSON.stringify(now);
  const save = () => {
    try {
      store.details(
        db,
        table,
        id,
        now.date,
        now.place,
        now.coords,
        audio
          ? [
              now.track.split("\n")[0].trim() || "Local audio",
              now.caption,
            ].join("\n")
          : now.caption,
      );
    } catch {
      return Alert.alert(
        "That didn’t save",
        "Check the date and the free space on this phone, then try again.",
      );
    }
    nav.refresh();
    feel("keep");
    set(opened);
    leaving.current = true;
    nav.back();
    toast("Saved");
  };
  const leaving = React.useRef(false);
  useGuard(() => {
    if (!dirty || leaving.current) return false;
    Alert.alert("Keep these changes?", undefined, [
      { text: "Save them", onPress: save },
      {
        text: "Leave without saving",
        style: "destructive",
        onPress: () => {
          leaving.current = true;
          nav.back();
        },
      },
      { text: "Stay here", style: "cancel" },
    ]);
    return true;
  });
  if (!item) return null;
  const matches = places
    .filter(
      (x) =>
        x.name !== now.place &&
        x.name.toLowerCase().includes(now.place.trim().toLowerCase()),
    )
    .slice(0, 6);
  return (
    <Page
      title={part?.path ? "About this moment" : "When & where"}
      action={
        <Bubble
          kind="solid"
          label="Save"
          disabled={!dirty || busy}
          press={save}
        />
      }
    >
      {audio && (
        <Field
          label="Track title"
          value={now.track}
          onChangeText={(track) => change({ track })}
          placeholder="What is it called?"
        />
      )}
      {part && (
        <Field
          label="Caption or transcript"
          value={now.caption}
          onChangeText={(caption) => change({ caption })}
          placeholder="What should you remember about it?"
          multiline
          style={{ minHeight: 92 }}
        />
      )}
      {part?.path && (
        <ReadMedia
          part={part}
          p={p}
          accept={(v) =>
            set((c) => ({
              ...c,
              caption: [c.caption, v].filter(Boolean).join("\n"),
            }))
          }
        />
      )}
      <Eyebrow>When was it?</Eyebrow>
      <When value={now.date} change={(date) => change({ date })} />
      <Eyebrow>Where was it?</Eyebrow>
      <Field
        label="Place name"
        value={now.place}
        onChangeText={(place) => change({ place })}
        placeholder="Whatever you call it"
      />
      {matches.length > 0 && (
        <Row>
          {matches.map((x) => (
            <Chip
              key={x.id}
              icon="places"
              label={x.name}
              press={() => change({ place: x.name })}
            />
          ))}
        </Row>
      )}
      <Copy style={{ fontSize: 14.5 }}>
        A name is enough. You can also save the exact spot, which stays on this
        phone.
      </Copy>
      <Bubble
        kind="soft"
        icon={now.coords ? "check" : "places"}
        label={
          now.coords
            ? "Exact spot saved · Remove"
            : busy
              ? "Finding where you are…"
              : "I’m there now"
        }
        disabled={busy}
        press={async () => {
          if (now.coords) return change({ coords: null });
          wait(true);
          try {
            const coords = await here();
            if (!coords) throw Error();
            change({ coords });
          } catch {
            Alert.alert(
              "Couldn’t find this spot",
              "The place name works just as well.",
            );
          } finally {
            wait(false);
          }
        }}
      />
    </Page>
  );
}
