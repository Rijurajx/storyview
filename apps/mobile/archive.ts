import { hkdf } from "@noble/hashes/hkdf.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";
import {
  checkStamp,
  connect,
  feelings,
  formats,
  localSong,
  noteThread,
  seasons,
  setSong,
  transaction,
  type DB,
  type Memory,
  type Board,
  type Part,
  type Song,
  type MediaKind,
} from "./store.ts";

const encode = (s: string) => new TextEncoder().encode(s);
const chunk = 512 * 1024,
  metaLimit = 8 * 1024 * 1024;
type Rows = {
  boards: Board[];
  places: {
    name: string;
    id: number;
    lat?: number | null;
    lon?: number | null;
    kept?: number;
  }[];
  memories: Memory[];
  parts: Part[];
  threads: { a: number; b: number; board: number; note?: string | null }[];
};
type Manifest = Rows & { version: 1 | 2 | 3; sizes: number[] };
export type Cipher = {
  seal: (raw: Uint8Array, aad: Uint8Array) => Promise<Uint8Array>;
  open: (box: Uint8Array, aad: Uint8Array) => Promise<Uint8Array>;
};
export type Crypt = (key: Uint8Array) => Promise<Cipher>;
export type Reader = {
  readBytes: (n: number) => Promise<Uint8Array>;
  close: () => void;
};
export type Writer = {
  writeBytes: (v: Uint8Array) => Promise<void>;
  close: () => void;
};
// What went wrong, so the screen can say something useful.
export class ArchiveError extends Error {
  reason: "code" | "format" | "damaged";
  constructor(reason: "code" | "format" | "damaged") {
    super(reason);
    this.reason = reason;
  }
}
export type Missing = { title: string; kind: string };
type Asset = { size: number; open: () => Reader } | null;
// List files that cannot be read before anything is written.
export function missingMedia(db: DB, asset: (path: string) => Asset) {
  return db
    .getAllSync<Missing & { path: string }>(
      "SELECT m.title,p.kind,p.path FROM parts p JOIN memories m ON m.id=p.memory WHERE p.path IS NOT NULL ORDER BY m.id,p.position",
    )
    .filter((p) => !asset(p.path)?.size)
    .map(({ title, kind }): Missing => ({ title, kind }));
}
function expect(condition: unknown): asserts condition {
  if (!condition) throw Error("Invalid archive");
}
function derive(code: string, scope: string, salt?: Uint8Array) {
  expect(/^[0-9a-f]{64}$/.test(code));
  return hkdf(
    sha256,
    hexToBytes(code),
    salt,
    encode("Storyview v1 " + scope),
    32,
  );
}
export function accountToken(code: string) {
  return bytesToHex(derive(code, "account"));
}
function aad(index: number) {
  return encode("Storyview archive v1 " + index);
}
async function read(reader: Reader, n: number) {
  const bytes = await reader.readBytes(n);
  expect(bytes.length === n);
  return bytes;
}
export async function pack(
  db: DB,
  code: string,
  salt: Uint8Array,
  crypt: Crypt,
  out: Writer,
  asset: (path: string) => Asset,
) {
  expect(salt.length === 16);
  const cipher = await crypt(derive(code, "contents", salt));
  // A lost file leaves its words, date and place behind as a note.
  const parts = db
    .getAllSync<Part>("SELECT * FROM parts ORDER BY memory,position")
    .map((p) =>
      p.path && !asset(p.path)?.size
        ? {
            ...p,
            path: null,
            kind: "note",
            body: p.caption?.trim() || `(${p.kind} file missing)`,
            caption: null,
            song: null,
            url: null,
          }
        : p,
    );
  // A song from this phone goes only if its file does.
  const files = new Set(parts.map((p) => p.path));
  const sung = <T extends Song>(row: T): T => {
    const name = localSong(row.url);
    return name && !files.has(name) ? { ...row, song: null, url: null } : row;
  };
  const info: Manifest = {
    version: 3,
    boards: db.getAllSync<Board>("SELECT * FROM boards").map(sung),
    places: db.getAllSync("SELECT id,name,lat,lon,kept FROM places"),
    memories: db.getAllSync<Memory>("SELECT * FROM memories").map(sung),
    threads: db.getAllSync("SELECT * FROM threads"),
    parts: parts.map(sung),
    sizes: parts.map((p) => (p.path ? asset(p.path)!.size : 0)),
  };
  validate(info);
  const raw = encode(JSON.stringify(info));
  expect(raw.length <= metaLimit);
  const box = await cipher.seal(raw, aad(0));
  const header = new Uint8Array(24);
  header.set(encode("STV1"));
  header.set(salt, 4);
  new DataView(header.buffer).setUint32(20, box.length);
  await out.writeBytes(header);
  await out.writeBytes(box);
  let index = 1;
  for (const [i, part] of parts.entries()) {
    if (!part.path) continue;
    const input = asset(part.path)!.open();
    try {
      for (let left = info.sizes[i]; left > 0; left -= chunk) {
        const bytes = await read(input, Math.min(chunk, left));
        await out.writeBytes(await cipher.seal(bytes, aad(index++)));
      }
    } finally {
      input.close();
    }
  }
}
function validate(info: Manifest) {
  expect([1, 2, 3].includes(info.version) && Array.isArray(info.sizes));
  for (const rows of [info.boards, info.memories, info.parts, info.places]) {
    expect(
      Array.isArray(rows) &&
        rows.every((row) => Number.isSafeInteger(row.id) && row.id > 0),
    );
    expect(new Set(rows.map((row) => row.id)).size === rows.length);
  }
  expect(
    info.sizes.length === info.parts.length && Array.isArray(info.threads),
  );
  const valid = (x: unknown) => x === null || typeof x === "string";
  for (const row of [...info.boards, ...info.memories, ...info.parts]) {
    expect(valid(row.url) && valid(row.song));
    if ("title" in row)
      expect(typeof row.title === "string" && row.title.trim());
    if ("stamp" in row) {
      expect(valid(row.stamp));
      checkStamp(row.stamp || "");
      expect(
        (row.lat === null && row.lon === null) ||
          (typeof row.lat === "number" &&
            Math.abs(row.lat) <= 90 &&
            typeof row.lon === "number" &&
            Math.abs(row.lon) <= 180),
      );
    }
  }
  const real = (x: unknown) => x == null || Number.isFinite(x);
  for (const m of info.memories)
    expect(
      real(m.x) &&
        real(m.y) &&
        real(m.z) &&
        (m.season == null || seasons.includes(m.season)) &&
        (m.feeling == null || feelings.includes(m.feeling)),
    );
  for (const p of info.places)
    expect(
      (p.lat == null && p.lon == null) ||
        (Number.isFinite(p.lat) &&
          Math.abs(p.lat!) <= 90 &&
          Number.isFinite(p.lon) &&
          Math.abs(p.lon!) <= 180),
    );
  for (const t of info.threads) expect(t.note == null || valid(t.note));
  for (const [i, part] of info.parts.entries()) {
    const n = info.sizes[i];
    expect(valid(part.caption));
    if (part.path === null) {
      expect(
        n === 0 &&
          typeof part.body === "string" &&
          ["letter", "note"].includes(part.kind),
      );
    } else {
      expect(
        typeof part.path === "string" &&
          /^[a-z0-9-]+\.[a-z0-9]+$/.test(part.path),
      );
      expect(
        Object.hasOwn(formats, part.kind) &&
          formats[part.kind as MediaKind].includes(part.path.split(".")[1]),
      );
      expect(part.body === null && Number.isSafeInteger(n) && n > 0);
    }
  }
}
export async function unpack(
  input: Reader,
  size: number,
  code: string,
  crypt: Crypt,
  create: (extension: string) => { name: string; writer: Writer },
) {
  if (size < 53) throw new ArchiveError("format");
  const header = await read(input, 24);
  if (new TextDecoder().decode(header.slice(0, 4)) !== "STV1")
    throw new ArchiveError("format");
  const cipher = await crypt(derive(code, "contents", header.slice(4, 20)));
  const count = new DataView(header.buffer, header.byteOffset, 24).getUint32(
    20,
  );
  if (count > metaLimit + 28 || count <= 28 || count > size)
    throw new ArchiveError("damaged");
  const sealedMeta = await read(input, count);
  // The first seal opens only with the right code.
  const meta = await cipher.open(sealedMeta, aad(0)).catch(() => {
    throw new ArchiveError("code");
  });
  const info: Manifest = JSON.parse(new TextDecoder().decode(meta));
  validate(info);
  expect(
    24 +
      count +
      info.sizes.reduce((sum, n) => sum + n + 28 * Math.ceil(n / chunk), 0) ===
      size,
  );
  let index = 1;
  const renamed = new Map<string, string>();
  for (const [i, part] of info.parts.entries()) {
    if (!part.path) continue;
    const { name, writer } = create(part.path.split(".")[1]);
    try {
      for (let left = info.sizes[i]; left > 0; left -= chunk) {
        const sealed = await read(input, Math.min(chunk, left) + 28);
        await writer.writeBytes(await cipher.open(sealed, aad(index++)));
      }
    } finally {
      writer.close();
    }
    renamed.set(part.path, name);
    part.path = name;
  }
  for (const row of [...info.boards, ...info.memories, ...info.parts]) {
    const old = localSong(row.url);
    if (!old) continue;
    const name = renamed.get(old);
    expect(name);
    row.url = "print:" + name;
  }
  return info;
}
// Restore as new boards. Staged files never replace an existing file.
export function restoreCopies(db: DB, info: Manifest, publish: () => void) {
  validate(info);
  const places = new Map<number, number>(),
    boards = new Map<number, number>(),
    memories = new Map<number, number>();
  function mapped(map: Map<number, number>, old: number) {
    const id = map.get(old);
    expect(id);
    return id;
  }
  transaction(db, () => {
    for (const row of info.places) {
      expect(typeof row.name === "string" && row.name.trim());
      db.runSync("INSERT OR IGNORE INTO places(name) VALUES(?)", row.name);
      // Local choices win. Visit invitations are never restored.
      db.runSync(
        "UPDATE places SET lat=coalesce(lat,?),lon=coalesce(lon,?),kept=max(kept,?) WHERE name=?",
        row.lat ?? null,
        row.lon ?? null,
        row.kept ? 1 : 0,
        row.name,
      );
      places.set(
        row.id,
        db.getAllSync<{ id: number }>(
          "SELECT id FROM places WHERE name=?",
          row.name,
        )[0].id,
      );
    }
    for (const row of info.boards) {
      const id = db.runSync(
        "INSERT INTO boards(hidden,title) VALUES(?,?)",
        row.hidden ? 1 : 0,
        db.getAllSync("SELECT 1 FROM boards WHERE title=?", row.title).length
          ? row.title + " (restored)"
          : row.title,
      ).lastInsertRowId;
      boards.set(row.id, id);
      setSong(db, "boards", id, row.song, row.url);
    }
    for (const row of info.memories) {
      const id = db.runSync(
        "INSERT INTO memories(board,title,illustration,stamp,place_id,lat,lon,x,y,z,season,feeling) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        mapped(boards, row.board),
        row.title,
        row.illustration,
        row.stamp,
        row.place_id === null ? null : mapped(places, row.place_id),
        row.lat,
        row.lon,
        row.x ?? null,
        row.y ?? null,
        row.z ?? 0,
        row.season ?? null,
        row.feeling ?? null,
      ).lastInsertRowId;
      memories.set(row.id, id);
      setSong(db, "memories", id, row.song, row.url);
    }
    for (const row of info.parts) {
      const id = db.runSync(
        "INSERT INTO parts(memory,body,path,kind,caption,stamp,place_id,lat,lon) VALUES(?,?,?,?,?,?,?,?,?)",
        mapped(memories, row.memory),
        row.body,
        row.path,
        row.kind,
        row.caption,
        row.stamp,
        row.place_id === null ? null : mapped(places, row.place_id),
        row.lat,
        row.lon,
      ).lastInsertRowId;
      if (row.path) setSong(db, "parts", id, row.song, row.url);
    }
    for (const row of info.threads) {
      const ends = [mapped(memories, row.a), mapped(memories, row.b)] as const;
      const board = mapped(boards, row.board);
      connect(db, board, ...ends);
      if (row.note) noteThread(db, board, ...ends, row.note);
    }
    publish();
  });
  return boards.size;
}
