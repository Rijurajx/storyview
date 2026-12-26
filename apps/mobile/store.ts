import { sample } from "../../packages/demo/index.ts";
type Value = number | string | null;
export interface DB {
  execSync(sql: string): void;
  runSync(sql: string, ...args: Value[]): { lastInsertRowId: number };
  getAllSync<T>(sql: string, ...args: Value[]): T[];
}
export const seasons = [
  "Spring",
  "Summer",
  "Monsoon",
  "Autumn",
  "Winter",
] as const;
export type Season = (typeof seasons)[number];
// Chosen by the person who was there. Never inferred by the app.
export const feelings = [
  "Warm",
  "Calm",
  "Joyful",
  "Grateful",
  "Longing",
  "Heavy",
] as const;
export type Feeling = (typeof feelings)[number];
export type Song = { song: string | null; url: string | null };
export type Board = Song & { id: number; title: string; hidden?: number };
export type Moment = {
  stamp: string | null;
  place_id: number | null;
  lat: number | null;
  lon: number | null;
};
export type Memory = Song &
  Moment & {
    id: number;
    title: string;
    illustration: "boat" | "ferry" | null;
    board: number;
    x: number | null;
    y: number | null;
    z: number;
    season: Season | null;
    feeling: Feeling | null;
  };
export type Part = Song &
  Moment & {
    caption: string | null;
    id: number;
    kind: string;
    position: number;
    body: string | null;
    path: string | null;
    memory: number;
  };
