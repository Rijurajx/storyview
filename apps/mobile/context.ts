import { localSong, type DB } from "./store.ts";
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
// Everything that can be played, with what it belongs to. A linked song knows
// its photo, so the player can show the picture while the music plays.
export type Track = {
  key: string;
  board: number;
  memory: number;
  part: number;
  description: string;
  title: string;
  artist: string | null;
  url: string | null;
  path: string | null;
  cover: string | null;
};
export type Scope = { board?: number; memory?: number; part?: number };
export function tracks(db: DB, scope: Scope = {}) {
  type Row = Omit<Track, "key" | "artist"> & { rank: number };
  const photo = (where: string) =>
    `(SELECT path FROM parts c JOIN memories cm ON cm.id=c.memory WHERE c.kind='photo' AND ${where} ORDER BY cm.id,c.position LIMIT 1)`;
  const rows = db.getAllSync<Row>(`
 SELECT id board,0 memory,0 part,title description,song title,url,NULL path,${photo("cm.board=boards.id")} cover,-1 rank FROM boards WHERE song IS NOT NULL
 UNION ALL SELECT m.board,m.id,0,b.title||' · '||m.title,m.song,m.url,NULL,${photo("cm.id=m.id")},0 FROM memories m JOIN boards b ON m.board=b.id WHERE m.song IS NOT NULL
 UNION ALL SELECT b.id,m.id,p.id,b.title||' · '||m.title||' · '||p.kind,p.song,p.url,NULL,CASE WHEN p.kind='photo' THEN p.path ELSE ${photo("cm.id=m.id")} END,p.position+1 FROM parts p JOIN memories m ON m.id=p.memory JOIN boards b ON b.id=m.board WHERE p.song IS NOT NULL
 UNION ALL SELECT b.id,m.id,p.id,b.title||' · '||m.title,coalesce(p.caption,'Local audio'),NULL,p.path,${photo("cm.id=m.id")},p.position+1.5 FROM parts p JOIN memories m ON m.id=p.memory JOIN boards b ON b.id=m.board WHERE p.kind='audio'
 ORDER BY board,memory,rank`);
  const kept = new Map(
    db
      .getAllSync<{ path: string; caption: string | null }>(
        "SELECT path,caption FROM parts WHERE kind='audio'",
      )
      .map((r) => [r.path, r.caption]),
  );
  const list: Track[] = [];
  for (const { rank: _, ...row } of rows) {
    if (scope.board && row.board !== scope.board) continue;
    if (scope.memory && row.memory !== scope.memory) continue;
    if (scope.part && row.part !== scope.part) continue;
    const linked = localSong(row.url);
    // The file behind a linked song can be removed on its own.
    if (linked && !kept.has(linked)) continue;
    const path = linked ?? row.path;
    const [title, artist] = (path ? kept.get(path) || row.title : row.title)
      .split("\n")
      .map((s) => s.trim());
    list.push({
      ...row,
      title: title || "Local audio",
      artist: artist || null,
      path,
      url: path ? null : row.url,
      key: path ? "file-" + path : playerFor(row.url!)?.src || row.url!,
    });
  }
  return list;
}
// Each song once, in order, for playing through.
export function playlist(list: Track[]) {
  const seen = new Set<string>();
  return list.filter((t) => !seen.has(t.key) && seen.add(t.key));
}
export function recordShelf(db: DB) {
  const groups = new Map<string, Track[]>();
  for (const t of tracks(db).sort((a, b) =>
    a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
  ))
    groups.set(t.key, [...(groups.get(t.key) || []), t]);
  return [...groups.values()];
}
