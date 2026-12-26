import type { Subject } from "./dialogue.ts";

export const tabs = ["boards", "moments", "places", "songs"] as const;
export type Tab = (typeof tabs)[number];
type Owner = "boards" | "memories" | "parts";
export type Params = {
  boards: {};
  moments: {};
  places: {};
  songs: {};
  board: { id: number };
  memory: { id: number };
  place: { id: number };
  media: { memory: number; part: number };
  years: { place: number | null };
  write: { memory: number; kind: "note" | "letter"; part?: number };
  capture: { memory: number; voice: boolean };
  held: { key: string };
  details: { table: "memories" | "parts"; id: number };
  song: { table: Owner; id: number };
  playing: {};
  music: { memory?: number; link?: { table: Owner; id: number } };
  firefly: { subject: Subject; opener?: string };
  visit: { place: number };
  settings: {};
  models: {};
  backup: {};
};
export type Name = keyof Params;
export type Route = {
  [N in Name]: { name: N; params: Params[N]; key: number; side?: -1 | 1 };
}[Name];
export type Target = { [N in Name]: { name: N; params: Params[N] } }[Name];

// Every tab remembers its own pages. A page that is closing stays drawn
// until its animation ends.
export type Nav = {
  tab: Tab;
  stacks: Record<Tab, Route[]>;
  leaving: (Route & { tab: Tab })[];
  next: number;
};
export type Move =
  | { type: "push"; to: Target }
  | { type: "replace"; to: Target; side?: -1 | 1 }
  | { type: "back" }
  | { type: "tab"; tab: Tab }
  | { type: "gone"; key: number }
  | { type: "prune"; keep: (route: Route) => boolean };
export function start(): Nav {
  const stacks = {} as Nav["stacks"];
  tabs.forEach((tab, i) => {
    stacks[tab] = [{ name: tab, params: {}, key: i + 1 }];
  });
  return { tab: "boards", stacks, leaving: [], next: tabs.length + 1 };
}
export const top = (nav: Nav) => nav.stacks[nav.tab].at(-1)!;
export const below = (nav: Nav) => nav.stacks[nav.tab].at(-2);
export function travel(nav: Nav, move: Move): Nav {
  const { tab } = nav;
  const stack = nav.stacks[tab];
  const set = (next: Route[], left: Route[] = []): Nav => ({
    ...nav,
    stacks: { ...nav.stacks, [tab]: next },
    leaving: [...nav.leaving, ...left.map((r) => ({ ...r, tab }))],
  });
  const same = (a: Route, b: Target) =>
    a.name === b.name && JSON.stringify(a.params) === JSON.stringify(b.params);
  switch (move.type) {
    case "push": {
      // A double tap opens one page.
      if (same(stack.at(-1)!, move.to)) return nav;
      // Following a thread back to an open page returns to it.
      const open = stack.findIndex((r) => same(r, move.to));
      if (open >= 0) return set(stack.slice(0, open + 1), stack.slice(-1));
      return {
        ...set([...stack, { ...move.to, key: nav.next } as Route]),
        next: nav.next + 1,
      };
    }
    case "replace":
      if (stack.length < 2) return travel(nav, { type: "push", to: move.to });
      // Finishing a task that began on the page below returns to it.
      if (same(stack.at(-2)!, move.to)) return travel(nav, { type: "back" });
      return {
        ...set(
          [
            ...stack.slice(0, -1),
            { ...move.to, key: nav.next, side: move.side } as Route,
          ],
          [{ ...stack.at(-1)!, side: move.side } as Route],
        ),
        next: nav.next + 1,
      };
    case "back":
      if (stack.length > 1) return set(stack.slice(0, -1), stack.slice(-1));
      return tab === "boards" ? nav : { ...nav, tab: "boards" };
    case "tab":
      if (move.tab !== tab) return { ...nav, tab: move.tab };
      return stack.length > 1 ? set(stack.slice(0, 1), stack.slice(-1)) : nav;
    case "gone":
      return {
        ...nav,
        leaving: nav.leaving.filter((r) => r.key !== move.key),
      };
    case "prune": {
      const stacks = { ...nav.stacks };
      for (const t of tabs) {
        const cut = stacks[t].findIndex((r) => !move.keep(r));
        if (cut > 0) stacks[t] = stacks[t].slice(0, cut);
      }
      const gone = stack.length > stacks[tab].length ? [stack.at(-1)!] : [];
      return {
        ...nav,
        stacks,
        leaving: [...nav.leaving, ...gone.map((r) => ({ ...r, tab }))],
      };
    }
  }
}
export const canLeave = (nav: Nav) =>
  nav.tab === "boards" && nav.stacks.boards.length === 1;
// Browsing keeps the tabs in reach. Focused pages give the whole screen over.
export const browsing = (name: Name) =>
  [
    "boards",
    "moments",
    "places",
    "songs",
    "board",
    "memory",
    "place",
    "years",
  ].includes(name);
