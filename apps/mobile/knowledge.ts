import { when, type DB, type Memory, type Part } from "./store.ts";
import { playerFor } from "./context.ts";
import { words } from "./concepts.ts";
import { recalls, type Subject } from "./dialogue.ts";

// What Firefly may know: everything kept on boards that are not private,
// written out as plain lines. The model sees this and nothing else.
type Row = Memory & {
  place: string | null;
  boardTitle: string;
  boardSong: string | null;
  boardUrl: string | null;
};
type Kept = Part & { place: string | null; seen: string | null };
const one = (s: string, n: number) => {
  const line = s.replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  return line.length > n ? line.slice(0, n - 1).trimEnd() + "…" : line;
};
export function open(db: DB) {
  return db.getAllSync<Row>(
    `SELECT m.*,p.name place,b.title boardTitle,b.song boardSong,b.url boardUrl
 FROM memories m JOIN boards b ON b.id=m.board LEFT JOIN places p ON p.id=m.place_id
 WHERE b.hidden=0 ORDER BY m.id`,
  );
}
const kept = (db: DB, memory: number) =>
  db.getAllSync<Kept>(
    `SELECT a.*,p.name place,r.text seen FROM parts a LEFT JOIN places p ON p.id=a.place_id
 LEFT JOIN readings r ON r.part=a.id WHERE a.memory=? ORDER BY a.position`,
    memory,
  );
const song = (title: string | null) => (title ? `“${one(title, 90)}”` : null);
function piece(part: Kept, room: number) {
  const extra = [
    part.caption &&
      part.kind !== "audio" &&
      `they wrote “${one(part.caption, room)}”`,
    when(part.stamp),
    part.place && "at " + part.place,
    part.song && "with the song " + song(part.song),
  ].filter(Boolean);
  const more = extra.length ? " (" + extra.join("; ") + ")" : "";
  const seen = part.seen && one(part.seen, room);
  switch (part.kind) {
    case "photo":
      return (
        `Photo${more}.` +
        (seen ? ` It shows: ${seen}` : " You have not looked at it yet.")
      );
    case "video":
      return (
        `Video${more}.` +
        (seen ? ` It shows: ${seen}` : " You have not watched it yet.")
      );
    case "voice":
      return (
        `Voice recording${more}.` +
        (seen
          ? ` The words in it: “${seen}”`
          : " You have not listened to it yet.")
      );
    case "audio":
      return (
        `Song or recording ${song((part.caption || "untitled").replace("\n", " by "))}${more}.` +
        (seen ? " " + seen : "")
      );
    case "letter":
      return `Letter they wrote${more}: “${one(part.body || "", room)}”`;
    default:
      return `Their words${more}: “${one(part.body || "", room)}”`;
  }
}
// One memory, whole. Room is how much of each piece to quote.
export function whole(db: DB, m: Row, room = 420) {
  const about = [
    when(m.stamp),
    m.season,
    m.place && "at " + m.place,
    m.feeling && `they said it feels ${m.feeling.toLowerCase()}`,
    m.song && "its song is " + song(m.song),
  ].filter(Boolean);
  const lines = [
    `Memory “${one(m.title, 90)}”` +
      (about.length ? ": " + about.join(", ") : ""),
  ];
  for (const part of kept(db, m.id)) lines.push("- " + piece(part, room));
  const ties = db.getAllSync<{ title: string; note: string | null }>(
    `SELECT o.title,t.note FROM threads t JOIN memories o ON o.id=CASE WHEN t.a=?1 THEN t.b ELSE t.a END WHERE t.a=?1 OR t.b=?1`,
    m.id,
  );
  for (const t of ties)
    lines.push(
      `- They tied it to “${one(t.title, 90)}”` +
        (t.note ? `, writing “${one(t.note, 160)}”` : ""),
    );
  return lines.join("\n");
}
const brief = (m: Row) =>
  `“${one(m.title, 70)}”` +
  ([when(m.stamp), m.place, m.feeling?.toLowerCase()].filter(Boolean).length
    ? ` (${[when(m.stamp), m.place, m.feeling?.toLowerCase()].filter(Boolean).join(", ")})`
    : "");

