import React from "react";
import { Text, View } from "react-native";
import {
  Alert,
  Bubble,
  Chip,
  Copy,
  Dots,
  Empty,
  Eyebrow,
  Round,
  Row,
  Settle,
  Title,
  Way,
  askName,
  sheet,
  toast,
  useLook,
} from "../kit";
import { Icon } from "../icons";
import { Print, Record, SamplePhoto, Stationery } from "../Materials";
import { Page, useNav } from "../nav";
import { files, photo } from "../library";
import { playlist, tracks, type Track } from "../context";
import * as store from "../store";
import { listen } from "./sound";
import { seasonIcon, tint } from "./parts";
import { farewell, thread, threadMenu } from "./Board";

const kinds: Record<string, string> = {
  video: "Video",
  voice: "Voice note",
  audio: "A song or recording",
  photo: "Photo",
  note: "Words",
  letter: "Letter",
};
export function Memory({ id }: { id: number }) {
  const nav = useNav();
  const { db } = nav;
  const { p, fonts } = useLook();
  const [m] = db.getAllSync<
    store.Memory & { place: string | null; collection: string }
  >(
    "SELECT m.*,p.name place,b.title collection FROM memories m JOIN boards b ON b.id=m.board LEFT JOIN places p ON p.id=m.place_id WHERE m.id=?",
    id,
  );
  if (!m) return null;
  const parts = db.getAllSync<store.Part & { place: string | null }>(
    "SELECT a.*,p.name place FROM parts a LEFT JOIN places p ON p.id=a.place_id WHERE memory=? ORDER BY position",
    id,
  );
  const shelf = db.getAllSync<{ id: number; title: string }>(
    "SELECT id,title FROM memories WHERE board=? ORDER BY id",
    m.board,
  );
  const edges = db.getAllSync<{ a: number; b: number; note: string | null }>(
    "SELECT a,b,note FROM threads WHERE a=?1 OR b=?1",
    id,
  );
  const songs = playlist(tracks(db, { memory: id }));
  const own = tracks(db, { memory: id }).find((t) => !t.part);
  const at = shelf.findIndex((x) => x.id === id);
  const before = shelf[at - 1],
    after = shelf[at + 1];
  const details = () => nav.go("details", { table: "memories", id });
  return (
    <Page title={m.title} menu={() => memoryMenu(nav, m)}>
      <Row>
        <Chip
          icon="clock"
          label={store.when(m.stamp) || "When?"}
          press={details}
        />
        <Chip icon="places" label={m.place || "Where?"} press={details} />
        <Chip
          icon={m.season ? seasonIcon(m.season) : "sun"}
          label={m.season || "Season"}
          press={() => seasonSheet(nav, m)}
        />
        <Chip
          dot={m.feeling ? tint[m.feeling] : p.line}
          label={m.feeling || "Feeling"}
          press={() => feelingSheet(nav, m)}
        />
      </Row>
      <SamplePhoto kind={m.illustration} />
      {!parts.length && !m.illustration && (
        <Empty title="Waiting for its first piece">
          Tap ＋ to add a photo, a voice or a few words. One small thing is
          enough.
        </Empty>
      )}
      {parts.map((part, i) => {
        const line = [store.when(part.stamp), part.place]
          .filter(Boolean)
          .join(" · ");
        const options = () => partMenu(nav, part, parts, i);
        return (
          <Settle key={part.id} order={i}>
            {part.path ? (
              <Bubble
                kind="bare"
                label={
                  (part.kind === "audio" ? "Play " : "Open ") +
                  (
                    kinds[part.kind] +
                    ", " +
                    (part.caption || i + 1)
                  ).toLowerCase()
                }
                press={() => {
                  nav.quiet();
                  // A song plays where you are. Everything else opens.
                  if (part.kind === "audio")
                    return listen(nav, songs, "file-" + part.path, false);
                  nav.go("media", { memory: id, part: part.id });
                }}
                hold={options}
              >
                {part.kind === "photo" ? (
                  <Print source={{ uri: photo(part.path).uri }} />
                ) : (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 14,
                      padding: 12,
                      paddingRight: 20,
                      borderRadius: 40,
                      backgroundColor: p.wash,
                    }}
                  >
                    {part.kind === "audio" ? (
                      <Record size={52} />
                    ) : (
                      <View
                        style={{
                          width: 52,
                          height: 52,
                          borderRadius: 26,
                          backgroundColor: p.accent,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Icon name="play" fill color={p.paper} size={22} />
                      </View>
                    )}
                    <Text
                      numberOfLines={2}
                      style={{ color: p.ink, fontSize: 17, flex: 1 }}
                    >
                      {(part.kind === "audio"
                        ? part.caption?.split("\n")[0]
                        : part.caption) || kinds[part.kind]}
                    </Text>
                  </View>
                )}
              </Bubble>
            ) : part.kind === "letter" ? (
              <Stationery body={part.body || ""} />
            ) : (
              <Text
                selectable
                style={{
                  fontFamily: fonts ? "Italic" : undefined,
                  color: p.ink,
                  fontSize: 23,
                  lineHeight: 33,
                }}
              >
                {part.body}
              </Text>
            )}
            <Row style={{ flexWrap: "nowrap", marginTop: 2 }}>
              <View style={{ flex: 1 }}>
                {part.kind === "photo" && part.caption && (
                  <Text style={{ color: p.ink, fontSize: 16, lineHeight: 23 }}>
                    {part.caption}
                  </Text>
                )}
                {part.kind !== "audio" && part.song && (
                  <LinkedSong
                    nav={nav}
                    song={tracks(db, { part: part.id }).find(
                      (t) => t.url || t.path !== part.path,
                    )}
                    all={songs}
                  />
                )}
                {!!line && <Copy style={{ fontSize: 14 }}>{line}</Copy>}
              </View>
              <Bubble
                label={"Options, " + kinds[part.kind].toLowerCase()}
                press={options}
                inner={{ paddingHorizontal: 12 }}
              >
                <Icon name="more" size={22} color={p.soft} />
              </Bubble>
            </Row>
          </Settle>
        );
      })}
      {own && (
        <Way
          icon="song"
          label={own.title}
          detail={
            songs.length > 1
              ? "This memory’s song, and " + (songs.length - 1) + " more"
              : "This memory’s song"
          }
          end="play"
          press={() => listen(nav, songs, own.key)}
        />
      )}
      {edges.length > 0 && <Eyebrow>Threads from here</Eyebrow>}
      {edges.map((e) => {
        const other = shelf.find((x) => x.id === (e.a === id ? e.b : e.a))!;
        return (
          <Row key={other.id} style={{ flexWrap: "nowrap" }}>
            <View style={{ flex: 1 }}>
              <Way
                icon="thread"
                label={other.title}
                detail={e.note}
                press={() => nav.go("memory", { id: other.id })}
                end={null}
              />
            </View>
            <Round
              label={"Options for the thread to " + other.title}
              icon="more"
              press={() => threadMenu(nav, m.board, e, shelf)}
            />
          </Row>
        );
      })}
      <Bubble
        kind="soft"
        icon="spark"
        label="Sit with this memory"
        hint="Talk with Firefly about it, on this phone"
        press={() =>
          nav.go("firefly", {
            subject: { kind: "memory", id, name: m.title, memories: [id] },
          })
        }
      />
      {shelf.length > 1 && (
        <View style={{ gap: 10, marginTop: 12 }}>
          <Copy center style={{ fontSize: 14 }}>
            {`${at + 1} of ${shelf.length} on ${m.collection}`}
          </Copy>
          <Dots count={shelf.length} at={at} />
          <Row style={{ justifyContent: "space-between", flexWrap: "nowrap" }}>
            {[before, after].map((x, i) => (
              <View key={i} style={{ flex: 1 }}>
                {x && (
                  <Bubble
                    label={(i ? "Next, " : "Previous, ") + x.title}
                    press={() => {
                      nav.quiet();
                      nav.swap("memory", { id: x.id }, i ? 1 : -1);
                    }}
                    inner={{
                      justifyContent: i ? "flex-end" : "flex-start",
                      paddingHorizontal: 6,
                    }}
                  >
                    {!i && <Icon name="back" size={19} color={p.soft} />}
                    <Text
                      numberOfLines={1}
                      style={{ color: p.ink, fontSize: 15.5, flexShrink: 1 }}
                    >
                      {x.title}
                    </Text>
                    {!!i && <Icon name="next" size={19} color={p.soft} />}
                  </Bubble>
                )}
              </View>
            ))}
          </Row>
        </View>
      )}
    </Page>
  );
}
type Nav = ReturnType<typeof useNav>;
// The song someone tied to this very photo.
function LinkedSong({
  nav,
  song,
  all,
}: {
  nav: Nav;
  song?: Track;
  all: Track[];
}) {
  if (!song) return null;
  return (
    <Chip
      icon="play"
      label={song.title}
      press={() => listen(nav, all, song.key, !song.path)}
    />
  );
}
export function seasonSheet(nav: Nav, m: store.Memory) {
  sheet.open(() => (
    <View style={{ gap: 14 }}>
      <Title size={26}>What season was it?</Title>
      <Copy>However it felt to you. Seasons don’t need a date.</Copy>
      <Row>
        {store.seasons.map((s) => (
          <Chip
            key={s}
            icon={seasonIcon(s)}
            label={s}
            on={m.season === s}
            press={() => {
              sheet.close();
              nav.save(() => store.mark(nav.db, m.id, s, m.feeling));
            }}
          />
        ))}
      </Row>
      {m.season && (
        <Bubble
          label="Leave it open"
          press={() => {
            sheet.close();
            nav.save(() => store.mark(nav.db, m.id, null, m.feeling));
          }}
        />
      )}
    </View>
  ));
}
export function feelingSheet(nav: Nav, m: store.Memory) {
  sheet.open(() => (
    <View style={{ gap: 14 }}>
      <Title size={26}>How does it feel to hold?</Title>
      <Copy>
        Only if you’d like to say. It stays on this phone. Firefly knows it too,
        so it can be gentle, unless this board is private.
      </Copy>
      <Row>
        {store.feelings.map((f) => (
          <Chip
            key={f}
            dot={tint[f]}
            label={f}
            on={m.feeling === f}
            press={() => {
              sheet.close();
              nav.save(() => store.mark(nav.db, m.id, m.season, f));
            }}
          />
        ))}
      </Row>
      {m.feeling && (
        <Bubble
          label="Leave it unsaid"
          press={() => {
            sheet.close();
            nav.save(() => store.mark(nav.db, m.id, m.season, null));
          }}
        />
      )}
    </View>
  ));
}
function memoryMenu(nav: Nav, m: store.Memory) {
  const { db } = nav;
  const others = db.getAllSync<{ id: number; title: string }>(
    "SELECT id,title FROM memories WHERE board=? AND id<>? AND NOT EXISTS(SELECT 1 FROM threads WHERE (a=memories.id AND b=?2) OR (b=memories.id AND a=?2)) ORDER BY id",
    m.board,
    m.id,
  );
  sheet.open(() => (
    <View>
      <Title size={26} style={{ marginBottom: 8 }}>
        {m.title}
      </Title>
      <Way
        icon="pencil"
        label="Rename"
        press={() =>
          askName({
            title: "Rename this memory",
            value: m.title,
            placeholder: "Paper boats",
            action: "Save name",
            save: (t) =>
              void nav.save(() => store.rename(db, "memories", m.id, t)),
          })
        }
      />
      <Way
        icon="clock"
        label="Date & place"
        press={() => {
          sheet.close();
          nav.go("details", { table: "memories", id: m.id });
        }}
      />
      <Way
        icon="song"
        label={m.url ? "Change its song" : "Give it a song"}
        press={() => {
          sheet.close();
          nav.go("song", { table: "memories", id: m.id });
        }}
      />
      {others.length > 0 && (
        <Way
          icon="thread"
          label="Tie a thread to another memory"
          press={() =>
            sheet.open(() => (
              <View>
                <Title size={26}>Which one belongs with it?</Title>
                {others.map((o) => (
                  <Way
                    key={o.id}
                    icon="thread"
                    label={o.title}
                    press={() => thread(nav, m.board, m.id, o.id, [])}
                  />
                ))}
              </View>
            ))
          }
        />
      )}
      <Way
        icon="trash"
        danger
        label="Delete memory"
        end={null}
        press={() =>
          Alert.alert(
            "Delete " + m.title + "?",
            "Everything inside it goes too. Originals in your gallery stay.",
            [
              {
                text: "Delete memory",
                style: "destructive",
                onPress: () => {
                  let gone: store.Removal | null = null;
                  if (
                    !nav.save(() => (gone = store.takeMemory(db, files, m.id)))
                  )
                    return;
                  nav.prune();
                  farewell(nav, "Memory deleted", gone!);
                },
              },
              { text: "Keep it", style: "cancel" },
            ],
          )
        }
      />
    </View>
  ));
}
export function partMenu(
  nav: Nav,
  part: store.Part,
  parts: store.Part[],
  i: number,
) {
  const { db } = nav;
  const move = (other: store.Part, label: string) => (
    <Way
      icon={label === "Move up" ? "up" : "down"}
      label={label}
      end={null}
      press={() => {
        sheet.close();
        if (nav.save(() => store.swap(db, part, other)))
          toast("Moved", {
            act: () =>
              nav.save(() =>
                store.swap(
                  db,
                  { ...part, position: other.position },
                  { ...other, position: part.position },
                ),
              ),
          });
      }}
    />
  );
  sheet.open(() => (
    <View>
      <Title size={26} style={{ marginBottom: 8 }}>
        {kinds[part.kind]}
      </Title>
      {!part.path && (
        <Way
          icon="pencil"
          label="Edit the words"
          press={() => {
            sheet.close();
            nav.go("write", {
              memory: part.memory,
              kind: part.kind as "note" | "letter",
              part: part.id,
            });
          }}
        />
      )}
      <Way
        icon="clock"
        label={part.path ? "Caption, date & place" : "Date & place"}
        press={() => {
          sheet.close();
          nav.go("details", { table: "parts", id: part.id });
        }}
      />
      {part.path && (
        <Way
          icon="song"
          label={part.url ? "Change its song" : "Give it a song"}
          detail={part.song}
          press={() => {
            sheet.close();
            nav.go("song", { table: "parts", id: part.id });
          }}
        />
      )}
      {parts[i - 1] && move(parts[i - 1], "Move up")}
      {parts[i + 1] && move(parts[i + 1], "Move down")}
      <Way
        icon="trash"
        danger
        label="Remove"
        detail="You’ll have a moment to undo it."
        end={null}
        press={() => {
          sheet.close();
          let gone: store.Removal | null = null;
          if (!nav.save(() => (gone = store.takePart(db, files, part.id))))
            return;
          nav.prune();
          farewell(nav, kinds[part.kind] + " removed", gone!);
        }}
      />
    </View>
  ));
}
