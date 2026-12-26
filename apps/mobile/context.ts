import type { DB, Memory, Part } from "./store.ts";
export function playerFor(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port)
      return null;
    const path = url.pathname.split("/").filter(Boolean);
    if (
      url.hostname === "open.spotify.com" &&
      path[0] === "track" &&
      /^[a-zA-Z0-9]{22}$/.test(path[1] || "")
    )
      return {
        name: "Spotify",
        src: "https://open.spotify.com/embed/track/" + path[1],
      };
    const id =
      url.hostname === "youtu.be"
        ? path[0]
        : [
              "music.youtube.com",
              "youtube.com",
              "www.youtube.com",
              "m.youtube.com",
            ].includes(url.hostname) && url.pathname === "/watch"
          ? url.searchParams.get("v")
          : null;
    if (id && /^[\w-]{11}$/.test(id))
      return {
        name: "YouTube",
        src: "https://www.youtube-nocookie.com/embed/" + id,
      };
  } catch {}
  return null;
}
export type Source = { key: string; label: string; text: string };
export function sources(db: DB, mid: number) {
  const [m] = db.getAllSync<
    Memory & { place: string | null; boardSong: string | null }
  >(
    "SELECT m.*,p.name place,b.song boardSong FROM memories m JOIN boards b ON b.id=m.board LEFT JOIN places p ON p.id=m.place_id WHERE m.id=?",
    mid,
  );
  if (!m) return [];
  const result: Source[] = [
    {
      key: "memory",
      label: "Memory",
      text: [m.title, m.stamp].filter(Boolean).join(" · "),
    },
  ];
  if (m.place) result.push({ key: "place", label: "Place", text: m.place });
  if (m.song) result.push({ key: "song", label: "Memory song", text: m.song });
  if (m.boardSong)
    result.push({ key: "board", label: "Board song", text: m.boardSong });
  const parts = db.getAllSync<Part & { place: string | null }>(
    "SELECT a.*,p.name place FROM parts a LEFT JOIN places p ON p.id=a.place_id WHERE a.memory=? ORDER BY position",
    mid,
  );
  for (const part of parts) {
    result.push({
      key: "p" + part.id,
      label: part.kind,
      text:
        [part.body, part.caption, part.stamp, part.place]
          .filter(Boolean)
          .join(" · ") || part.kind,
    });
    if (part.song)
      result.push({
        key: "s" + part.id,
        label: part.kind + " song",
        text: part.song,
      });
  }
  return result;
}
export function threadsFor(db: DB, mid: number) {
  return db.getAllSync<Pick<Memory, "id" | "title">>(
    "SELECT m.id,m.title FROM threads t JOIN memories m ON m.id=CASE WHEN t.a=? THEN t.b ELSE t.a END WHERE t.a=? OR t.b=? ORDER BY m.id",
    mid,
    mid,
    mid,
  );
}
export function reflectionSources(db: DB, mid: number, linked: number) {
  const base = sources(db, mid);
  if (!linked || !threadsFor(db, mid).some((m) => m.id === linked)) return base;
  return base.concat(
    sources(db, linked)
      .filter((s) => s.key !== "board")
      .map((s) => ({
        ...s,
        key: "linked-" + linked + "-" + s.key,
        label: "Thread · " + s.label,
      })),
  );
}
export function excerptsFor(all: Source[], allow: Set<string>, focus: string) {
  const chosen = all
    .filter((s) => allow.has(s.key))
    .sort((a, b) => Number(b.key === focus) - Number(a.key === focus));
  if (chosen.length > 5 || !chosen.length || chosen[0].key !== focus)
    throw Error("No scope");
  return chosen.map(({ key, label, text }) => ({
    key,
    label,
    text: text.slice(0, 300).replace(/[<>]/g, ""),
  }));
}
export function promptFor(all: Source[], allow: Set<string>, focus: string) {
  return JSON.stringify(
    excerptsFor(all, allow, focus).map(({ label, text }) => [label, text]),
  );
}

type Track = {
  board: number;
  memory: number;
  part: number;
  description: string;
  title: string;
  url: string | null;
};
export function recordShelf(db: DB) {
  const rows = db.getAllSync<Track>(`
 SELECT id board,0 memory,0 part,title description,song title,url FROM boards WHERE song IS NOT NULL
 UNION ALL SELECT m.board,m.id,0,b.title||' · '||m.title,m.song,m.url FROM memories m JOIN boards b ON m.board=b.id WHERE m.song IS NOT NULL
 UNION ALL SELECT b.id,m.id,p.id,b.title||' · '||m.title||' · '||p.kind,p.song,p.url FROM parts p JOIN memories m ON m.id=p.memory JOIN boards b ON b.id=m.board WHERE p.song IS NOT NULL
 UNION ALL SELECT b.id,m.id,p.id,b.title||' · '||m.title,coalesce(p.caption,'Local audio'),NULL FROM parts p JOIN memories m ON m.id=p.memory JOIN boards b ON b.id=m.board WHERE p.kind='audio'
 ORDER BY title COLLATE NOCASE`);
  const groups = new Map<string, Track[]>();
  for (const row of rows) {
    if (!row.url) row.title = row.title.split("\n")[0].trim() || "Local audio";
    const key = row.url
      ? playerFor(row.url)?.src || row.url
      : "file-" + row.part;
    const group = groups.get(key) || [];
    group.push(row);
    groups.set(key, group);
  }
  return [...groups.values()];
}
