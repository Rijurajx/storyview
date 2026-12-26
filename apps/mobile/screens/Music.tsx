import React, { useEffect, useState } from "react";
import {
  Linking,
  PermissionsAndroid,
  Platform,
  Text,
  View,
} from "react-native";
import { File } from "expo-file-system";
import { Bubble, Copy, Empty, Field, Row, Way, toast, useLook } from "../kit";
import { deck } from "../deck";
import { files } from "../library";
import { native, type DeviceSong } from "../LocalAI";
import { Record } from "../Materials";
import { borrow, chooseMedia } from "../media";
import { Page, useNav, type Travel } from "../nav";
import * as store from "../store";

export type SongFor = { table: "boards" | "memories" | "parts"; id: number };
// Keep a copy of a song, and link it if it was chosen for something.
export async function keepSong(
  nav: Travel,
  media: store.Media,
  to: { memory: number } | SongFor,
) {
  const { db } = nav;
  const title = (media.caption || "A song").split("\n")[0].slice(0, 120);
  let memory = "memory" in to ? to.memory : 0;
  let made = 0;
  if ("table" in to) {
    if (to.table === "memories") memory = to.id;
    else if (to.table === "parts")
      memory = db.getAllSync<{ memory: number }>(
        "SELECT memory FROM parts WHERE id=?",
        to.id,
      )[0].memory;
    // A board's song is kept as a small memory of its own on that board.
    else memory = made = store.addMemory(db, to.id, title);
  }
  try {
    const part = await store.attach(db, files, memory, media);
    if ("table" in to)
      store.setSong(db, to.table, to.id, title, "print:" + media.name);
    return { part, memory, title };
  } catch (e) {
    if (made) store.takeMemory(db, files, made).finish();
    throw e;
  }
}
const clock = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const allowed = Platform.OS === "android" && Number(Platform.Version) >= 33;
export function Music({ memory, link }: { memory?: number; link?: SongFor }) {
  const nav = useNav();
  const { p } = useLook();
  const [songs, set] = useState<DeviceSong[] | null>(null);
  const [state, tell] = useState<"asking" | "no" | "ready" | "none">("asking");
  const [find, look] = useState("");
  const [shown, more] = useState(30);
  const [busy, work] = useState("");
  const to = link ?? { memory: memory! };
  async function open() {
    if (!allowed) return tell("none");
    try {
      const answer = await PermissionsAndroid.request(
        "android.permission.READ_MEDIA_AUDIO" as Parameters<
          typeof PermissionsAndroid.request
        >[0],
      );
      if (answer !== "granted") return tell("no");
      set(await native.songs());
      tell("ready");
    } catch {
      tell("none");
    }
  }
  useEffect(() => void open(), []);
  async function finish(media: store.Media[]) {
    if (!media.length) return;
    let kept = 0,
      name = "";
    for (const m of link ? media.slice(0, 1) : media)
      try {
        name = (await keepSong(nav, m, to)).title;
        kept++;
      } catch {}
    nav.busy(false);
    nav.refresh();
    if (!kept)
      return toast("That song can’t be kept. Try an MP3, M4A, WAV or FLAC.");
    nav.back();
    // Chosen for something: return to it, past the page that asked.
    if (link) nav.back();
    toast(
      link
        ? name + " is part of it now"
        : kept === 1
          ? name + " is kept"
          : kept + " songs kept",
    );
  }
  async function choose(song: DeviceSong) {
    if (busy) return;
    work(song.uri);
    nav.busy(true);
    let copy: store.Media | null = null;
    try {
      copy = await borrow(song);
      await finish([copy]);
    } catch {
      toast("That song didn’t open. Try choosing it from Files.");
    } finally {
      try {
        const f = copy && new File(copy.source);
        if (f?.exists) f.delete();
      } catch {}
      nav.busy(false);
      work("");
    }
  }
  const fromFiles = async () => {
    nav.busy(true);
    try {
      await finish(await chooseMedia("music"));
    } catch {
      toast("Your files didn’t open. Try again.");
    } finally {
      nav.busy(false);
    }
  };
  const words = find.trim().toLowerCase();
  const list = (songs || []).filter(
    (s) =>
      !words ||
      (s.title + " " + (s.artist || "")).toLowerCase().includes(words),
  );
  return (
    <Page
      title="Music on this phone"
      eyebrow={link ? "Choose one song" : undefined}
    >
      <Copy>
        Storyview keeps its own copy, so the song stays with your memory even if
        you move the file.
      </Copy>
      <Way
        icon="file"
        label="Choose from Files"
        detail="Downloads, cloud folders and recordings"
        press={() => void fromFiles()}
      />
      {state === "no" && (
        <View style={{ gap: 10 }}>
          <Copy>
            To show your songs here, Storyview needs permission to read music.
            Choosing from Files works without it.
          </Copy>
          <Row>
            <Bubble kind="soft" label="Ask again" press={() => void open()} />
            <Bubble
              label="Phone settings"
              press={() => void Linking.openSettings()}
            />
          </Row>
        </View>
      )}
      {state === "ready" && !songs?.length && (
        <Empty icon="songs" title="No music files here">
          Songs inside streaming apps can’t be copied, but you can paste their
          link instead.
        </Empty>
      )}
      {state === "ready" && !!songs?.length && (
        <>
          <Field
            label="Find a song"
            placeholder="Find a song or artist"
            value={find}
            onChangeText={(v) => {
              look(v);
              more(30);
            }}
          />
          {!list.length && <Copy center>Nothing by that name.</Copy>}
          {list.slice(0, shown).map((s) => (
            <Bubble
              key={s.uri}
              kind="bare"
              label={"Keep " + s.title + (s.artist ? ", " + s.artist : "")}
              press={() => {
                deck.pause();
                void choose(s);
              }}
              inner={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                paddingVertical: 8,
              }}
            >
              <Record size={44} />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{ color: p.ink, fontSize: 16.5 }}
                >
                  {s.title}
                </Text>
                <Copy lines={1} style={{ fontSize: 14 }}>
                  {busy === s.uri
                    ? "Keeping it…"
                    : [s.artist, clock(s.seconds)].filter(Boolean).join(" · ")}
                </Copy>
              </View>
            </Bubble>
          ))}
          {list.length > shown && (
            <Bubble
              kind="soft"
              label="Show more"
              press={() => more(shown + 30)}
            />
          )}
        </>
      )}
    </Page>
  );
}
