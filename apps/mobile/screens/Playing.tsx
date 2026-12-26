import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Easing,
  Image,
  Linking,
  Text,
  View,
} from "react-native";
import Slider from "@react-native-community/slider";
import { WebView } from "react-native-webview";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Bubble,
  Copy,
  Empty,
  Eyebrow,
  Round,
  Row,
  Title,
  useLook,
} from "../kit";
import { playerFor, type Track } from "../context";
import { deck, trackOf, useDeck, type Remote } from "../deck";
import { Icon } from "../icons";
import { photo } from "../library";
import { Print, Record } from "../Materials";
import { Page, useHere, useNav } from "../nav";
import { officialPlayer, playerHome } from "../embeds";
import { hush } from "./sound";

const clock = (s = 0) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
// The record turns while the music does.
function Turning({
  size,
  on,
  art,
}: {
  size: number;
  on: boolean;
  art?: string | null;
}) {
  const { still } = useLook();
  const t = useRef(new Animated.Value(0)).current;
  const at = useRef(0);
  useEffect(() => {
    if (!on || still) return;
    const spin = () =>
      Animated.timing(t, {
        toValue: 1,
        duration: 9000 * (1 - at.current),
        easing: Easing.linear,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished) return;
        at.current = 0;
        t.setValue(0);
        spin();
      });
    spin();
    return () => t.stopAnimation((v) => (at.current = v % 1));
  }, [on, still]);
  return (
    <Animated.View
      style={{
        transform: [
          {
            rotate: t.interpolate({
              inputRange: [0, 1],
              outputRange: ["0deg", "360deg"],
            }),
          },
        ],
      }}
    >
      <Record size={size} />
      {!!art && (
        <Image
          source={{ uri: art }}
          style={{
            position: "absolute",
            left: size * 0.33,
            top: size * 0.33,
            width: size * 0.34,
            height: size * 0.34,
            borderRadius: size * 0.17,
          }}
        />
      )}
    </Animated.View>
  );
}
function Cover({
  track,
  art,
  on,
}: {
  track: Track;
  art: string | null;
  on: boolean;
}) {
  const picture = track.cover ? photo(track.cover).uri : art;
  if (!picture)
    return (
      <View style={{ alignItems: "center", paddingVertical: 12 }}>
        <Turning size={250} on={on} />
      </View>
    );
  // The photo it belongs to, with the record slipping out from behind it.
  return (
    <View style={{ height: 268, marginBottom: 14 }}>
      <View style={{ position: "absolute", right: 0, top: 26 }}>
        <Turning size={208} on={on} art={track.cover ? art : null} />
      </View>
      <View style={{ width: "72%" }}>
        <Print source={{ uri: picture }} caption={track.description} />
      </View>
    </View>
  );
}
// Online songs play in the provider's own visible player. Our buttons speak to
// it, and it stops when this page closes.
function Official({ track }: { track: Track }) {
  const { p, settings } = useLook();
  const { active } = useHere();
  const web = useRef<React.ComponentRef<typeof WebView>>(null);
  const provider = playerFor(track.url!);
  const html = useMemo(
    () => provider && officialPlayer(provider.src),
    [track.key],
  );
  const [failed, fail] = useState(false);
  const send = (call: string) =>
    web.current?.injectJavaScript(`window.go&&go(${call});true;`);
  useEffect(() => {
    if (!html) return;
    const remote: Remote = {
      play: () => send("'play'"),
      pause: () => send("'pause'"),
      seek: (s) => send(`'seek',${Number(s) || 0}`),
    };
    deck.attach(remote);
    const sub = AppState.addEventListener("change", (s) => {
      if (s !== "active") remote.pause();
    });
    return () => {
      sub.remove();
      deck.attach(null);
    };
  }, [html]);
  useEffect(() => {
    if (!active) send("'pause'");
  }, [active]);
  useEffect(
    () => send(`'volume',${settings.muted ? 0 : settings.master}`),
    [settings.muted, settings.master],
  );
  if (!html || !provider) return null;
  if (failed)
    return (
      <Copy center>
        {provider.name} didn’t open. Check your connection, or open the song in
        its own app.
      </Copy>
    );
  return (
    <View
      style={{
        borderRadius: 26,
        overflow: "hidden",
        height: provider.name === "Spotify" ? 232 : 212,
        backgroundColor: p.wash,
      }}
    >
      <WebView
        ref={web}
        key={track.key}
        incognito
        allowFileAccess={false}
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mixedContentMode="never"
        thirdPartyCookiesEnabled={false}
        originWhitelist={["*"]}
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        style={{ backgroundColor: "transparent" }}
        source={{ html, baseUrl: playerHome }}
        onShouldStartLoadWithRequest={(r) =>
          r.url === "about:blank" ||
          r.url.replace(/\/$/, "") === playerHome ||
          (r.isTopFrame === false && r.url.startsWith("https://"))
        }
        onError={() => fail(true)}
        onMessage={(e) => {
          try {
            const m = JSON.parse(e.nativeEvent.data);
            if (m.failed) return fail(true);
            if (m.ready)
              return send(`'volume',${settings.muted ? 0 : settings.master}`);
            if (m.ended) return deck.finished(track.key);
            const [time, length] = [Number(m.time), Number(m.length)];
            if (Number.isFinite(time) && Number.isFinite(length))
              deck.heard(track.key, { playing: !!m.playing, time, length });
          } catch {}
        }}
      />
    </View>
  );
}
let agreed = false;
export function Playing() {
  const nav = useNav();
  const { p, settings } = useLook();
  const state = useDeck((s) => s);
  const track = trackOf(state);
  const [slide, drag] = useState<number | null>(null);
  const [, ask] = useState(0);
  if (!track)
    return (
      <Page>
        <Empty icon="songs" title="Nothing is playing">
          Choose a song from a board, a memory or Songs.
        </Empty>
      </Page>
    );
  const provider = track.url ? playerFor(track.url) : null;
  const outside = !!track.url && !provider;
  const closed = !!provider && !agreed;
  const silent = settings.muted || settings.master <= 0;
  const open = () =>
    track.part && track.path
      ? nav.go("media", { memory: track.memory, part: track.part })
      : track.memory
        ? nav.go("memory", { id: track.memory })
        : nav.go("board", { id: track.board });
  return (
    <Page>
      {provider && agreed ? (
        <Official key={track.key} track={track} />
      ) : (
        <Cover track={track} art={state.art} on={state.playing} />
      )}
      <View style={{ alignItems: "center", gap: 4 }}>
        <Title size={28} style={{ textAlign: "center" }}>
          {track.title}
        </Title>
        {!!track.artist && <Copy center>{track.artist}</Copy>}
        <Bubble label={"From " + track.description} press={open}>
          <Text style={{ color: p.soft, fontSize: 15, textAlign: "center" }}>
            {track.description}
          </Text>
        </Bubble>
      </View>
      {state.failed && (
        <Copy center>
          This file can’t be played. Its words and place are still kept.
        </Copy>
      )}
      {closed ? (
        <View style={{ gap: 12 }}>
          <Copy center>
            {`This one plays from ${provider.name}, in its own small player. Opening it tells ${provider.name} which song, and your network address.` +
              (provider.name === "Spotify"
                ? " Spotify may play only a short preview."
                : "")}
          </Copy>
          <Bubble
            kind="solid"
            icon="play"
            label={"Play from " + provider.name}
            press={() => {
              agreed = true;
              hush(false);
              ask((n) => n + 1);
            }}
          />
        </View>
      ) : outside ? (
        <Bubble
          kind="solid"
          label="Open in its own app"
          press={() => void Linking.openURL(track.url!).catch(() => {})}
        />
      ) : (
        <>
          <View>
            <Slider
              style={{ height: 44 }}
              accessibilityLabel="Place in the song"
              minimumTrackTintColor={p.accent}
              maximumTrackTintColor={p.soft}
              thumbTintColor={p.accent}
              minimumValue={0}
              maximumValue={Math.max(1, state.length)}
              value={slide ?? state.time}
              onValueChange={drag}
              onSlidingComplete={(v) => {
                deck.seek(v);
                drag(null);
              }}
            />
            <Row style={{ justifyContent: "space-between" }}>
              <Copy style={{ fontSize: 14 }}>{clock(slide ?? state.time)}</Copy>
              <Copy style={{ fontSize: 14 }}>
                {state.length ? clock(state.length) : ""}
              </Copy>
            </Row>
          </View>
          <Row
            style={{ justifyContent: "center", gap: 26, flexWrap: "nowrap" }}
          >
            <Round label="Previous" icon="back" press={() => deck.step(-1)} />
            <Bubble
              kind="solid"
              label={
                silent
                  ? "Turn sound on and play"
                  : state.playing
                    ? "Pause"
                    : "Play"
              }
              press={() => {
                if (silent) {
                  hush(false);
                  if (!state.playing) deck.toggle();
                } else deck.toggle();
              }}
              inner={{
                width: 78,
                height: 78,
                borderRadius: 39,
                paddingHorizontal: 0,
              }}
            >
              <Icon
                name={state.playing && !silent ? "pause" : "play"}
                fill={!state.playing || silent}
                color={p.paper}
                size={32}
              />
            </Bubble>
            <Round label="Next" icon="next" press={() => deck.step(1)} />
          </Row>
          {provider && (
            <Row style={{ justifyContent: "center" }}>
              <Copy style={{ fontSize: 14 }}>
                Plays while this page is open.
              </Copy>
              <Bubble
                label={"Open in " + provider.name}
                press={() => {
                  deck.pause();
                  void Linking.openURL(track.url!).catch(() => {});
                }}
              />
            </Row>
          )}
        </>
      )}
      {state.queue.length > 1 && (
        <View>
          <Eyebrow>Playing in this order</Eyebrow>
          {state.queue.map((t, i) => (
            <Bubble
              key={t.key}
              kind="bare"
              selected={i === state.at}
              label={t.title + (i === state.at ? ", playing now" : "")}
              press={() => (i === state.at ? undefined : deck.jump(i))}
              inner={{
                flexDirection: "row",
                gap: 14,
                alignItems: "center",
                paddingVertical: 9,
              }}
            >
              <Record size={38} />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    color: p.ink,
                    fontSize: 16.5,
                    fontWeight: i === state.at ? "600" : "400",
                  }}
                >
                  {t.title}
                </Text>
                <Copy lines={1} style={{ fontSize: 14 }}>
                  {t.artist || t.description}
                </Copy>
              </View>
              {i === state.at && <Icon name="song" color={p.glow} size={20} />}
            </Bubble>
          ))}
        </View>
      )}
    </Page>
  );
}
// Rests just above the tabs while something from this phone is on.
export const miniHeight = 66;
export function MiniPlayer({ shown }: { shown: boolean }) {
  const nav = useNav();
  const { p, dark } = useLook();
  const edge = useSafeAreaInsets();
  const track = useDeck(trackOf);
  const playing = useDeck((s) => s.playing);
  const part = useDeck((s) =>
    s.length ? Math.round((s.time / s.length) * 200) / 200 : 0,
  );
  if (!track?.path || !shown) return null;
  return (
    <View
      style={{
        position: "absolute",
        left: 14,
        right: 14,
        bottom: Math.max(edge.bottom, 10) + 82,
        alignItems: "center",
      }}
      pointerEvents="box-none"
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          width: "100%",
          maxWidth: 520,
          height: miniHeight - 8,
          borderRadius: 30,
          overflow: "hidden",
          backgroundColor: p.card,
          borderWidth: 1,
          borderColor: p.line,
          paddingHorizontal: 6,
          boxShadow: dark ? "0 6px 18px #00000055" : "0 6px 18px #4a35201a",
        }}
      >
        <View
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            height: 3,
            width: `${part * 100}%`,
            backgroundColor: p.glow,
          }}
        />
        <Bubble
          kind="bare"
          style={{ flex: 1 }}
          label={"Now playing, " + track.title}
          hint="Opens the player"
          press={() => nav.go("playing", {})}
          inner={{
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            minHeight: 48,
          }}
        >
          <Turning size={44} on={playing} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ color: p.ink, fontSize: 15.5 }}>
              {track.title}
            </Text>
            <Copy lines={1} style={{ fontSize: 13, lineHeight: 17 }}>
              {track.artist || track.description}
            </Copy>
          </View>
        </Bubble>
        <Round
          label={playing ? "Pause" : "Play"}
          icon={playing ? "pause" : "play"}
          fill={!playing}
          press={deck.toggle}
        />
        <Round label="Close the player" icon="close" press={deck.close} />
      </View>
    </View>
  );
}