export type Files = {
  names(): string[];
  stage(source: string, name: string): Promise<void>;
  publish(name: string): void;
  remove(name: string): void;
};
export function transaction(db: DB, action: () => void) {
  db.execSync("BEGIN IMMEDIATE");
  try {
    action();
    db.execSync("COMMIT");
  } catch (error) {
    db.execSync("ROLLBACK");
    throw error;
  }
}
export function initialize(db: DB, target: 1 | 2 | 3 | 4 | 5 | 6 = 6) {
  db.execSync("PRAGMA foreign_keys=ON");
  const version = db.getAllSync<{ user_version: number }>(
    "PRAGMA user_version",
  )[0].user_version;
  if (version > 6) throw Error("Newer library");
  if (!version)
    transaction(db, () => {
      db.execSync(`
 CREATE TABLE boards(id INTEGER PRIMARY KEY,title TEXT NOT NULL,song TEXT,url TEXT);
 CREATE TABLE memories(id INTEGER PRIMARY KEY,board INTEGER NOT NULL REFERENCES boards,title TEXT NOT NULL,UNIQUE(board,id));
 CREATE TABLE parts(id INTEGER PRIMARY KEY,memory INTEGER NOT NULL REFERENCES memories,body TEXT,path TEXT UNIQUE,song TEXT,url TEXT,CHECK((body IS NULL)<>(path IS NULL)));
 CREATE TABLE threads(board INTEGER NOT NULL,a INTEGER NOT NULL,b INTEGER NOT NULL,CHECK(a<b),PRIMARY KEY(board,a,b),FOREIGN KEY(board,a) REFERENCES memories(board,id),FOREIGN KEY(board,b) REFERENCES memories(board,id));
 CREATE TABLE prefs(id INTEGER PRIMARY KEY,value TEXT NOT NULL);
 CREATE INDEX part_order ON parts(memory,id);
 PRAGMA user_version=1;`);
    });
  if (version < 2 && target >= 2)
    transaction(db, () =>
      db.execSync(`
 ALTER TABLE parts ADD COLUMN kind TEXT NOT NULL DEFAULT 'note';
 ALTER TABLE parts ADD COLUMN position INTEGER NOT NULL DEFAULT 0;
 UPDATE parts SET position=id,kind=CASE WHEN path IS NULL THEN 'note' ELSE 'photo' END;
 DROP INDEX part_order;
 CREATE INDEX part_order ON parts(memory,position);
 CREATE TRIGGER assign_order AFTER INSERT ON parts WHEN NEW.position=0 BEGIN
 UPDATE parts SET position=NEW.id,kind=CASE WHEN NEW.path IS NOT NULL THEN 'photo' ELSE NEW.kind END WHERE id=NEW.id;
 END;
 PRAGMA user_version=2;`),
    );
  if (version < 3 && target >= 3)
    transaction(db, () =>
      db.execSync(`
 ALTER TABLE memories ADD COLUMN illustration TEXT CHECK(illustration IN ('boat','ferry'));
 PRAGMA user_version=3;`),
    );
  if (version < 4 && target >= 4)
    transaction(db, () =>
      db.execSync(`
 CREATE TABLE places(id INTEGER PRIMARY KEY,name TEXT NOT NULL COLLATE NOCASE UNIQUE);
 ALTER TABLE memories ADD COLUMN song TEXT;
 ALTER TABLE memories ADD COLUMN url TEXT;
 ALTER TABLE parts ADD COLUMN caption TEXT;
 ${["parts", "memories"]
   .map(
     (table) => `
 ALTER TABLE ${table} ADD COLUMN stamp TEXT;
 ALTER TABLE ${table} ADD COLUMN place_id INTEGER REFERENCES places;
 ALTER TABLE ${table} ADD COLUMN lat REAL;
 ALTER TABLE ${table} ADD COLUMN lon REAL;
 CREATE INDEX ${table}_place_time ON ${table}(place_id,stamp);`,
   )
   .join("")}
 DROP TRIGGER assign_order;
 CREATE TRIGGER assign_order AFTER INSERT ON parts WHEN NEW.position=0 BEGIN
 UPDATE parts SET position=NEW.id,kind=CASE WHEN NEW.path IS NOT NULL AND NEW.kind='note' THEN 'photo' ELSE NEW.kind END WHERE id=NEW.id;
 END;
 PRAGMA user_version=4;`),
    );
  if (version < 5 && target >= 5)
    transaction(db, () =>
      db.execSync(`
 ALTER TABLE memories ADD COLUMN x REAL;
 ALTER TABLE memories ADD COLUMN y REAL;
 ALTER TABLE memories ADD COLUMN z INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE memories ADD COLUMN season TEXT CHECK(season IN (${quoted(seasons)}));
 ALTER TABLE memories ADD COLUMN feeling TEXT CHECK(feeling IN (${quoted(feelings)}));
 ALTER TABLE threads ADD COLUMN note TEXT;
 ALTER TABLE places ADD COLUMN lat REAL;
 ALTER TABLE places ADD COLUMN lon REAL;
 ALTER TABLE places ADD COLUMN kept INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE places ADD COLUMN monitor INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE places ADD COLUMN prompted INTEGER;
 CREATE TABLE visits(id INTEGER PRIMARY KEY,place INTEGER NOT NULL UNIQUE REFERENCES places,arrived INTEGER NOT NULL,departed INTEGER,due INTEGER,notice TEXT);
 CREATE TABLE drafts(key TEXT PRIMARY KEY,memory INTEGER NOT NULL REFERENCES memories,kind TEXT NOT NULL,body TEXT,path TEXT UNIQUE,stamp TEXT,updated INTEGER NOT NULL);
 PRAGMA user_version=5;`),
    );
  if (version < 6 && target >= 6)
    transaction(db, () =>
      db.execSync(`
 ALTER TABLE boards ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0;
 CREATE TABLE readings(part INTEGER PRIMARY KEY REFERENCES parts ON DELETE CASCADE,text TEXT NOT NULL,model TEXT NOT NULL,mine INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE talks(id INTEGER PRIMARY KEY,subject TEXT NOT NULL,user TEXT,reply TEXT NOT NULL,made INTEGER NOT NULL);
 CREATE INDEX talk_subject ON talks(subject,id);
 CREATE TABLE asked(memory INTEGER PRIMARY KEY REFERENCES memories ON DELETE CASCADE,made INTEGER NOT NULL);
 PRAGMA user_version=6;`),
    );
}
const quoted = (words: readonly string[]) =>
  words.map((w) => "'" + w + "'").join(",");
