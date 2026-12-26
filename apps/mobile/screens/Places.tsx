import React, { useState } from "react";
import { Linking, View } from "react-native";
import {
  Alert,
  Bubble,
  Card,
  Copy,
  Empty,
  Eyebrow,
  Field,
  Round,
  Title,
  Way,
  askName,
  sheet,
  toast,
  useLook,
} from "../kit";
import { here, turnOff, turnOn } from "../invitations";
import { Page, useNav } from "../nav";
import * as store from "../store";
import { atPlace } from "../store";

const page = 15;
export function Places() {
  const nav = useNav();
  const { db } = nav;
  const [text, search] = useState("");
  const [shown, more] = useState(page);
  const all = db.getAllSync<store.Place & { count: number }>(
    `SELECT p.*,(SELECT count(DISTINCT m.id) FROM memories m LEFT JOIN parts a ON a.memory=m.id WHERE m.place_id=p.id OR a.place_id=p.id) count FROM places p ORDER BY name`,
  );
  const found = all.filter((x) =>
    x.name.toLocaleLowerCase().includes(text.trim().toLocaleLowerCase()),
  );
  const add = () =>
    askName({
      title: "A place you love",
      body: "Call it whatever you call it. No map is needed.",
      placeholder: "Prinsep Ghat",
      action: "Keep this place",
      save: (name) => {
        let id = 0;
        if (nav.save(() => (id = store.keepPlace(db, name))))
          nav.go("place", { id });
      },
    });
  return (
    <Page
      brand={<Title style={{ paddingLeft: 8 }}>Places</Title>}
      action={<Round label="Add a place" icon="plus" press={add} />}
    >
      {all.length > 6 && (
        <Field
          label="Search places"
          placeholder="Find a place"
          value={text}
          onChangeText={(v) => {
            search(v);
            more(page);
          }}
        />
      )}
      {!all.length && (
        <>
          <Empty icon="places" title="Where would you go?">
            Name a place you keep returning to. Its memories will gather here,
            through the years.
          </Empty>
          <Bubble kind="solid" icon="plus" label="Add a place" press={add} />
        </>
      )}
      {found.slice(0, shown).map((x) => (
        <Way
          key={x.id}
          icon="places"
          label={x.name}
          detail={
            (x.count
              ? x.count === 1
                ? "1 memory"
                : x.count + " memories"
              : "Waiting for a memory") + (x.monitor ? " · Invites you" : "")
          }
          press={() => nav.go("place", { id: x.id })}
        />
      ))}
      {found.length > shown && (
        <Bubble
          kind="soft"
          label={`Show ${Math.min(page, found.length - shown)} more`}
          press={() => more(shown + page)}
        />
      )}
      {all.length > 0 && !found.length && (
        <Copy>No place by that name yet.</Copy>
      )}
    </Page>
  );
}
export function PlacePage({ id }: { id: number }) {
  const nav = useNav();
  const { db } = nav;
  const { p } = useLook();
  const [shown, more] = useState(page);
  const [finding, find] = useState(false);
  const [place] = db.getAllSync<store.Place>(
    "SELECT * FROM places WHERE id=?",
    id,
  );
  if (!place) return null;
  const entries = atPlace(db, id);
  const years = store.group(store.traces(db, id), "year");
  return (
    <Page
      title={place.name}
      menu={() =>
        sheet.open(() => (
          <View>
            <Title size={26} style={{ marginBottom: 8 }}>
              {place.name}
            </Title>
            <Way
              icon="pencil"
              label="Rename"
              press={() =>
                askName({
                  title: "Rename this place",
                  value: place.name,
                  placeholder: "Prinsep Ghat",
                  action: "Save name",
                  save: (name) => {
                    try {
                      store.rename(db, "places", id, name);
                      nav.refresh();
                    } catch {
                      toast("Another place already has that name.");
                    }
                  },
                })
              }
            />
            <Way
              icon="trash"
              danger
              label="Remove this place"
              end={null}
              press={() =>
                Alert.alert(
                  "Remove " + place.name + "?",
                  "Its memories stay on their boards, without this place name. This can’t be undone.",
                  [
                    {
                      text: "Remove place",
                      style: "destructive",
                      onPress: async () => {
                        await turnOff(db, id).catch(() => {});
                        if (nav.save(() => store.forgetPlace(db, id)))
                          nav.prune();
                      },
                    },
                    { text: "Keep it", style: "cancel" },
                  ],
                )
              }
            />
          </View>
        ))
      }
    >
      <Copy>
        {years.length
          ? "Kept in " + years.map((y) => y.name).join(", ")
          : "No years here yet"}
      </Copy>
      <Way
        icon="quill"
        label="I was just there"
        detail="Open a page for today’s visit"
        press={() => nav.go("visit", { place: id })}
      />
      {years.length > 0 && (
        <Way
          icon="years"
          label="Then & now"
          detail={
            years.length > 1
              ? `${years[0].name} beside ${years.at(-1)!.name}`
              : "Waiting for a second year"
          }
          press={() => nav.go("years", { place: id })}
        />
      )}
      {entries.length > 0 && (
        <Way
          icon="spark"
          label={"Talk to " + place.name}
          detail="An imagined voice, on this phone only"
          press={() =>
            nav.go("firefly", {
              subject: {
                kind: "place",
                name: place.name,
                memories: [...new Set(entries.map((x) => x.memory))],
              },
            })
          }
        />
      )}
      <Card>
        <Title size={22}>Invite me after a visit</Title>
        <Copy>
          {place.monitor
            ? "On. After you’ve spent a while here and left, one quiet invitation may appear. Never more than once every three days, never at night."
            : "Storyview can notice when you’ve left, then offer one quiet invitation to remember. It’s off unless you turn it on."}
        </Copy>
        <Bubble
          kind={place.monitor ? "soft" : "solid"}
          disabled={finding}
          label={
            finding
              ? "Finding this spot…"
              : place.monitor
                ? "Turn off"
                : "Set this up"
          }
          press={async () => {
            if (place.monitor) {
              await turnOff(db, id);
              nav.refresh();
              return toast("Invitations are off here.");
            }
            setUp(nav, place, find);
          }}
        />
      </Card>
      {entries.length > 0 && <Eyebrow>Everything kept here</Eyebrow>}
      {entries.slice(0, shown).map((e, i) => (
        <Way
          key={i}
          icon={
            e.kind === "photo"
              ? "image"
              : e.kind === "voice"
                ? "mic"
                : e.kind === "letter"
                  ? "letter"
                  : e.kind === "audio"
                    ? "song"
                    : e.kind === "video"
                      ? "play"
                      : "boards"
          }
          label={e.title}
          detail={[store.when(e.stamp) || "No date", e.detail || e.collection]
            .filter(Boolean)
            .join(" · ")}
          press={() =>
            e.part
              ? nav.go("media", { memory: e.memory, part: e.part })
              : nav.go("memory", { id: e.memory })
          }
        />
      ))}
      {entries.length > shown && (
        <Bubble
          kind="soft"
          label={`Show ${Math.min(page, entries.length - shown)} more`}
          press={() => more(shown + page)}
        />
      )}
      {!entries.length && (
        <Copy style={{ color: p.soft }}>
          Give a memory this place name and it will appear here.
        </Copy>
      )}
    </Page>
  );
}
type Nav = ReturnType<typeof useNav>;
function setUp(nav: Nav, place: store.Place, finding: (on: boolean) => void) {
  const { db } = nav;
  const saved = db.getAllSync<{ lat: number; lon: number }>(
    "SELECT lat,lon FROM memories WHERE place_id=?1 AND lat IS NOT NULL UNION ALL SELECT lat,lon FROM parts WHERE place_id=?1 AND lat IS NOT NULL LIMIT 1",
    place.id,
  )[0];
  const spot = place.lat !== null ? { lat: place.lat, lon: place.lon! } : saved;
  const enable = async (lat: number, lon: number) => {
    db.runSync(
      "UPDATE places SET lat=?,lon=?,kept=1 WHERE id=?",
      lat,
      lon,
      place.id,
    );
    const outcome = await turnOn(db, place);
    nav.refresh();
    if (outcome === "on")
      return toast("You’ll be invited after you leave " + place.name);
    Alert.alert(
      "Invitations aren’t on yet",
      {
        notifications:
          "They need permission to show a notification. You can allow it in your phone’s settings, or use “I was just there” instead.",
        location:
          "Your phone needs “Allow all the time” for location, so it can notice you leaving while Storyview is closed. You can change it in settings, or use “I was just there” instead.",
        unavailable:
          "This phone can’t watch for places right now. “I was just there” always works.",
      }[outcome],
      outcome === "unavailable"
        ? undefined
        : [
            {
              text: "Open settings",
              onPress: () => void Linking.openSettings(),
            },
            { text: "Not now", style: "cancel" },
          ],
    );
  };
  Alert.alert(
    "Before you turn this on",
    "Your phone will watch for one circle, 150 metres around this place. Storyview keeps when you arrived and left only until the invitation is answered or three days pass. It never records your route, and nothing leaves this phone. The notification won’t name the place.\n\nYou’ll be asked to allow notifications, then location all the time." +
      (spot ? "" : "\n\nTo mark the spot, you need to be there now."),
    [
      {
        text: spot ? "Continue" : "I’m there now, continue",
        onPress: async () => {
          try {
            if (spot) return await enable(spot.lat, spot.lon);
            finding(true);
            const at = await here().finally(() => finding(false));
            if (!at) throw Error();
            await enable(...at);
          } catch {
            Alert.alert(
              "Couldn’t mark this spot",
              "Location may be off, not allowed, or out of reach indoors. “I was just there” works without it.",
            );
          }
        },
      },
      { text: "Not now", style: "cancel" },
    ],
  );
}