const idle = new Set(
  "the and you your that this what with for was were did does are have has when where how who why about from they them there then just some will would could can not but tell know remember think feel like want".split(
    " ",
  ),
);
function roots(text: string) {
  const set = new Set<string>();
  for (const w of words(text)) {
    if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w)) {
      const c = [...w];
      for (let i = 1; i < c.length; i++) set.add(c[i - 1] + c[i]);
    } else if ([...w].length > 2 && !idle.has(w))
      set.add([...w].slice(0, 5).join(""));
  }
  return set;
}
function likeness(query: Set<string>, text: string) {
  let score = 0;
  for (const r of roots(text)) if (query.has(r)) score++;
  return score;
}

export type Talk = {
  id: number;
  subject: string;
  user: string | null;
  reply: string;
  made: number;
};
export function subjectKey(db: DB, s: Subject) {
  if (s.kind === "all") return "all";
  if (s.kind === "memory" || s.kind === "board") return s.kind + ":" + s.id;
  return s.kind + ":" + (s.identity ?? s.name).toLowerCase();
}
export const talks = (db: DB, subject: string, limit = 30) =>
  db
    .getAllSync<Talk>(
      "SELECT * FROM talks WHERE subject=? ORDER BY id DESC LIMIT ?",
      subject,
      limit,
    )
    .reverse();
export function say(
  db: DB,
  subject: string,
  user: string | null,
  reply: string,
  made: number,
) {
  return db.runSync(
    "INSERT INTO talks(subject,user,reply,made) VALUES(?,?,?,?)",
    subject,
    user,
    reply,
    made,
  ).lastInsertRowId;
}
export function forget(db: DB, subject?: string) {
  if (subject) db.runSync("DELETE FROM talks WHERE subject=?", subject);
  else db.execSync("DELETE FROM talks");
}
// Things the person said in earlier conversations that belong to this moment.
// Talks about private boards stay out, like the boards themselves.
export function recalled(
  db: DB,
  here: string,
  message: string,
  now: number,
  limit = 4,
) {
  const query = roots(message);
  const last = talks(db, here, 4)[0]?.id ?? Infinity;
  const secret = new Set(
    db
      .getAllSync<{ key: string }>(
        "SELECT 'board:'||id key FROM boards WHERE hidden=1 UNION SELECT 'memory:'||m.id FROM memories m JOIN boards b ON b.id=m.board WHERE b.hidden=1",
      )
      .map((r) => r.key),
  );
  return db
    .getAllSync<Talk>(
      "SELECT * FROM talks WHERE user IS NOT NULL ORDER BY id DESC LIMIT 400",
    )
    .filter(
      (t) => !secret.has(t.subject) && !(t.subject === here && t.id >= last),
    )
    .map((t) => ({
      t,
      score: likeness(query, t.user!) + (t.subject === here ? 0.6 : 0),
    }))
    .filter((x) => x.score >= (x.t.subject === here ? 0.6 : 1))
    .sort((a, b) => b.score - a.score || b.t.id - a.t.id)
    .slice(0, limit)
    .map(({ t }) => {
      const days = Math.floor((now - t.made) / 86400000);
      const ago =
        days < 1
          ? "earlier today"
          : days === 1
            ? "yesterday"
            : days < 14
              ? days + " days ago"
              : "a while ago";
      return `- ${ago}: “${one(t.user!, 220)}”`;
    });
}