export function revise(db: DB, id: number, body: string) {
  if (!body.trim()) throw Error("Empty note");
  db.runSync("UPDATE parts SET body=? WHERE id=? AND path IS NULL", body, id);
}
export function swap(db: DB, first: Part, second: Part) {
  if (first.memory !== second.memory) throw Error("Different memories");
  db.runSync(
    "UPDATE parts SET position=CASE WHEN id=? THEN ? ELSE ? END WHERE memory=? AND id IN (?,?)",
    first.id,
    second.position,
    first.position,
    first.memory,
    first.id,
    second.id,
  );
}
export function addLetter(db: DB, memory: number, body: string) {
  db.runSync(
    "INSERT INTO parts(memory,body,kind) VALUES(?,?,'letter')",
    memory,
    body,
  );
}
export function addBoard(db: DB, title: string) {
  return db.runSync("INSERT INTO boards(title) VALUES(?)", title)
    .lastInsertRowId;
}
export function addMemory(db: DB, board: number, title: string) {
  return db.runSync(
    "INSERT INTO memories(board,title) VALUES(?,?)",
    board,
    title,
  ).lastInsertRowId;
}
export function write(db: DB, memory: number, body: string) {
  db.runSync("INSERT INTO parts(memory,body) VALUES(?,?)", memory, body);
}
export function demoCopy(db: DB) {
  let id = 0;
  transaction(db, () => {
    id = addBoard(db, sample.title);
    const [a, b] = sample.memories.map((m) => {
      const mid = addMemory(db, id, m.title);
      write(db, mid, m.note);
      return mid;
    });
    connect(db, id, a, b);
    if (
      db.getAllSync<{ user_version: number }>("PRAGMA user_version")[0]
        .user_version >= 3
    ) {
      db.runSync(
        "UPDATE memories SET illustration=CASE WHEN id=? THEN 'boat' ELSE 'ferry' END WHERE board=?",
        a,
        id,
      );
    }
  });
  return id;
}
export function connect(
  db: DB,
  board: number,
  a: number,
  b: number,
  unlink = false,
) {
  db.runSync(
    unlink
      ? "DELETE FROM threads WHERE board=? AND a=? AND b=?"
      : "INSERT INTO threads(board,a,b) VALUES(?,?,?)",
    board,
    Math.min(a, b),
    Math.max(a, b),
  );
}
export const localSong = (url: string | null) =>
  /^print:([a-z0-9-]+\.(?:mp3|wav|m4a|ogg|aac|flac))$/.exec(url || "")?.[1] ??
  null;
