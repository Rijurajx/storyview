import { sample } from "../../packages/demo/index.ts";
type Value = number | string | null;
export interface DB {
  execSync(sql: string): void;
  runSync(sql: string, ...args: Value[]): { lastInsertRowId: number };
  getAllSync<T>(sql: string, ...args: Value[]): T[];
}
export type Song = { song: string | null; url: string | null };
export type Board = Song & { id: number; title: string };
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
export function initialize(db: DB, target: 1 | 2 | 3 | 4 = 4) {
  db.execSync("PRAGMA foreign_keys=ON");
  const version = db.getAllSync<{ user_version: number }>(
    "PRAGMA user_version",
  )[0].user_version;
  if (version > 4) throw Error("Newer library");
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
}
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
      : "INSERT INTO threads VALUES(?,?,?)",
    board,
    Math.min(a, b),
    Math.max(a, b),
  );
}
export function setSong(
  db: DB,
  target: "boards" | "parts" | "memories",
  id: number,
  song: string | null,
  url: string | null,
) {
  if (song !== null || url !== null) {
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
  const referenced = new Set(
    db
      .getAllSync<{ path: string }>(
        "SELECT path FROM parts WHERE path IS NOT NULL",
      )
      .map((p) => p.path),
  );
  const interruptedModels = new Set([
    "speech.bin.tmp",
    "sight.gguf.tmp",
    "lens.gguf.tmp",
    "firefly-v1.gguf.tmp",
    "firefly-download.tmp",
  ]);
  for (const name of files.names()) {
    if (interruptedModels.has(name)) {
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
    db.execSync(
      "DELETE FROM places WHERE NOT EXISTS(SELECT 1 FROM memories WHERE place_id=places.id) AND NOT EXISTS(SELECT 1 FROM parts WHERE place_id=places.id)",
    );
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
    db.execSync(
      "DELETE FROM places WHERE NOT EXISTS(SELECT 1 FROM memories WHERE place_id=places.id) AND NOT EXISTS(SELECT 1 FROM parts WHERE place_id=places.id)",
    );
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
