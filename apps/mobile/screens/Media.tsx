import React, { useRef, useState } from "react";
import { FlatList, Text, View, useWindowDimensions } from "react-native";
import { Bubble, Copy, Dots, Way, toast, useLook } from "../kit";
import { Print, Record } from "../Materials";
import { Page, useHere, useNav } from "../nav";
import { Playback } from "../Playback";
import { playlist, tracks } from "../context";
import { listen } from "./sound";
import { Capture } from "../Capture";
import { files, photo } from "../library";
import * as store from "../store";
import { partMenu } from "./Memory";
import { settingsChange } from "./Settings";

// Swipe through everything seen and heard in one memory.
export function Media({ memory, part }: { memory: number; part: number }) {
  const nav = useNav();
  const { db } = nav;
  const { active } = useHere();
  const { p } = useLook();
  const screen = useWindowDimensions().width;
  const width = Math.min(screen, 640);
  const all = db.getAllSync<store.Part & { place: string | null }>(
    "SELECT a.*,p.name place FROM parts a LEFT JOIN places p ON p.id=a.place_id WHERE memory=? ORDER BY position",
    memory,
  );
  const items = all.filter((x) => x.path);
  const first = useRef(
    Math.max(
      0,
      items.findIndex((x) => x.id === part),
    ),
  );
  const [now, turn] = useState(part);
  const found = items.findIndex((x) => x.id === now);
  const at = found < 0 ? Math.min(first.current, items.length - 1) : found;
  const item = items[at];
  if (!item) return null;
  const song = tracks(db, { part: item.id }).find(
    (t) => t.url || t.path !== item.path,
  );
  return (
    <Page menu={() => partMenu(nav, item, all, all.indexOf(item))}>
      <FlatList
        data={items}
        horizontal
        pagingEnabled
        initialScrollIndex={first.current}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        keyExtractor={(x) => String(x.id)}
        showsHorizontalScrollIndicator={false}
        style={{ marginHorizontal: -22, flexGrow: 0 }}
        onMomentumScrollEnd={(e) =>
          turn(
            items[
              Math.min(
                items.length - 1,
                Math.round(e.nativeEvent.contentOffset.x / width),
              )
            ].id,
          )
        }
        renderItem={({ item: x }) => (
          <View
            style={{ width, paddingHorizontal: 22, justifyContent: "center" }}
          >
            {x.kind === "photo" ? (
              <Print
                full
                caption={x.caption || "Photo"}
                source={{ uri: photo(x.path!).uri }}
              />
            ) : x.id === item.id && active ? (
              <PlaybackHere part={x} />
            ) : (
              <View style={{ alignItems: "center", padding: 60 }}>
                <Record size={120} />
              </View>
            )}
          </View>
        )}
      />
      <Dots count={items.length} at={at} />
      {items.length > 1 && (
        <Copy center style={{ fontSize: 14 }}>
          {`${at + 1} of ${items.length} · swipe for more`}
        </Copy>
      )}
      {!!item.caption && (
        <Text style={{ fontSize: 18, lineHeight: 27, color: p.ink }}>
          {item.caption}
        </Text>
      )}
      <Way
        icon="clock"
        label={
          [store.when(item.stamp), item.place].filter(Boolean).join(" · ") ||
          "Add a caption, date or place"
        }
        press={() => nav.go("details", { table: "parts", id: item.id })}
      />
      <Way
        icon="song"
        label={song?.title || "Give it a song"}
        detail={song ? "Play the song for this moment" : null}
        end={song ? "play" : "next"}
        press={() =>
          song
            ? listen(
                nav,
                playlist(tracks(db, { memory })),
                song.key,
                !song.path,
              )
            : nav.go("song", { table: "parts", id: item.id })
        }
      />
    </Page>
  );
}
function PlaybackHere({
  part,
}: {
  part: Pick<store.Part, "kind" | "path"> & Partial<store.Part>;
}) {
  const { settings, p } = useLook();
  return (
    <Playback
      p={p}
      part={part}
      volume={settings.muted ? 0 : settings.master / 100}
      unmute={() =>
        settingsChange.run({ muted: false, master: settings.master || 65 })
      }
    />
  );
}
export function CapturePage({
  memory,
  voice,
}: {
  memory: number;
  voice: boolean;
}) {
  const nav = useNav();
  const { feel } = useLook();
  const [m] = nav.db.getAllSync<{ title: string }>(
    "SELECT title FROM memories WHERE id=?",
    memory,
  );
  if (!m) return null;
  return (
    <Page
      title={voice ? "Say it as it comes" : "Through your eyes"}
      eyebrow={"For " + m.title}
    >
      <Capture
        voice={voice}
        save={async (media) => {
          try {
            const id = await store.attach(nav.db, files, memory, media);
            nav.refresh();
            nav.back();
            feel("keep");
            toast("Kept in " + m.title, {
              label: "Add details",
              act: () => nav.go("details", { table: "parts", id }),
            });
            return true;
          } catch {
            toast("That didn’t save. Check the free space and try again.");
            return false;
          }
        }}
        hold={async (media) => {
          const key = await store.holdVoice(nav.db, files, memory, media);
          nav.refresh();
          nav.swap("held", { key });
        }}
      />
    </Page>
  );
}
// A recording that a call or a locked screen cut short.
export function Held({ id }: { id: string }) {
  const nav = useNav();
  const { feel } = useLook();
  const held = store.draft(nav.db, id);
  const [m] = held
    ? nav.db.getAllSync<{ title: string }>(
        "SELECT title FROM memories WHERE id=?",
        held.memory,
      )
    : [];
  if (!held?.path || !m) return null;
  return (
    <Page title="You were saying…" eyebrow={"For " + m.title}>
      <Copy>
        Your recording stopped when you left Storyview. What you’d said is safe.
        Listen, then decide.
      </Copy>
      <PlaybackHere part={{ kind: "voice", path: held.path }} />
      <Bubble
        kind="solid"
        label="Keep in this memory"
        press={() => {
          if (!nav.save(() => store.keepVoice(nav.db, id))) return;
          feel("keep");
          nav.swap("memory", { id: held.memory });
          toast("Kept in " + m.title);
        }}
      />
      <Bubble
        kind="soft"
        label="Keep it and record more"
        press={() => {
          if (nav.save(() => store.keepVoice(nav.db, id)))
            nav.swap("capture", { memory: held.memory, voice: true });
        }}
      />
      <Bubble
        kind="danger"
        label="Let it go"
        press={() => {
          if (nav.save(() => store.dropDraft(nav.db, id, files))) nav.back();
        }}
      />
    </Page>
  );
}
