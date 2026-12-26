import React, { useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Bubble, Copy, Field, toast, useLook } from "../kit";
import { Page, useNav } from "../nav";
import { Record } from "../Materials";
import * as store from "../store";

// Words are kept as they are written. Back never loses them.
export function Write({
  memory,
  kind,
  part,
}: {
  memory: number;
  kind: "note" | "letter";
  part?: number;
}) {
  const nav = useNav();
  const { db } = nav;
  const { p, fonts, feel } = useLook();
  const key = part ? "edit:" + part : kind + ":" + memory;
  const [m] = db.getAllSync<{ title: string }>(
    "SELECT title FROM memories WHERE id=?",
    memory,
  );
  const [old] = part
    ? db.getAllSync<store.Part>("SELECT * FROM parts WHERE id=?", part)
    : [];
  const [start] = useState(() => store.draft(db, key)?.body ?? null);
  const original = old?.body ?? "";
  const [text, edit] = useState(start ?? original);
  const latest = useRef(text);
  latest.current = text;
  const done = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stash = () => {
    clearTimeout(timer.current);
    if (done.current) return;
    try {
      if (latest.current === original) store.dropDraft(db, key);
      else store.saveDraft(db, key, memory, kind, latest.current);
    } catch {}
  };
  useEffect(
    () => () => {
      stash();
      if (!done.current && latest.current.trim() && latest.current !== original)
        toast("Your words are waiting on Boards");
      nav.refresh();
    },
    [],
  );
  if (!m) return null;
  const letter = kind === "letter";
  const ink = letter ? "#18372c" : p.ink;
  return (
    <Page
      eyebrow={"For " + m.title}
      title={letter ? "A letter" : "A few words"}
      action={
        <Bubble
          kind="solid"
          label={part ? "Save" : "Keep"}
          disabled={!text.trim()}
          press={() => {
            const value = text.trim();
            let undo: (() => void) | undefined;
            const ok = nav.save(() =>
              store.transaction(db, () => {
                if (part) {
                  store.revise(db, part, value);
                  undo = () => store.revise(db, part, original);
                } else if (letter) store.addLetter(db, memory, value);
                else store.write(db, memory, value);
                store.dropDraft(db, key);
              }),
            );
            if (!ok) return;
            done.current = true;
            clearTimeout(timer.current);
            feel("keep");
            nav.back();
            toast(
              part ? "Changed" : "Kept in " + m.title,
              undo && { act: () => nav.save(undo!) },
            );
          }}
        />
      }
    >
      {start !== null && start !== original && (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Copy style={{ flex: 1 }}>Picked up where you left off.</Copy>
          <Bubble
            label={part ? "Use the saved words" : "Start fresh"}
            press={() => edit(original)}
          />
        </View>
      )}
      <TextInput
        autoFocus
        multiline
        accessibilityLabel={letter ? "Your letter" : "Your words"}
        placeholder={letter ? "Dear…" : "What stayed with you?"}
        placeholderTextColor={letter ? "#6b6650" : p.soft}
        value={text}
        onChangeText={(v) => {
          edit(v);
          clearTimeout(timer.current);
          timer.current = setTimeout(stash, 400);
        }}
        style={{
          minHeight: 260,
          textAlignVertical: "top",
          color: ink,
          fontFamily: fonts ? (letter ? "Hand" : "Italic") : undefined,
          fontSize: letter ? 27 : 23,
          lineHeight: letter ? 36 : 34,
          padding: 24,
          borderRadius: 26,
          backgroundColor: letter ? "#F6E8CD" : p.wash,
        }}
      />
      <Copy style={{ fontSize: 14 }}>
        Saved as you write. You can leave and come back.
      </Copy>
    </Page>
  );
}
export function SongPage({
  table,
  id,
}: {
  table: "boards" | "memories" | "parts";
  id: number;
}) {
  const nav = useNav();
  const { p } = useLook();
  const [row] = nav.db.getAllSync<store.Song>(
    `SELECT song,url FROM ${table} WHERE id=?`,
    id,
  );
  const [title, name] = useState(row?.song || "");
  const [url, link] = useState(row?.url || "");
  const [wrong, warn] = useState("");
  if (!row) return null;
  return (
    <Page
      title="A song for it"
      action={
        <Bubble
          kind="solid"
          label="Save"
          disabled={!title.trim() || !url.trim()}
          press={() => {
            try {
              store.setSong(nav.db, table, id, title.trim(), url.trim());
            } catch {
              return warn(
                "That link doesn’t look complete. Copy it again from your music app. It should begin with https://",
              );
            }
            nav.refresh();
            nav.back();
            toast(title.trim() + " is part of it now");
          }}
        />
      }
    >
      <View style={{ alignItems: "center" }}>
        <Record size={120} />
      </View>
      <Copy>
        In Spotify, YouTube Music or another app, choose Share, then Copy link.
        Nothing plays or loads until you ask.
      </Copy>
      <Field
        label="Song title"
        placeholder="What is it called?"
        value={title}
        onChangeText={name}
      />
      <Field
        label="Song link"
        placeholder="Paste the link"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        value={url}
        onChangeText={(v) => {
          link(v);
          warn("");
        }}
      />
      {!!wrong && (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: p.ink, fontSize: 16, lineHeight: 24 }}
        >
          {wrong}
        </Text>
      )}
      {row.url && (
        <Bubble
          kind="danger"
          label="Remove this song"
          press={() => {
            const old = row;
            if (!nav.save(() => store.setSong(nav.db, table, id, null, null)))
              return;
            nav.back();
            toast("Song removed", {
              act: () =>
                nav.save(() =>
                  store.setSong(nav.db, table, id, old.song, old.url),
                ),
            });
          }}
        />
      )}
    </Page>
  );
}
