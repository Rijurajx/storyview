import React, { useEffect } from "react";
import { AppState, Text, View } from "react-native";
import { VideoView, useVideoPlayer } from "expo-video";
import { Action, type Palette } from "./kit";
import type { Track } from "./context";
import { deck, trackOf, useDeck } from "./deck";
import { Record } from "./Materials";
import type { Part } from "./store";
import { photo } from "./library";
const clock = (s = 0) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
type Props = {
  part: Pick<Part, "kind" | "path"> & Partial<Part>;
  p: Palette;
  volume: number;
  unmute: () => void;
};
function AudioClip({ part, p, volume, unmute }: Props) {
  const key = "file-" + part.path;
  const here = useDeck((s) => trackOf(s)?.key === key);
  const playing = useDeck((s) => here && s.playing);
  const time = useDeck((s) => (here ? Math.floor(s.time) : 0));
  const length = useDeck((s) => (here ? s.length : 0));
  const failed = useDeck((s) => here && s.failed);
  const [title, artist] = (part.caption || "").split("\n");
  const track: Track = {
    key,
    board: 0,
    memory: part.memory || 0,
    part: part.id || 0,
    description: part.kind === "voice" ? "Your voice" : "From this phone",
    title: title || (part.kind === "voice" ? "Voice note" : "Recording"),
    artist: artist || null,
    url: null,
    path: part.path!,
    cover: null,
  };
  return (
    <>
      <Record size={120} />
      <Text style={{ color: p.ink, fontSize: 18 }}>
        {clock(time) + (length ? " / " + clock(length) : "")}
      </Text>
      {failed && (
        <Text style={{ color: p.soft, fontSize: 16, textAlign: "center" }}>
          This file can’t be played. Try an unprotected MP3, WAV or M4A.
        </Text>
      )}
      <Action
        p={p}
        solid
        label={!volume ? "Turn sound on" : playing ? "Pause" : "Play"}
        press={() => {
          if (!volume) return unmute();
          if (playing) deck.pause();
          else deck.play([track]);
        }}
      />
    </>
  );
}
function VideoClip({ part, p, volume, unmute }: Props) {
  const player = useVideoPlayer({ uri: photo(part.path!).uri }, (player) => {
    player.volume = volume;
    player.staysActiveInBackground = false;
  });
  useEffect(() => {
    player.volume = volume;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") player.pause();
    });
    // A video and a song never talk over each other.
    const on = player.addListener("playingChange", (e) => {
      if (e.isPlaying) deck.pause();
    });
    return () => {
      sub.remove();
      on.remove();
    };
  }, [player, volume]);
  return (
    <>
      <VideoView
        player={player}
        nativeControls
        contentFit="contain"
        style={{ width: "100%", height: 320, backgroundColor: "#071515" }}
      />
      {!volume && <Action p={p} label="Turn sound on" press={unmute} />}
    </>
  );
}
export function Playback(props: Props) {
  return (
    <View style={{ alignItems: "center", gap: 20 }}>
      {props.part.kind === "video" ? (
        <VideoClip {...props} />
      ) : (
        <AudioClip {...props} />
      )}
    </View>
  );
}
