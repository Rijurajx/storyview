import React, { useState } from "react";
import { View, Text, TextInput } from "react-native";
import { atPlace, type DB } from "./store";
import { Action, type Palette } from "./Details";
export function Places({
  db,
  p,
  open,
  talk,
}: {
  db: DB;
  p: Palette;
  talk: (name: string, ids: number[]) => void;
  open: (board: number, memory: number, part: number) => void;
}) {
  const [name, search] = useState("");
  const [selected, choose] = useState(0);
  const all = db.getAllSync<{ id: number; name: string }>(
    "SELECT id,name FROM places ORDER BY name",
  );
  const matches = all.filter((place) =>
    place.name.toLocaleLowerCase().includes(name.trim().toLocaleLowerCase()),
  );
  const note = (text: string) => (
    <Text style={{ fontSize: 16, lineHeight: 24, color: p.soft }}>{text}</Text>
  );
  if (!all.length)
    return note(
      "Give a memory or a photograph a place name in Date & place. You can revisit it here without sharing your position.",
    );
  const current = matches.find((place) => place.id === selected);
  if (current)
    return (
      <>
        <Action
          label={"‹ All places"}
          press={() => {
            choose(0);
            search("");
          }}
          p={p}
        />
        <Text style={{ color: p.ink, fontSize: 26 }}>{current.name}</Text>
        <Action
          label={"✦ Talk to " + current.name}
          solid
          p={p}
          press={() =>
            talk(
              current.name,
              atPlace(db, selected).map((x) => x.memory),
            )
          }
        />
        {atPlace(db, selected).map((entry, index) => (
          <View
            key={index}
            style={{ borderTopWidth: 1, borderColor: p.soft, paddingTop: 12 }}
          >
            {note([entry.stamp || "Undated", entry.collection].join(" · "))}
            <Action
              p={p}
              label={
                [entry.title, entry.kind, entry.detail]
                  .filter(Boolean)
                  .join(" · ") + " ›"
              }
              press={() => open(entry.board, entry.memory, entry.part || 0)}
            />
          </View>
        ))}
      </>
    );
  return (
    <>
      <TextInput
        accessibilityLabel="Search places"
        value={name}
        onChangeText={search}
        placeholder="Find a place"
        placeholderTextColor={p.soft}
        style={{
          color: p.ink,
          fontSize: 19,
          minHeight: 54,
          borderBottomWidth: 1,
          borderColor: p.soft,
        }}
      />
      {!matches.length && note("No saved place matches that name.")}
      {matches.map((place) => (
        <Action
          key={place.id}
          label={place.name + " ›"}
          p={p}
          press={() => choose(place.id)}
        />
      ))}
    </>
  );
}