// The scrapbook as the model reads it: the chosen subject in full, what is
// tied to it, whatever the message brings to mind, then the rest by name.
export function scrapbook(
  db: DB,
  subject: Subject,
  message: string,
  budget: number,
) {
  const all = open(db);
  const byId = new Map(all.map((m) => [m.id, m]));
  const chosen =
    subject.kind === "memory"
      ? all.filter((m) => m.id === subject.id)
      : subject.kind === "board"
        ? all.filter((m) => m.board === subject.id)
        : subject.kind === "all"
          ? []
          : all.filter((m) => subject.memories.includes(m.id));
  const blocks: string[] = [];
  let left = budget;
  const used = new Set<number>();
  const add = (text: string) => {
    if (text.length > left) return false;
    blocks.push(text);
    left -= text.length + 2;
    return true;
  };
  const tell = (m: Row) => {
    if (used.has(m.id)) return true;
    // Quote less before leaving something out.
    for (const room of [420, 200, 90])
      if (add(whole(db, m, room))) {
        used.add(m.id);
        return true;
      }
    return false;
  };
  const query = roots(message);
  const text = (m: Row) => whole(db, m, 420) + " " + m.boardTitle;
  const ranked = (rows: Row[]) =>
    rows
      .map((m) => ({ m, score: query.size ? likeness(query, text(m)) : 0 }))
      .sort((a, b) => b.score - a.score || b.m.id - a.m.id);
  const boards = new Map<number, Row>();
  for (const m of chosen) boards.set(m.board, m);
  for (const m of boards.values())
    add(
      `Board “${one(m.boardTitle, 90)}”` +
        (m.boardSong ? `, its song is ${song(m.boardSong)}` : ""),
    );
  // Leave a third of the room for what the message brings up elsewhere.
  const reserve = Math.floor(budget / 3);
  for (const { m } of subject.kind === "memory"
    ? chosen.map((m) => ({ m }))
    : ranked(chosen)) {
    if (blocks.length > 1 && left < reserve) break;
    if (!tell(m)) break;
  }
  if (subject.kind === "memory" && chosen[0]) {
    const near = db.getAllSync<{ id: number }>(
      "SELECT CASE WHEN a=?1 THEN b ELSE a END id FROM threads WHERE a=?1 OR b=?1",
      subject.id!,
    );
    for (const { id } of near)
      if (byId.has(id) && left > reserve) tell(byId.get(id)!);
  }
  const rest = ranked(all.filter((m) => !used.has(m.id)));
  for (const { m, score } of rest.slice(0, 3)) if (score > 0) tell(m);
  if (subject.kind === "all" && !used.size)
    for (const { m } of rest.slice(0, 2)) tell(m);
  const others = rest.filter(({ m }) => !used.has(m.id)).slice(0, 14);
  if (others.length)
    add(
      "Also kept, by name only: " + others.map(({ m }) => brief(m)).join("; "),
    );
  return {
    text: blocks.join("\n\n") || "The scrapbook is still empty.",
    used,
  };
}
// Everything Firefly reads for one answer: the pages this message is about,
// and what the person said before.
export function notes(
  db: DB,
  subject: Subject,
  message: string,
  now: number,
  budget = 1400,
) {
  const before = recalled(db, subjectKey(db, subject), message, now, 3);
  return (
    scrapbook(db, subject, message, budget).text +
    (before.length ? "\n\nThey told you before:\n" + before.join("\n") : "")
  );
}
// The person's own words closest to a message, read back exactly. Nothing here
// is written by the model, except what it said a photo shows.
// Without a message, it is simply the newest thing they wrote.
export function closest(
  db: DB,
  subject: Subject,
  message: string | null,
  told: string[] = [],
) {
  const query = roots(message ?? "");
  const about = recalls(message ?? "");
  const day = /\b(when|where|(which|what) (year|month|day|date|place))\b/i.test(
    message ?? "",
  );
  let best: { score: number; line: string } | null = null;
  // What they said in this talk counts as much as what they kept.
  for (const t of told) {
    const score = likeness(query, t) + 0.6;
    if (score > 1 && score >= (best?.score ?? 0))
      best = { score, line: `you told me “${one(t, 200)}”` };
  }
  for (const m of open(db)) {
    if (subject.kind === "memory" && m.id !== subject.id) continue;
    if (subject.kind === "board" && m.board !== subject.id) continue;
    if (message === null && m.feeling === "Heavy") continue;
    const name = `“${one(m.title, 60)}”`;
    const title = likeness(query, m.title + " " + (m.place ?? ""));
    const set = [when(m.stamp), m.place && "at " + m.place].filter(Boolean);
    if (day && title && set.length && title + 2 > (best?.score ?? 0))
      best = { score: title + 2, line: `${name} is from ${set.join(", ")}` };
    for (const part of kept(db, m.id)) {
      const mine = part.body || (part.kind !== "audio" && part.caption);
      const wrote = mine ? likeness(query, mine) : 0;
      const showed = part.seen ? likeness(query, part.seen) : 0;
      // Read back whichever of the two the message is really about.
      const theirs = !!mine && wrote >= showed;
      const near = theirs ? wrote : showed;
      const said = theirs
        ? `in ${name}, you wrote “${one(mine, 200)}”`
        : part.kind === "voice" && part.seen
          ? `in ${name}, a voice says “${one(part.seen, 200)}”`
          : part.kind === "photo" && part.seen
            ? `there’s a photo in ${name}. What I see in it: ${one(part.seen, 160)}`
            : null;
      if (!said) continue;
      const score =
        message === null
          ? theirs
            ? m.id
            : 0
          : near || (about && title)
            ? near + title + (theirs ? 0.5 : 0)
            : 0;
      if (score >= 1 && score > (best?.score ?? 0))
        best = { score, line: said };
    }
  }
  return best && (/[.!?…]”?$/.test(best.line) ? best.line : best.line + ".");
}