export function setSong(
  db: DB,
  target: "boards" | "parts" | "memories",
  id: number,
  song: string | null,
  url: string | null,
) {
  if (song !== null || url !== null) {
    if (song?.trim() && url && localSong(url)) {
      // A song from this phone. The file belongs to a part, never to the link.
      db.runSync(
        `UPDATE ${target} SET song=?,url=? WHERE id=?${target === "parts" ? " AND path IS NOT NULL" : ""}`,
        song,
        url,
        id,
      );
      return;
    }
    if (
      !song?.trim() ||
      !url ||
      !/^https:\/\/[^/]/i.test(url) ||
      /[\s\\]/.test(url)
    )
      throw Error("Invalid song");
    const parsed = new URL(url);
    if (!parsed.hostname || parsed.username || parsed.password)
      throw Error("Invalid destination");
  }
  db.runSync(
    `UPDATE ${target} SET song=?,url=? WHERE id=?${target === "parts" ? " AND path IS NOT NULL" : ""}`,
    song,
    url,
    id,
  );
}
export async function importPhoto(
  db: DB,
  files: Files,
  memory: number,
  source: string,
  name: string,
) {
  return attach(db, files, memory, {
    source,
    name,
    kind: "photo",
    stamp: null,
    caption: null,
  });
}
export function reconcile(db: DB, files: Files) {
  // A linked song whose file was let go for good.
  for (const table of ["boards", "memories", "parts"])
    db.runSync(
      `UPDATE ${table} SET song=NULL,url=NULL WHERE url LIKE 'print:%' AND substr(url,7) NOT IN (SELECT path FROM parts WHERE path IS NOT NULL)`,
    );
  const referenced = new Set(
    db
      .getAllSync<{ path: string }>(
        "SELECT path FROM parts WHERE path IS NOT NULL UNION SELECT path FROM drafts WHERE path IS NOT NULL",
      )
      .map((p) => p.path),
  );
  const interruptedModels = new Set([
    "firefly-download.tmp",
    // The first, smaller models. Nothing uses them now.
    ...["speech.bin", "sight.gguf", "lens.gguf", "firefly-v1.gguf"].flatMap(
      (n) => [n, n + ".tmp"],
    ),
  ]);
  const names = files.names();
  // A paused download leaves a note beside it. Without one it can't go on.
  const waiting = new Set(names.filter((n) => n.endsWith(".resume")));
  for (const name of names) {
    if (
      interruptedModels.has(name) ||
      (/^model-.+\.tmp$/.test(name) &&
        !waiting.has(name.replace(/tmp$/, "resume")))
    ) {
      files.remove(name);
      continue;
    }
    if (
      /^[a-z0-9-]+\.(jpg|mp4|mov|m4v|webm|mp3|wav|m4a|ogg|aac|flac)(\.tmp)?$/.test(
        name,
      ) &&
      !referenced.has(name)
    )
      files.remove(name);
  }
}

export type MediaKind = "photo" | "video" | "voice" | "audio";
export type Media = {
  kind: MediaKind;
  source: string;
  name: string;
  stamp: string | null;
  caption: string | null;
};
export function checkStamp(value: string) {
  if (!value) return null;
  // A year or a month alone is an honest answer.
  if (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(value)) return value;
  if (!/^\d{4}-\d\d-\d\d( ([01]\d|2[0-3]):[0-5]\d)?$/.test(value))
    throw Error("Date");
  const day = value.slice(0, 10);
  if (new Date(day + "T00:00:00Z").toISOString().slice(0, 10) !== day)
    throw Error("Date");
  return value;
}
export function now(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
    .replace("T", " ");
}
export function exifDate(raw: unknown) {
  if (typeof raw !== "string") return null;
  try {
    return checkStamp(raw.slice(0, 16).replace(/^(\d{4}):(\d\d):/, "$1-$2-"));
  } catch {
    return null;
  }
}
export function prunePlaces(db: DB) {
  db.execSync(
    "DELETE FROM places WHERE kept=0 AND monitor=0 AND NOT EXISTS(SELECT 1 FROM visits WHERE place=places.id) AND NOT EXISTS(SELECT 1 FROM memories WHERE place_id=places.id) AND NOT EXISTS(SELECT 1 FROM parts WHERE place_id=places.id)",
  );
}
export function details(
  db: DB,
  table: "memories" | "parts",
  id: number,
  stamp: string,
  place: string,
  coords: [number, number] | null,
  caption = "",
) {
  transaction(db, () => {
    const label = place.trim();
    const value = checkStamp(stamp.trim());
    if (
      coords &&
      (!coords.every(Number.isFinite) ||
        Math.abs(coords[0]) > 90 ||
        Math.abs(coords[1]) > 180)
    )
      throw Error("Location");
    if (label)
      db.runSync("INSERT OR IGNORE INTO places(name) VALUES(?)", label);
    db.runSync(
      `UPDATE ${table} SET stamp=?,place_id=(SELECT id FROM places WHERE name=?),lat=?,lon=? WHERE id=?`,
      value,
      label,
      coords?.[0] ?? null,
      coords?.[1] ?? null,
      id,
    );
    if (table === "parts")
      db.runSync(
        "UPDATE parts SET caption=? WHERE id=?",
        caption.trim() || null,
        id,
      );
    prunePlaces(db);
  });
}
export const formats = {
  photo: ["jpg"],
  video: ["mp4", "mov", "m4v", "webm"],
  voice: ["m4a"],
  audio: ["mp3", "wav", "m4a", "ogg", "aac", "flac"],
};
export async function attach(
  db: DB,
  files: Files,
  memory: number,
  media: Media,
) {
  const { kind, source, name, stamp, caption } = media;
  if (
    !/^[a-z0-9-]+\.[a-z0-9]+$/.test(name) ||
    !formats[kind].includes(name.split(".")[1])
  )
    throw Error("Unsupported format");
  checkStamp(stamp || "");
  await files.stage(source, name);
  files.publish(name);
  return db.runSync(
    "INSERT INTO parts(memory,path,kind,stamp,caption) VALUES(?,?,?,?,?)",
    memory,
    name,
    kind,
    stamp,
    caption,
  ).lastInsertRowId;
}
export function removePart(db: DB, files: Files, id: number) {
  const [part] = db.getAllSync<Part>("SELECT * FROM parts WHERE id=?", id);
  if (!part) return;
  transaction(db, () => {
    db.runSync("DELETE FROM parts WHERE id=?", id);
    prunePlaces(db);
  });
  if (part.path && files.names().includes(part.path)) files.remove(part.path);
}

