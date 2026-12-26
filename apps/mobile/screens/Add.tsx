import React from "react";
import { Text, View } from "react-native";
import {
  Bubble,
  Copy,
  Eyebrow,
  Title,
  Way,
  askName,
  sheet,
  toast,
  useLook,
} from "../kit";
import { Icon, type IconName } from "../icons";
import { files } from "../library";
import { chooseMedia, hasGalleries, type From } from "../media";
import type { useNav } from "../nav";
import { Alert } from "../kit";
import * as store from "../store";
import { newBoard } from "./Boards";

type Nav = ReturnType<typeof useNav>;
// A name is asked for once, and today's date is a good enough one.
export function newMemory(
  nav: Nav,
  board: number,
  then: (id: number) => void = (id) => nav.go("memory", { id }),
) {
  const [b] = nav.db.getAllSync<store.Board>(
    "SELECT * FROM boards WHERE id=?",
    board,
  );
  askName({
    title: "What shall we call it?",
    body:
      "A new memory in " + b.title + ". Leave it empty to use today’s date.",
    placeholder: "Paper boats",
    action: "Begin",
    optional: true,
    save: (title) => {
      let id = 0;
      const day = store.now().slice(0, 10);
      if (
        nav.save(() => {
          id = store.addMemory(nav.db, board, title || store.when(day));
        })
      )
        then(id);
    },
  });
}
const ways: [string, IconName, string][] = [
  ["camera", "camera", "Camera"],
  ["photos", "image", "Photos"],
  ["voice", "mic", "Voice"],
  ["note", "quill", "A few words"],
  ["letter", "letter", "A letter"],
  ["music", "song", "Music"],
];
export function addSheet(
  nav: Nav,
  from: { board?: number; memory?: number } = {},
) {
  const { db } = nav;
  const [memory] = from.memory
    ? db.getAllSync<{ id: number; title: string; board: number }>(
        "SELECT id,title,board FROM memories WHERE id=?",
        from.memory,
      )
    : [];
  const [board] = db.getAllSync<store.Board>(
    from.board || memory
      ? "SELECT * FROM boards WHERE id=?"
      : "SELECT * FROM boards WHERE id>? ORDER BY id DESC LIMIT 1",
    memory?.board ?? from.board ?? 0,
  );
  if (!board) return newBoard(nav, (id) => addSheet(nav, { board: id }));
  const start = (kind: string) => {
    sheet.close();
    const go = (id: number) => {
      if (!memory) nav.go("memory", { id });
      if (kind === "camera" || kind === "voice")
        nav.go("capture", { memory: id, voice: kind === "voice" });
      else if (kind === "note" || kind === "letter")
        nav.go("write", { memory: id, kind });
      else if (kind === "music") nav.go("music", { memory: id });
      else void pick(nav, id, kind as From);
    };
    if (memory) go(memory.id);
    else newMemory(nav, board.id, go);
  };
  sheet.open(() => (
    <View style={{ gap: 16 }}>
      <View>
        <Title size={27}>Keep something</Title>
        <Copy>
          {memory
            ? `In ${memory.title}, on ${board.title}`
            : `As a new memory on ${board.title}`}
        </Copy>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 10 }}>
        {ways.map(([kind, icon, label]) => (
          <Tile
            key={kind}
            icon={icon}
            label={label}
            press={() => start(kind)}
          />
        ))}
      </View>
      <View>
        {hasGalleries() && (
          <Way
            icon="image"
            label="Google Photos or another gallery"
            detail="Opens the gallery you choose"
            press={() => start("gallery")}
          />
        )}
        <Way
          icon="file"
          label="Files"
          detail="Photos, videos and recordings from any folder"
          press={() => start("files")}
        />
        {memory && (
          <Way
            icon="song"
            label="Give it a song"
            press={() => {
              sheet.close();
              nav.go("song", { table: "memories", id: memory.id });
            }}
          />
        )}
        <Way
          icon="boards"
          label="Put it somewhere else"
          press={() => elsewhere(nav)}
        />
      </View>
    </View>
  ));
}
function Tile({
  icon,
  label,
  press,
}: {
  icon: IconName;
  label: string;
  press: () => void;
}) {
  const { p } = useLook();
  return (
    <Bubble
      kind="bare"
      label={label}
      press={press}
      style={{ width: "33.33%" }}
      inner={{ alignItems: "center", gap: 7, paddingVertical: 6 }}
    >
      <View
        style={{
          width: 72,
          height: 72,
          borderRadius: 36,
          backgroundColor: p.wash,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} color={p.ink} size={30} />
      </View>
      <Text style={{ color: p.ink, fontSize: 14.5, textAlign: "center" }}>
        {label}
      </Text>
    </Bubble>
  );
}
function elsewhere(nav: Nav) {
  const boards = nav.db.getAllSync<store.Board>(
    "SELECT * FROM boards ORDER BY id DESC",
  );
  const recent = nav.db.getAllSync<{
    id: number;
    title: string;
    collection: string;
  }>(
    "SELECT m.id,m.title,b.title collection FROM memories m JOIN boards b ON b.id=m.board ORDER BY m.id DESC LIMIT 6",
  );
  sheet.open(() => (
    <View>
      <Title size={26}>Where does it belong?</Title>
      <Eyebrow>A new memory on</Eyebrow>
      {boards.slice(0, 12).map((b) => (
        <Way
          key={b.id}
          icon="boards"
          label={b.title}
          press={() => addSheet(nav, { board: b.id })}
        />
      ))}
      <Way
        icon="plus"
        label="A new board"
        press={() => newBoard(nav, (id) => addSheet(nav, { board: id }))}
      />
      {recent.length > 0 && <Eyebrow>Add to a recent memory</Eyebrow>}
      {recent.map((m) => (
        <Way
          key={m.id}
          icon="image"
          label={m.title}
          detail={m.collection}
          press={() => addSheet(nav, { memory: m.id })}
        />
      ))}
    </View>
  ));
}
export async function pick(nav: Nav, memory: number, from: From) {
  nav.quiet();
  nav.busy(true);
  try {
    const items = await chooseMedia(from);
    let failed = 0,
      last = 0;
    for (const item of items)
      try {
        last = await store.attach(nav.db, files, memory, item);
      } catch {
        failed++;
      }
    nav.refresh();
    const kept = items.length - failed;
    if (kept)
      toast(kept === 1 ? "Kept" : kept + " things kept", {
        label: "Add details",
        ...(kept === 1 && {
          act: () => nav.go("details", { table: "parts", id: last }),
        }),
      });
    if (failed)
      Alert.alert(
        failed === 1
          ? "One file couldn’t be added"
          : failed + " files couldn’t be added",
        "Try a standard JPEG, MP4, M4A, MP3 or WAV, and check there’s free space on this phone.",
      );
  } catch {
    Alert.alert(
      "Your files didn’t open",
      "Try again, or add a few words for now.",
    );
  } finally {
    nav.busy(false);
  }
}
