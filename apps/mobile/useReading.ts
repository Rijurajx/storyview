import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { native } from "./LocalAI";
import { reading } from "./reading";
import { canSay, say, voice } from "./voice";
import type { Mood, Subject } from "./dialogue";

const quiet = () => {
  void native.stopSpeaking().catch(() => {});
  void voice?.hush().catch(() => {});
};
export function useReading(master: number, muted: boolean) {
  const [active, setActive] = useState<number | null>(null);
  const [notice, show] = useState("");
  const serial = useRef(0);
  function stop() {
    serial.current++;
    setActive(null);
    show("");
    quiet();
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") stop();
    });
    return () => {
      listener.remove();
      serial.current++;
      quiet();
    };
  }, [master, muted]);
  async function read(
    index: number,
    text: string,
    kind: Subject["kind"],
    mood: Mood,
  ) {
    const config = reading(kind, mood, master, muted);
    if (active === index || !config) return stop();
    const id = ++serial.current;
    setActive(index);
    show("");
    // The phone’s own voice only fills in where Firefly’s isn’t here.
    let result: string = canSay()
      ? await say(text, mood, config.volume)
      : "failed";
    if (result === "failed" && serial.current === id)
      result = await native
        .speak(text, config.volume, config.pace, config.pitch)
        .catch(() => "unavailable");
    if (serial.current !== id) return;
    setActive(null);
    if (result === "unavailable")
      show(
        "No compatible offline voice is available. Check your device’s speech settings.",
      );
    if (result === "silent")
      show("Your device is silent. Check its sound mode and media volume.");
  }
  return { active, notice, read, stop };
}
