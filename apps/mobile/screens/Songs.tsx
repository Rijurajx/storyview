import React, { useState } from "react";
import { View } from "react-native";
import { Bubble, Card, Copy, Empty, Round, Row, Title, Way } from "../kit";
import { recordShelf, playerFor } from "../context";
import { Record } from "../Materials";
import { Page, useNav } from "../nav";

const page = 10;
export function Songs() {
  const nav = useNav();
  const { db } = nav;
  const [shown, more] = useState(page);
  const shelf = recordShelf(db);
  return (
    <Page brand={<Title style={{ paddingLeft: 8 }}>Songs</Title>}>
      {!shelf.length && (
        <Empty icon="songs" title="No songs yet">
          Link a song to a board, a memory or a photo, or add music from your
          files with ＋. It will wait here, beside everything it belongs to.
        </Empty>
      )}
      {shelf.slice(0, shown).map((group) => {
        const song = group[0];
        return (
          <Card
            key={
              (song.url || "file") +
              song.part +
              "-" +
              song.memory +
              "-" +
              song.board
            }
          >
            <Row style={{ gap: 16, flexWrap: "nowrap" }}>
              <Record size={64} />
              <Title size={22} style={{ flex: 1 }}>
                {song.title}
              </Title>
              <Round
                label={"Listen to " + song.title}
                icon="play"
                fill
                solid
                press={() =>
                  song.url
                    ? nav.go("online", { title: song.title, url: song.url })
                    : nav.go("media", { memory: song.memory, part: song.part })
                }
              />
            </Row>
            <View>
              {group.map((x, i) => (
                <Way
                  key={i}
                  icon={x.memory ? "image" : "boards"}
                  label={x.description}
                  press={() =>
                    x.part
                      ? nav.go("media", { memory: x.memory, part: x.part })
                      : x.memory
                        ? nav.go("memory", { id: x.memory })
                        : nav.go("board", { id: x.board })
                  }
                />
              ))}
              <Way
                icon="spark"
                label="Talk to this song"
                detail="An imagined voice, on this phone only"
                press={() =>
                  nav.go("firefly", {
                    subject: {
                      kind: "song",
                      name: song.title,
                      identity: song.url
                        ? playerFor(song.url)?.src || song.url
                        : "file-" + song.part,
                      memories: group.flatMap((x) =>
                        x.memory
                          ? [x.memory]
                          : db
                              .getAllSync<{ id: number }>(
                                "SELECT id FROM memories WHERE board=?",
                                x.board,
                              )
                              .map((m) => m.id),
                      ),
                    },
                  })
                }
              />
            </View>
          </Card>
        );
      })}
      {shelf.length > shown && (
        <Bubble
          kind="soft"
          label={`Show ${Math.min(page, shelf.length - shown)} more`}
          press={() => more(shown + page)}
        />
      )}
      {shelf.length > 0 && (
        <Copy style={{ fontSize: 14 }}>
          Online songs open only when you ask.
        </Copy>
      )}
    </Page>
  );
}
