import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearFade } from "./parts";
import { Icon } from "../icons";
import {
  Bubble,
  Card,
  Copy,
  Eyebrow,
  Round,
  Row,
  Settle,
  Title,
  Way,
  askName,
  toast,
  useLook,
} from "../kit";
import {
  BoardCover,
  Landscape,
  Lights,
  preview,
  sampleCover,
} from "../Materials";
import { Page, useHere, useNav } from "../nav";
import * as store from "../store";
import { answer, invitation } from "../visits";
import { askedAbout, wonder, type Wonder } from "../knowledge";
import { cancelNotice } from "../invitations";
import { Mark } from "./Arrival";

const greeting = (hour: number) =>
  hour < 5
    ? "Still awake?"
    : hour < 12
      ? "Good morning"
      : hour < 17
        ? "Good afternoon"
        : hour < 21
          ? "Good evening"
          : "A quiet night";
const draftNames: Record<string, string> = {
  note: "A few words",
  letter: "A letter",
  voice: "A recording",
};
export function Boards() {
  const nav = useNav();
  const { db } = nav;
  const { p, fonts, settings } = useLook();
  const { active } = useHere();
  const [shown, more] = useState(8);
  const boards = db.getAllSync<
    store.Board & {
      cover: string | null;
      illustration: store.Memory["illustration"];
      count: number;
    }
  >(
    `SELECT b.*,(SELECT count(*) FROM memories WHERE board=b.id) count,
 (SELECT path FROM parts JOIN memories m ON parts.memory=m.id WHERE m.board=b.id AND parts.kind='photo' ORDER BY m.id,position LIMIT 1) cover,
 (SELECT illustration FROM memories WHERE board=b.id AND illustration IS NOT NULL ORDER BY id LIMIT 1) illustration
 FROM boards b ORDER BY b.id DESC`,
  );
  const lights = store.moments(db, {}, 6);
  const visit = invitation(db, Date.now());
  const unfinished = store.drafts(db);
  const idea = settings.wonder && !visit ? wonder(db, Date.now()) : null;
  return (
    <Page
      brand={
        <Row style={{ gap: 9, paddingLeft: 8 }}>
          <Mark size={36} color={p.ink} />
          <Text
            style={{
              fontFamily: fonts ? "Lora" : undefined,
              fontSize: 23,
              color: p.ink,
            }}
          >
            Storyview
          </Text>
        </Row>
      }
      action={
        <Round
          label="Settings"
          icon="tune"
          press={() => nav.go("settings", {})}
        />
      }
    >
      <Settle>
        <Landscape>
          <LinearFade />
          <View
            style={{ position: "absolute", left: 20, bottom: 16, right: 20 }}
          >
            <Text
              style={{
                color: "#FFF8E8",
                fontFamily: fonts ? "Italic" : undefined,
                fontSize: 27,
              }}
            >
              {greeting(new Date().getHours())}
            </Text>
            <Text style={{ color: "#FFF8E8", fontSize: 14.5 }}>
              {lights.length
                ? "Each light is one of your memories."
                : "The river is quiet. Nothing is waiting on you."}
            </Text>
          </View>
          <View
            style={[StyleSheet.absoluteFill, { bottom: 66 }]}
            pointerEvents="box-none"
          >
            <Lights
              items={lights}
              active={active}
              open={(id) => nav.go("memory", { id })}
            />
          </View>
        </Landscape>
      </Settle>
      {visit && (
        <Settle order={1}>
          <Card>
            <Copy>After your visit</Copy>
            <Title size={25}>{visit.name}</Title>
            <Copy>What stayed with you?</Copy>
            <Row>
              <Bubble
                kind="solid"
                label="Open a page for it"
                press={() => nav.go("visit", { place: visit.place })}
              />
              <Bubble
                label="Let it pass"
                press={() => {
                  nav.save(() => answer(db, visit, Date.now()));
                  cancelNotice(visit.notice);
                  toast("That’s all right.");
                }}
              />
            </Row>
          </Card>
        </Settle>
      )}
      {!visit && boards.length > 0 && (
        <Settle order={1}>
          {idea ? (
            <Card>
              <Row style={{ gap: 9 }}>
                <Icon name="spark" size={20} color={p.glow} />
                <Copy style={{ fontSize: 14.5 }}>{idea.why}</Copy>
              </Row>
              <Text
                style={{
                  color: p.ink,
                  fontFamily: fonts ? "Italic" : undefined,
                  fontSize: 20,
                  lineHeight: 29,
                }}
              >
                {idea.line}
              </Text>
              <Row>
                <Bubble
                  kind="solid"
                  label="Tell Firefly"
                  press={() => wander(nav, idea)}
                />
                <Bubble
                  label="Not now"
                  press={() =>
                    nav.save(() => askedAbout(db, idea.memory, Date.now()))
                  }
                />
              </Row>
            </Card>
          ) : (
            <Way
              icon="spark"
              label="Talk with Firefly"
              detail="About anything you’ve kept"
              press={() =>
                nav.go("firefly", {
                  subject: { kind: "all", name: "Firefly", memories: [] },
                })
              }
            />
          )}
        </Settle>
      )}
      {unfinished.slice(0, 2).map((d) => (
        <Settle key={d.key} order={1}>
          <Bubble
            kind="bare"
            label={`Continue ${draftNames[d.kind]} for ${d.title}`}
            press={() => {
              if (d.kind === "voice") return nav.go("held", { key: d.key });
              const part = d.key.startsWith("edit:")
                ? Number(d.key.slice(5))
                : undefined;
              nav.go("write", {
                memory: d.memory,
                kind: d.kind as "note" | "letter",
                ...(part ? { part } : {}),
              });
            }}
          >
            <Card
              style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
            >
              <Icon name={d.kind === "voice" ? "mic" : "quill"} color={p.ink} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: p.ink, fontSize: 17 }}>
                  Pick up where you left off
                </Text>
                <Copy style={{ fontSize: 14.5 }}>
                  {draftNames[d.kind] + " for " + d.title}
                </Copy>
              </View>
              <Icon name="next" color={p.soft} size={18} />
            </Card>
          </Bubble>
        </Settle>
      ))}
      <Row style={{ justifyContent: "space-between", marginTop: 6 }}>
        <Title size={29}>My boards</Title>
        <Bubble
          kind="soft"
          icon="plus"
          label="New board"
          press={() => newBoard(nav)}
        />
      </Row>
      {!boards.length && (
        <Copy>
          A board gathers memories that belong together, like a place, a person
          or a summer. Make one, or look around a sample first.
        </Copy>
      )}
      {boards.slice(0, shown).map((b, i) => (
        <Settle key={b.id} order={i + 2}>
          <Bubble
            kind="bare"
            label={b.title + ", " + many(b.count)}
            press={() => nav.go("board", { id: b.id })}
          >
            <BoardCover
              title={b.title}
              detail={many(b.count)}
              source={preview(b.cover, b.illustration)}
            />
          </Bubble>
        </Settle>
      ))}
      {boards.length > shown && (
        <Bubble
          kind="soft"
          label={`Show ${Math.min(8, boards.length - shown)} more`}
          press={() => more(shown + 8)}
        />
      )}
      {!boards.length && (
        <Bubble
          kind="bare"
          label="Look around a sample board, By the river"
          press={() => copySample(nav)}
        >
          <BoardCover
            title="By the river"
            detail="A sample to look around in"
            source={sampleCover}
          />
        </Bubble>
      )}
      <Row style={{ gap: 8, marginTop: 10, flexWrap: "nowrap" }}>
        <Icon name="lock" color={p.soft} size={18} />
        <Copy style={{ fontSize: 14, lineHeight: 21, flex: 1 }}>
          Kept only on this phone. If it’s lost or the app is removed, memories
          go too.
        </Copy>
        <Bubble label="Back up" press={() => nav.go("backup", {})} />
      </Row>
    </Page>
  );
}
export const many = (n: number) =>
  n === 0 ? "Still empty" : n === 1 ? "1 memory" : n + " memories";
type Nav = ReturnType<typeof useNav>;
// Firefly asked first. The question opens the conversation about that memory.
export function wander(nav: Nav, idea: Wonder) {
  nav.save(() => askedAbout(nav.db, idea.memory, Date.now()));
  nav.go("firefly", {
    subject: {
      kind: "memory",
      id: idea.memory,
      name: idea.title,
      memories: [idea.memory],
    },
    opener: idea.line,
  });
}
export function newBoard(nav: Nav, then?: (id: number) => void) {
  askName({
    title: "A new board",
    body: "A place, a person, a summer. You can rename it any time.",
    placeholder: "By the river",
    action: "Make this board",
    save: (title) => {
      let id = 0;
      if (nav.save(() => (id = store.addBoard(nav.db, title))))
        then ? then(id) : nav.go("board", { id });
    },
  });
}
export function copySample(nav: Nav) {
  let id = 0;
  if (nav.save(() => (id = store.demoCopy(nav.db)))) nav.go("board", { id });
}