// What Firefly has not seen or heard yet.
export type Unread = Pick<Part, "id" | "kind" | "path" | "memory"> & {
  title: string;
};
// A song heard only in passing counts as unheard when there is time for all.
export function unread(db: DB, memories?: number[], thorough = false) {
  const rows = db.getAllSync<Unread>(
    `SELECT p.id,p.kind,p.path,p.memory,m.title FROM parts p JOIN memories m ON m.id=p.memory JOIN boards b ON b.id=m.board
 WHERE p.path IS NOT NULL AND b.hidden=0 AND NOT EXISTS(SELECT 1 FROM readings WHERE part=p.id${thorough ? " AND model<>'glance'" : ""}) ORDER BY p.memory DESC,p.position`,
  );
  return memories ? rows.filter((r) => memories.includes(r.memory)) : rows;
}
// An empty reading means it was tried and nothing could be made out.
export function keepReading(
  db: DB,
  part: number,
  text: string,
  model: string,
  mine = false,
) {
  db.runSync(
    "INSERT OR REPLACE INTO readings(part,text,model,mine) SELECT id,?,?,? FROM parts WHERE id=?",
    text.trim(),
    model,
    mine ? 1 : 0,
    part,
  );
}
export const readingOf = (db: DB, part: number) =>
  db.getAllSync<{ text: string; model: string; mine: number }>(
    "SELECT text,model,mine FROM readings WHERE part=?",
    part,
  )[0] as { text: string; model: string; mine: number } | undefined;

