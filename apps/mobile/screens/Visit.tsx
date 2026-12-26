import React from "react";
import { View } from "react-native";
import { Bubble, Copy, Drift, Row, Title, toast, useLook } from "../kit";
import { Icon } from "../icons";
import { Landscape } from "../Materials";
import { Page, useNav } from "../nav";
import { cancelNotice } from "../invitations";
import * as store from "../store";
import { answer, type Visit } from "../visits";
import { newBoard } from "./Boards";

export function VisitPage({ place }: { place: number }) {
  const nav = useNav();
  const { db } = nav;
  const { p } = useLook();
  const [row] = db.getAllSync<store.Place>(
    "SELECT * FROM places WHERE id=?",
    place,
  );
  if (!row) return null;
  const close = () => {
    const [visit] = db.getAllSync<Visit>(
      "SELECT * FROM visits WHERE place=?",
      place,
    );
    if (visit) {
      cancelNotice(visit.notice);
      nav.save(() => answer(db, visit, Date.now()));
    }
  };
  const begin = (kind: "voice" | "note" | "camera") => {
    // The board that already knows this place, or the most recent one.
    const [board] = db.getAllSync<{ id: number }>(
      "SELECT b.id FROM boards b ORDER BY EXISTS(SELECT 1 FROM memories WHERE board=b.id AND place_id=?) DESC,b.id DESC LIMIT 1",
      place,
    );
    const start = (id: number) => {
      const stamp = store.now();
      let memory = 0;
      const ok = nav.save(() => {
        memory = store.addMemory(
          db,
          id,
          row.name + ", " + store.when(stamp.slice(0, 7)),
        );
        store.details(db, "memories", memory, stamp, row.name, null);
      });
      if (!ok) return;
      close();
      nav.swap("memory", { id: memory });
      if (kind === "note") nav.go("write", { memory, kind });
      else nav.go("capture", { memory, voice: kind === "voice" });
    };
    if (board) start(board.id);
    else newBoard(nav, start);
  };
  const way = (
    kind: "voice" | "note" | "camera",
    icon: "mic" | "quill" | "camera",
    label: string,
  ) => (
    <Bubble
      kind="bare"
      label={label}
      press={() => begin(kind)}
      inner={{ alignItems: "center", gap: 10 }}
    >
      <View
        style={{
          width: 88,
          height: 88,
          borderRadius: 44,
          backgroundColor: kind === "voice" ? p.accent : p.wash,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon
          name={icon}
          size={36}
          color={kind === "voice" ? p.paper : p.ink}
        />
      </View>
      <Copy style={{ color: p.ink }}>{label}</Copy>
    </Bubble>
  );
  return (
    <Page>
      <Landscape />
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 14 }}>
        <Copy>After your visit</Copy>
        <Title size={36} style={{ textAlign: "center" }}>
          {row.name}
        </Title>
        <Title size={22} style={{ textAlign: "center", color: p.soft }}>
          What stayed with you today?
        </Title>
      </View>
      <Drift distance={3} tilt={0}>
        <Row style={{ justifyContent: "space-evenly" }}>
          {way("voice", "mic", "Say it")}
          {way("note", "quill", "Write it")}
          {way("camera", "camera", "Show it")}
        </Row>
      </Drift>
      <Bubble
        label="Nothing today, and that’s fine"
        press={() => {
          close();
          nav.back();
          toast("The place will keep.");
        }}
      />
    </Page>
  );
}
