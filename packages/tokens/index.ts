export const palettes = {
  light: {
    paper: "#FAF4E9",
    ink: "#18372C",
    soft: "#536459",
    accent: "#284E39",
    card: "#FFFBF2",
    line: "#DDD0BA",
    glow: "#F7B958",
    wash: "#EFE4D0",
  },
  dark: {
    paper: "#0B1B1C",
    ink: "#F6EBD9",
    soft: "#CCD3BC",
    accent: "#C0D39B",
    card: "#132A2A",
    line: "#2F4B48",
    glow: "#F7B958",
    wash: "#1A3433",
  },
};
export const defaults = {
  theme: "system" as "light" | "dark" | "system",
  still: false,
  muted: true,
  master: 65,
  effects: 55,
  ambience: 45,
  river: true,
  taps: true,
  touch: true,
  table: true,
  welcomed: false,
  // Firefly may begin a conversation on Boards, and may send a rare notice.
  wonder: true,
  reach: false,
};
export type Settings = typeof defaults;
export function restore(raw: string | null) {
  const p = { ...defaults };
  try {
    const data = JSON.parse(raw || "{}");
    for (const k of Object.keys(p) as (keyof Settings)[]) {
      const v = data[k];
      if (
        typeof v === typeof p[k] &&
        (k !== "theme" || ["light", "dark", "system"].includes(v)) &&
        (typeof v !== "number" || (v >= 0 && v <= 100))
      )
        Object.assign(p, { [k]: v });
    }
  } catch {}
  return p;
}
export function volume(p: Settings, channel: "effects" | "ambience") {
  return p.muted || !(channel === "effects" ? p.taps : p.river)
    ? 0
    : (p.master * p[channel]) / 10000;
}
