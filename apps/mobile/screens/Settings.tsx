import React from "react";
import { Switch, Text, View } from "react-native";
import Slider from "@react-native-community/slider";
import type { Settings as Values } from "../../../packages/tokens";
import {
  Alert,
  Bubble,
  Card,
  Chip,
  Copy,
  Row,
  Title,
  Way,
  toast,
  useLook,
} from "../kit";
import { mayReach, reach } from "../invitations";
import { forget } from "../knowledge";
import { Landscape } from "../Materials";
import { Page, useHere, useNav } from "../nav";
import { useReading } from "../useReading";
import { copySample } from "./Boards";

export const settingsChange = { run: (_: Partial<Values>) => {} };
const lines = {
  still: ["Still scene", "Rests drifting and springing"],
  touch: ["Touch feedback", "A small tap under your finger"],
  muted: ["Silence everything", null],
  river: ["River in the background", null],
  taps: ["Water drops", "A soft sound when you tap"],
  wonder: ["Let Firefly begin", "One quiet question on Boards, now and then"],
  reach: [
    "Send me a gentle notice",
    "At most every three days, only if you haven’t been here, never at night",
  ],
} as const;
export function Settings({
  playing,
  listen,
  welcome,
}: {
  playing: boolean;
  listen: (on: boolean) => void;
  welcome: () => void;
}) {
  const nav = useNav();
  const { p, settings } = useLook();
  const { active } = useHere();
  const voice = useReading(settings.master, settings.muted);
  React.useEffect(() => {
    if (!active) voice.stop();
  }, [active]);
  const toggle = (
    k: keyof typeof lines,
    change = (v: boolean): unknown => settingsChange.run({ [k]: v }),
  ) => (
    <View
      key={k}
      style={{ flexDirection: "row", alignItems: "center", minHeight: 52 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ color: p.ink, fontSize: 17 }}>{lines[k][0]}</Text>
        {lines[k][1] && (
          <Copy style={{ fontSize: 14, lineHeight: 19 }}>{lines[k][1]}</Copy>
        )}
      </View>
      <Switch
        accessibilityLabel={lines[k][0]}
        trackColor={{ false: p.line, true: p.accent }}
        thumbColor="#FFF9EC"
        value={settings[k]}
        onValueChange={(v) => void change(v)}
      />
    </View>
  );
  return (
    <Page title="Settings">
      <Landscape />
      <Card>
        <Title size={22}>Light & touch</Title>
        <Row>
          {(["system", "light", "dark"] as const).map((theme) => (
            <Chip
              key={theme}
              label={
                { system: "Match phone", light: "Day", dark: "Night" }[theme]
              }
              on={settings.theme === theme}
              press={() => settingsChange.run({ theme })}
            />
          ))}
        </Row>
        {toggle("still")}
        {toggle("touch")}
      </Card>
      <Card>
        <Title size={22}>Sound</Title>
        {toggle("muted")}
        {!settings.muted && (
          <>
            {toggle("river")}
            {toggle("taps")}
            {(["master", "effects", "ambience"] as const).map((k) => (
              <View key={k}>
                <Copy>
                  {{ master: "Overall", effects: "Drops", ambience: "River" }[
                    k
                  ] +
                    " · " +
                    settings[k]}
                </Copy>
                <Slider
                  style={{ height: 48 }}
                  accessibilityLabel={k + " volume"}
                  minimumTrackTintColor={p.accent}
                  maximumTrackTintColor={p.soft}
                  thumbTintColor={p.accent}
                  maximumValue={100}
                  step={1}
                  value={settings[k]}
                  onSlidingComplete={(v) => settingsChange.run({ [k]: v })}
                />
              </View>
            ))}
            <Row>
              <Bubble
                kind="soft"
                icon={playing ? "pause" : "play"}
                label={playing ? "Quiet the river" : "Hear the river"}
                press={() => {
                  voice.stop();
                  listen(!playing);
                }}
              />
              {settings.master > 0 && (
                <Bubble
                  kind="soft"
                  label={voice.active === 0 ? "Stop the voice" : "Hear a voice"}
                  press={() => {
                    listen(false);
                    void voice.read(
                      0,
                      "What sound would you keep from that afternoon?",
                      "memory",
                      "Tender",
                    );
                  }}
                />
              )}
            </Row>
            {!!voice.notice && <Copy>{voice.notice}</Copy>}
          </>
        )}
      </Card>
      <Card>
        <Title size={22}>Firefly</Title>
        <Copy>
          An AI that lives on this phone. It can know what you keep, remember
          what you tell it, and wonder about it with you.
        </Copy>
        {toggle("wonder")}
        {toggle("reach", async (on) => {
          if (on && !(await mayReach()))
            return toast(
              "Notifications are off for Storyview in phone settings.",
            );
          settingsChange.run({ reach: on });
          void reach(on);
        })}
        <Way
          icon="spark"
          label="Models & what it has seen"
          press={() => nav.go("models", {})}
        />
        <Way
          icon="trash"
          danger
          end={null}
          label="Forget our conversations"
          press={() =>
            Alert.alert(
              "Forget every conversation?",
              "Firefly won’t remember anything you’ve told it. Your boards stay as they are.",
              [
                {
                  text: "Forget them all",
                  style: "destructive",
                  onPress: () => {
                    if (nav.save(() => forget(nav.db))) toast("Forgotten");
                  },
                },
                { text: "Keep them", style: "cancel" },
              ],
            )
          }
        />
      </Card>
      <View>
        <Way
          icon="lock"
          label="Backup & restore"
          detail="Make a private copy, or bring one back"
          press={() => nav.go("backup", {})}
        />
        <Way
          icon="boards"
          label="Add the sample board"
          detail="By the river, a fictional example"
          end="plus"
          press={() => copySample(nav)}
        />
        <Way icon="sun" label="See the welcome again" press={welcome} />
      </View>
    </Page>
  );
}