// Named places are shared across boards. A part keeps its own date and place.
export function atPlace(db: DB, id: number) {
  return db.getAllSync<{
    board: number;
    memory: number;
    part: number | null;
    stamp: string | null;
    collection: string;
    title: string;
    kind: string;
    detail: string | null;
  }>(
    `
 SELECT m.board, m.id memory, NULL part, m.stamp, b.title collection,
 m.title, 'memory' kind, m.song detail
 FROM memories m JOIN boards b ON b.id=m.board WHERE m.place_id=?
 UNION ALL
 SELECT m.board, m.id, CASE WHEN a.path IS NULL THEN NULL ELSE a.id END,
 a.stamp,b.title,m.title,a.kind,substr(coalesce(a.caption,a.body,a.song),1,90)
 FROM parts a JOIN memories m ON m.id=a.memory JOIN boards b ON b.id=m.board WHERE a.place_id=?
 ORDER BY stamp DESC,memory DESC,part DESC`,
    id,
    id,
  );
}

type Row = Record<string, Value>;
export type Removal = { undo: () => void; finish: () => void };
// Rows leave at once and can come back whole. Files wait for finish(), or for
// reconcile() if the app closes first. Children are listed before parents.
function take(db: DB, files: Files, steps: [string, string][], id: number) {
  const held: [string, Row[]][] = [];
  transaction(db, () => {
    for (const [table, where] of steps)
      held.push([
        table,
        db.getAllSync<Row>(`SELECT * FROM ${table} WHERE ${where}`, id),
      ]);
    for (const [table, where] of steps)
      db.runSync(`DELETE FROM ${table} WHERE ${where}`, id);
  });
  let open = true;
  return {
    undo() {
      if (!open) return;
      transaction(db, () => {
        for (const [table, rows] of [...held].reverse())
          for (const row of rows) {
            const names = Object.keys(row);
            db.runSync(
              `INSERT INTO ${table}(${names.join(",")}) VALUES(${names.map(() => "?").join(",")})`,
              ...names.map((n) => row[n]),
            );
          }
      });
      open = false;
    },
    finish() {
      if (!open) return;
      open = false;
      const names = new Set(files.names());
      for (const [, rows] of held)
        for (const row of rows)
          if (typeof row.path === "string" && names.has(row.path))
            files.remove(row.path);
      prunePlaces(db);
    },
  } satisfies Removal;
}
export const takePart = (db: DB, files: Files, id: number) =>
  take(
    db,
    files,
    [
      ["readings", "part=?"],
      ["parts", "id=?"],
    ],
    id,
  );