// Firefly speaks first only now and then, only about things that are safe to
// bring up unasked, and lets go of anything left unanswered.
export const rest = 20 * 3600000;
const again = 45 * 86400000;
// A first question built only from what was kept, so it is always true.
function asking(m: Row, parts: Kept[], name: string): [number, string, string] {
  const mine = parts.find((x) => x.body);
  const photo = parts.find((x) => x.kind === "photo");
  const shows = photo?.seen?.match(/^[^.!?]{12,170}[.!?]/)?.[0];
  if (m.feeling)
    return [
      3,
      "Something you felt",
      `You said ${name} feels ${m.feeling.toLowerCase()}. What gives it that feeling?`,
    ];
  if (photo && !mine && !photo.caption)
    return [
      2,
      "A photo without words",
      shows
        ? `I looked at the photo in ${name}. What I can see is this: ${shows} What can’t I see?`
        : `${name} has a picture but no words yet. Who, or what, is just outside the frame?`,
    ];
  if (mine)
    return [
      1,
      "Something you wrote",
      `You wrote “${one(mine.body!, 90)}” What was happening just before that?`,
    ];
  if (parts.some((x) => x.kind === "voice"))
    return [
      2,
      "A voice you kept",
      `There’s a voice recording in ${name}. What was going on around it?`,
    ];
  if (parts.some((x) => x.kind === "audio") || m.song)
    return [
      2,
      "A song you kept",
      `There’s a song waiting in ${name}. Where does it take you now?`,
    ];
  return [
    1,
    "Something you kept",
    `Tell me about ${name}. What do you want to remember first?`,
  ];
}
// How Firefly begins when a page is opened. If they talked before, it picks up
// what the person last said, in their own words.
export function opening(db: DB, subject: Subject, now: number) {
  const last = db.getAllSync<Talk>(
    "SELECT * FROM talks WHERE subject=? AND user IS NOT NULL AND length(user)>18 AND user NOT LIKE '%?%' ORDER BY id DESC LIMIT 1",
    subjectKey(db, subject),
  )[0] as Talk | undefined;
  if (last && now - last.made < again)
    return `Last time you told me, “${one(last.user!, 140)}” How does that feel today?`;
  const all = open(db);
  const pool =
    subject.kind === "all"
      ? all.filter((m) => m.feeling !== "Heavy")
      : subject.kind === "board"
        ? all.filter((m) => m.board === subject.id)
        : all.filter((m) => subject.memories.includes(m.id));
  if (subject.kind === "song" && pool.length)
    return `“${one(subject.name, 80)}” belongs with “${one(pool[0].title, 60)}”. When did you first hear it?`;
  const day = Math.floor(now / 86400000);
  const m = pool[day % Math.max(1, pool.length)];
  if (!m) return "I’m here. What’s on your mind?";
  const name = `“${one(m.title, 60)}”`;
  if (m.feeling === "Heavy")
    return `I’m here with you, beside ${name}. We can go slowly, or just sit for a while.`;
  // Never the same first words twice in a row here.
  const said = new Set(
    talks(db, subjectKey(db, subject), 12).map((t) => t.reply),
  );
  const lines = [
    asking(m, kept(db, m.id), name)[2],
    `What else do you remember about ${name}?`,
    `I’m glad you came back to ${name}. What’s on your mind?`,
  ];
  return lines.find((l) => !said.has(l)) ?? "I’m here. What’s on your mind?";
}
export type Wonder = {
  memory: number;
  title: string;
  why: string;
  line: string;
};
export function wonder(db: DB, now: number): Wonder | null {
  const [latest] = db.getAllSync<{ made: number | null }>(
    "SELECT max(made) made FROM asked",
  );
  if (latest?.made && now - latest.made < rest) return null;
  const asked = new Map(
    db
      .getAllSync<{ memory: number; made: number }>("SELECT * FROM asked")
      .map((r) => [r.memory, r.made]),
  );
  const today = new Date(now);
  const day = Date.UTC(2000, today.getMonth(), today.getDate());
  const found: (Wonder & { rank: number })[] = [];
  for (const m of open(db)) {
    // A heavy memory is never brought up by us.
    if (m.feeling === "Heavy" || now - (asked.get(m.id) ?? -Infinity) < again)
      continue;
    const parts = kept(db, m.id);
    if (!parts.length && !m.illustration) continue;
    const add = (rank: number, why: string, line: string) =>
      found.push({ rank, memory: m.id, title: m.title, why, line });
    const name = `“${one(m.title, 60)}”`;
    const stamp = m.stamp ?? parts.find((x) => x.stamp)?.stamp ?? null;
    const [y, mo, d] = (stamp || "").slice(0, 10).split("-").map(Number);
    if (y && mo && d) {
      const gap = Math.abs(Date.UTC(2000, mo - 1, d) - day) / 86400000;
      const years = today.getFullYear() - y;
      if (years > 0 && Math.min(gap, 366 - gap) <= 3)
        add(
          5,
          years === 1
            ? "A year ago, around now"
            : years + " years ago, around now",
          `${name} happened this week, once. What is the first thing that comes back?`,
        );
    }
    const [rank, why, line] = asking(m, parts, name);
    add(rank, why, line);
  }
  // The same question all day, and a different memory tomorrow.
  const turn = (id: number) =>
    (id * 7919 + Math.floor(now / 86400000) * 104729) % 1009;
  found.sort((a, b) => b.rank - a.rank || turn(a.memory) - turn(b.memory));
  if (!found[0]) return null;
  const { rank: _, ...best } = found[0];
  return best;
}
export function askedAbout(db: DB, memory: number, now: number) {
  db.runSync("INSERT OR REPLACE INTO asked VALUES(?,?)", memory, now);
}
export const online = (url: string | null) => (url ? playerFor(url) : null);
