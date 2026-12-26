import React, { useEffect, useState } from "react";
import { AppState, Linking, Text, View } from "react-native";
import { useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { VideoView, useVideoPlayer } from "expo-video";
import { WebView } from "react-native-webview";
import { Action, Alert, type Palette } from "./kit";
import { Record } from "./Materials";
import { playerFor } from "./context";
import type { Part } from "./store";
import { photo } from "./library";
const clock = (s = 0) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
type Props = {
  part: Pick<Part, "kind" | "path">;
  p: Palette;
  volume: number;
  unmute: () => void;
};
function AudioClip({ part, p, volume, unmute }: Props) {
  const player = useAudioPlayer({ uri: photo(part.path!).uri });
  const state = useAudioPlayerStatus(player);
  useEffect(() => {
    player.volume = volume;
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") player.pause();
    });
    return () => sub.remove();
  }, [player, volume]);
  return (
    <>
      <Record size={120} />
      <Text style={{ color: p.ink, fontSize: 18 }}>
        {clock(state.currentTime)} / {clock(state.duration)}
      </Text>
      <Action
        p={p}
        solid
        label={!volume ? "Turn sound on" : state.playing ? "Pause" : "Play"}
        press={async () => {
          if (!volume) return unmute();
          if (state.playing) return player.pause();
          if (!state.isLoaded)
            return Alert.alert(
              "Audio unavailable",
              "Try an unprotected MP3, WAV or M4A file.",
            );
          if (state.didJustFinish || state.currentTime >= state.duration)
            await player.seekTo(0);
          player.play();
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
    return () => sub.remove();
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
export function OnlineSong({ url, p }: { url: string; p: Palette }) {
  const provider = playerFor(url);
  const [loaded, load] = useState(false);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") load(false);
    });
    return () => sub.remove();
  }, []);
  return (
    <>
      <Text selectable style={{ color: p.soft }}>
        {url}
      </Text>
      {provider && (
        <>
          <Text style={{ color: p.ink, lineHeight: 24, fontSize: 16 }}>
            Loading {provider.name} connects to its servers and shares the track
            ID and network information. Its own controls and playback
            restrictions apply. Storyview mute does not control this player.
          </Text>
          {loaded && (
            <View
              style={{
                marginHorizontal: -18,
                height: provider.name === "Spotify" ? 190 : 270,
              }}
            >
              <WebView
                incognito
                allowFileAccess={false}
                allowsInlineMediaPlayback
                mediaPlaybackRequiresUserAction
                mixedContentMode="never"
                thirdPartyCookiesEnabled={false}
                originWhitelist={["*"]}
                setSupportMultipleWindows={false}
                source={{
                  uri: provider.src,
                }}
                onShouldStartLoadWithRequest={(r) =>
                  r.url === provider.src ||
                  r.url === "about:blank" ||
                  (r.isTopFrame === false && r.url.startsWith("https://"))
                }
                onError={() => {
                  load(false);
                  Alert.alert("Player unavailable", "Try the external link.");
                }}
              />
            </View>
          )}
          <Action
            p={p}
            solid
            label={
              loaded ? "Close player" : "Load " + provider.name + " player"
            }
            press={() => load(!loaded)}
          />
        </>
      )}
      <Action
        p={p}
        label="Open in another app ↗"
        press={() => {
          load(false);
          Linking.openURL(url).catch(() =>
            Alert.alert("Couldn’t open this link"),
          );
        }}
      />
    </>
  );
}