export const takeMemory = (db: DB, files: Files, id: number) =>
  take(
    db,
    files,
    [
      ["threads", "?1 IN (a,b)"],
      ["drafts", "memory=?"],
      ["talks", "subject='memory:'||CAST(? AS INTEGER)"],
      ["asked", "memory=?"],
      ["readings", "part IN (SELECT id FROM parts WHERE memory=?)"],
      ["parts", "memory=?"],
      ["memories", "id=?"],
    ],
    id,
  );
export const takeBoard = (db: DB, files: Files, id: number) => {
  const inside = "memory IN (SELECT id FROM memories WHERE board=?)";
  return take(
    db,
    files,
    [
      ["threads", "board=?"],
      ["drafts", inside],
      [
        "talks",
        "subject='board:'||CAST(?1 AS INTEGER) OR subject IN (SELECT 'memory:'||id FROM memories WHERE board=?1)",
      ],
      ["asked", inside],
      ["readings", `part IN (SELECT id FROM parts WHERE ${inside})`],
      ["parts", inside],
      ["memories", "board=?"],
      ["boards", "id=?"],
    ],
    id,
  );
};
export function rename(
  db: DB,
  table: "boards" | "memories" | "places",
  id: number,
  title: string,
) {
  const value = title.trim();
  if (!value) throw Error("Empty name");
  db.runSync(
    `UPDATE ${table} SET ${table === "places" ? "name" : "title"}=? WHERE id=?`,
    value,
    id,
  );
}
export function mark(
  db: DB,
  id: number,
  season: Season | null,
  feeling: Feeling | null,
) {
  db.runSync(
    "UPDATE memories SET season=?,feeling=? WHERE id=?",
    season,
    feeling,
    id,
  );
}
export function noteThread(
  db: DB,
  board: number,
  a: number,
  b: number,
  note: string,
) {
  db.runSync(
    "UPDATE threads SET note=? WHERE board=? AND a=? AND b=?",
    note.trim() || null,
    board,
    Math.min(a, b),
    Math.max(a, b),
  );
}

// Board positions use the table's width as one unit, so they suit any phone.
export const span = 0.56;
export const tall = 0.6;
export type Spot = { id: number; x: number; y: number };
export function layout(
  rows: Pick<Memory, "id" | "x" | "y">[],
): Map<number, Spot> {
  const spots = new Map<number, Spot>();
  let bottom = 0;
  for (const { id, x, y } of rows)
    if (x !== null && y !== null) {
      spots.set(id, { id, x, y });
      bottom = Math.max(bottom, y + tall);
    }
  let i = 0;
  for (const { id } of rows)
    if (!spots.has(id)) {
      spots.set(id, { id, x: i % 2 ? 0.42 : 0.02, y: bottom + i * 0.5 });
      i++;
    }
  return spots;
}
export function settle(db: DB, board: number, moved: Spot) {
  const rows = db.getAllSync<Memory>(
    "SELECT * FROM memories WHERE board=? ORDER BY id",
    board,
  );
  if (![moved.x, moved.y].every(Number.isFinite)) throw Error("Position");
  const spots = layout(rows);
  spots.set(moved.id, {
    id: moved.id,
    x: Math.min(1 - span, Math.max(0, moved.x)),
    y: Math.max(0, moved.y),
  });
  transaction(db, () => {
    // The first move keeps every other memory where it was seen.
    for (const spot of spots.values())
      db.runSync(
        "UPDATE memories SET x=?,y=? WHERE id=? AND board=?",
        spot.x,
        spot.y,
        spot.id,
        board,
      );
    lift(db, board, moved.id);
  });
}
export function lift(db: DB, board: number, id: number) {
  db.runSync(
    "UPDATE memories SET z=(SELECT max(z)+1 FROM memories WHERE board=?) WHERE id=?",
    board,
    id,
  );
}
export function tidy(db: DB, board: number) {
  const before = db.getAllSync<Memory>(
    "SELECT * FROM memories WHERE board=?",
    board,
  );
  db.runSync("UPDATE memories SET x=NULL,y=NULL,z=0 WHERE board=?", board);
  return () =>
    transaction(db, () => {
      for (const m of before)
        db.runSync(
          "UPDATE memories SET x=?,y=?,z=? WHERE id=?",
          m.x,
          m.y,
          m.z,
          m.id,
        );
    });
}

