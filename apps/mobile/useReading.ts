import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { native } from "./LocalAI";
import { reading } from "./reading";
import type { Mood, Subject } from "./dialogue";

export function useReading(master: number, muted: boolean) {
  const [active, setActive] = useState<number | null>(null);
  const [notice, show] = useState("");
  const serial = useRef(0);
  function stop() {
    serial.current++;
    setActive(null);
    show("");
    void native.stopSpeaking().catch(() => {});
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") stop();
    });
    return () => {
      listener.remove();
      serial.current++;
      void native.stopSpeaking().catch(() => {});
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
    const result = await native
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