export type Glimpse = Pick<
  Memory,
  "id" | "title" | "board" | "illustration" | "season" | "feeling" | "stamp"
> & {
  collection: string;
  place: string | null;
  cover: string | null;
  words: string | null;
};
const glimpses = `SELECT m.id,m.title,m.board,m.illustration,m.season,m.feeling,b.title collection,p.name place,
 coalesce(m.stamp,(SELECT min(stamp) FROM parts WHERE memory=m.id)) stamp,
 (SELECT path FROM parts WHERE memory=m.id AND kind='photo' ORDER BY position LIMIT 1) cover,
 (SELECT body FROM parts WHERE memory=m.id AND body IS NOT NULL ORDER BY position LIMIT 1) words
 FROM memories m JOIN boards b ON b.id=m.board LEFT JOIN places p ON p.id=m.place_id`;
export type Filter = {
  year?: string | null;
  season?: Season | null;
  feeling?: Feeling | null;
  text?: string;
};
export function moments(db: DB, filter: Filter, limit: number, offset = 0) {
  const { year = null, season = null, feeling = null } = filter;
  const text = filter.text?.trim().replace(/[\\%_]/g, "\\$&");
  const like = text ? "%" + text + "%" : null;
  return db.getAllSync<Glimpse>(
    `SELECT * FROM (${glimpses}) g WHERE (?1 IS NULL OR substr(stamp,1,4)=?1) AND (?2 IS NULL OR season=?2) AND (?3 IS NULL OR feeling=?3)
 AND (?4 IS NULL OR title LIKE ?4 ESCAPE '\\' OR collection LIKE ?4 ESCAPE '\\' OR place LIKE ?4 ESCAPE '\\' OR EXISTS(SELECT 1 FROM parts WHERE memory=g.id AND (body LIKE ?4 ESCAPE '\\' OR caption LIKE ?4 ESCAPE '\\')))
 ORDER BY stamp IS NULL,stamp DESC,id DESC LIMIT ?5 OFFSET ?6`,
    year,
    season,
    feeling,
    like,
    limit,
    offset,
  );
}
export const years = (db: DB) =>
  db
    .getAllSync<{ year: string }>(
      `SELECT DISTINCT substr(stamp,1,4) year FROM (${glimpses}) WHERE stamp IS NOT NULL ORDER BY year`,
    )
    .map((r) => r.year);

export type Trace = {
  memory: number;
  board: number;
  title: string;
  part: number | null;
  kind: string | null;
  path: string | null;
  words: string | null;
  stamp: string | null;
  season: Season | null;
  feeling: Feeling | null;
  illustration: Memory["illustration"];
};
// Everything kept at one place, or everywhere. A part without its own date or
// place borrows the memory's.
export const traces = (db: DB, place: number | null) =>
  db.getAllSync<Trace>(
    `SELECT m.id memory,m.board,m.title,p.id part,p.kind,p.path,coalesce(p.body,p.caption) words,coalesce(p.stamp,m.stamp) stamp,m.season,m.feeling,m.illustration
 FROM memories m LEFT JOIN parts p ON p.memory=m.id WHERE ?1 IS NULL OR coalesce(p.place_id,m.place_id)=?1
 ORDER BY stamp,m.id,p.position`,
    place,
  );
// Only years and seasons that really exist. Photographs come first.
export function group(rows: Trace[], by: "year" | "season") {
  const map = new Map<string, Trace[]>();
  for (const row of rows) {
    const name = by === "year" ? row.stamp?.slice(0, 4) : row.season;
    if (name) map.set(name, [...(map.get(name) || []), row]);
  }
  const order = (n: string) =>
    by === "year" ? Number(n) : seasons.indexOf(n as Season);
  const seen = (t: Trace) => (t.kind === "photo" ? 0 : t.illustration ? 1 : 2);
  return [...map]
    .sort((a, b) => order(a[0]) - order(b[0]))
    .map(([name, entries]) => ({
      name,
      entries: entries.sort((a, b) => seen(a) - seen(b)),
    }));
}
const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export function when(stamp: string | null) {
  if (!stamp) return "";
  const [, y, m, d, t] = /^(\d{4})(?:-(\d\d))?(?:-(\d\d))?(?: (.+))?$/.exec(
    stamp,
  ) || ["", stamp];
  return (
    [d && String(Number(d)), m && months[Number(m) - 1], y]
      .filter(Boolean)
      .join(" ") + (t ? ", " + t : "")
  );
}

export type Place = {
  id: number;
  name: string;
  lat: number | null;
  lon: number | null;
  kept: number;
  monitor: number;
  prompted: number | null;
};
export function keepPlace(db: DB, name: string) {
  const value = name.trim();
  if (!value) throw Error("Empty name");
  db.runSync("INSERT OR IGNORE INTO places(name) VALUES(?)", value);
  db.runSync("UPDATE places SET kept=1 WHERE name=?", value);
  return db.getAllSync<Place>("SELECT * FROM places WHERE name=?", value)[0].id;
}
export function forgetPlace(db: DB, id: number) {
  transaction(db, () => {
    db.runSync("DELETE FROM visits WHERE place=?", id);
    for (const table of ["memories", "parts"])
      db.runSync(`UPDATE ${table} SET place_id=NULL WHERE place_id=?`, id);
    db.runSync("DELETE FROM places WHERE id=?", id);
  });
}

export type Draft = {
  key: string;
  memory: number;
  kind: string;
  body: string | null;
  path: string | null;
  stamp: string | null;
  updated: number;
};
export function saveDraft(
  db: DB,
  key: string,
  memory: number,
  kind: string,
  body: string,
) {
  if (!body.trim()) return dropDraft(db, key);
  db.runSync(
    "INSERT OR REPLACE INTO drafts(key,memory,kind,body,updated) VALUES(?,?,?,?,?)",
    key,
    memory,
    kind,
    body,
    Date.now(),
  );
}
export const draft = (db: DB, key: string) =>
  db.getAllSync<Draft>("SELECT * FROM drafts WHERE key=?", key)[0] as
    Draft | undefined;
export const drafts = (db: DB) =>
  db.getAllSync<Draft & { title: string; board: number }>(
    "SELECT d.*,m.title,m.board FROM drafts d JOIN memories m ON m.id=d.memory ORDER BY d.updated DESC",
  );
export function dropDraft(db: DB, key: string, files?: Files) {
  const held = draft(db, key);
  db.runSync("DELETE FROM drafts WHERE key=?", key);
  if (files && held?.path && files.names().includes(held.path))
    files.remove(held.path);
}
// An interrupted recording is copied straight into private storage.
export async function holdVoice(
  db: DB,
  files: Files,
  memory: number,
  media: Media,
) {
  if (media.kind !== "voice" || !/^[a-z0-9-]+\.m4a$/.test(media.name))
    throw Error("Unsupported format");
  await files.stage(media.source, media.name);
  files.publish(media.name);
  const key = "voice:" + memory + ":" + media.name;
  db.runSync(
    "INSERT INTO drafts(key,memory,kind,path,stamp,updated) VALUES(?,?,'voice',?,?,?)",
    key,
    memory,
    media.name,
    media.stamp,
    Date.now(),
  );
  return key;
}
export function keepVoice(db: DB, key: string) {
  const held = draft(db, key);
  if (!held?.path) throw Error("No recording");
  let id = 0;
  transaction(db, () => {
    db.runSync("DELETE FROM drafts WHERE key=?", key);
    id = db.runSync(
      "INSERT INTO parts(memory,path,kind,stamp,caption) VALUES(?,?,'voice',?,'Voice note')",
      held.memory,
      held.path,
      held.stamp,
    ).lastInsertRowId;
  });
  return id;
}
