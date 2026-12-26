import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import {
  mkdtempSync,
  copyFileSync,
  renameSync,
  readdirSync,
  unlinkSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import * as s from "../apps/mobile/store.ts";
import { defaults, restore, volume } from "../packages/tokens/index.ts";
function open(path) {
  const db = new DatabaseSync(path);
  return {
    close: () => db.close(),
    execSync: (sql) => db.exec(sql),
    runSync: (sql, ...args) => ({
      lastInsertRowId: db.prepare(sql).run(...args).lastInsertRowid,
    }),
    getAllSync: (sql, ...args) => db.prepare(sql).all(...args),
  };
}
test("transaction rollback and future version protection", () => {
  const db = open(":memory:");
  db.execSync("CREATE TABLE parts(id);");
  assert.throws(() => s.initialize(db));
  db.execSync("CREATE TABLE boards(id); PRAGMA user_version=9");
  assert.throws(() => s.initialize(db), /Newer/);
  db.close();
});
test("offline restart, crash windows, thread integrity and independent songs", async (t) => {
  const root = mkdtempSync(tmpdir() + "/story-") + "/";
  t.after(() => rmSync(root, { recursive: true }));
  let db = open(root + "db");
  s.initialize(db);
  const id = s.demoCopy(db);
  const b = s.addBoard(db, "Elsewhere");
  const m = s.addMemory(db, b, "Tree");
  assert.throws(() => s.connect(db, id, 1, m));
  assert.throws(() => s.connect(db, id, 1, 1));
  s.write(db, 1, "A new sentence.");
  const src = "apps/web/public/2012.jpg";
  const files = {
    names: () => readdirSync(root),
    stage: async (src, n) => copyFileSync(src, root + n + ".tmp"),
    publish: (n) => renameSync(root + n + ".tmp", root + n),
    remove: (n) => unlinkSync(root + n),
  };
  await files.stage(src, "abort.jpg");
  await assert.rejects(s.importPhoto(db, files, 999, src, "orphan.jpg"));
  await s.importPhoto(db, files, 1, src, "kept.jpg");
  for (const bad of [
    "file:///bad",
    "javascript:alert(1)",
    "https://me@example.org",
    "https://",
  ])
    assert.throws(() => s.setSong(db, "boards", id, "Song", bad));
  s.setSong(db, "boards", id, "Water", "https://example.org/water");
  s.setSong(db, "parts", 4, "Rain", "https://example.org/rain");
  db.close();
  db = open(root + "db");
  s.initialize(db);
  s.reconcile(db, files);
  assert.deepEqual(files.names().sort(), ["db", "kept.jpg"]);
  assert.deepEqual(readFileSync(src), readFileSync(root + "kept.jpg"));
  const rows = db.getAllSync("SELECT * FROM parts ORDER BY id");
  assert.equal(rows[2].body, "A new sentence.");
  assert.equal(rows[3].song, "Rain");
  assert.equal(db.getAllSync("SELECT * FROM threads").length, 1);
  s.setSong(db, "parts", 4, null, null);
  assert.equal(
    db.getAllSync("SELECT song FROM boards WHERE id=1")[0].song,
    "Water",
  );
  db.close();
});
test("silent defaults and preferences", () => {
  assert.equal(volume(defaults, "ambience"), 0);
  assert.equal(restore('{"master":999}').master, 65);
  assert.equal(
    volume(restore('{"muted":false,"master":50,"effects":30}'), "effects"),
    0.15,
  );
});
test("migrate existing v1 without losing songs, edit and reorder", () => {
  const db = open(":memory:");
  s.initialize(db, 1);
  s.demoCopy(db);
  s.setSong(db, "boards", 1, "River", "https://example.org/river");
  s.initialize(db);
  const parts = () =>
    db.getAllSync("SELECT * FROM parts WHERE memory=1 ORDER BY position");
  s.addLetter(db, 1, "Dear river");
  const [first, second] = parts();
  s.swap(db, first, second);
  assert.equal(parts()[0].kind, "letter");
  s.revise(db, second.id, "Dear water");
  assert.equal(parts()[0].body, "Dear water");
  s.swap(db, ...parts());
  s.revise(db, second.id, second.body);
  assert.deepEqual(parts(), [first, second]);
  assert.equal(db.getAllSync("SELECT song FROM boards")[0].song, "River");
  assert.equal(db.getAllSync("PRAGMA user_version")[0].user_version, 4);
  db.close();
});

test("v3 artwork is confined to explicit sample copies", () => {
  const db = open(":memory:");
  s.initialize(db, 2);
  const old = s.addBoard(db, "By the river");
  s.addMemory(db, old, "Paper boats");
  s.initialize(db);
  s.demoCopy(db);
  s.addMemory(db, old, "The last ferry");
  assert.deepEqual(
    db
      .getAllSync("SELECT illustration FROM memories ORDER BY id")
      .map((m) => m.illustration),
    [null, "boat", "ferry", null],
  );
  db.close();
});

import {
  recordShelf,
  playerFor,
  promptFor,
  sources,
  reflectionSources,
} from "../apps/mobile/context.ts";
test("v4 preserves v3 boards, shares named places, validates dates and isolates AI sources", async () => {
  const db = open(":memory:");
  s.initialize(db, 3);
  s.demoCopy(db);
  s.initialize(db);
  const before = db.getAllSync("SELECT * FROM memories")[0];
  assert.equal(before.illustration, "boat");
  assert.equal(before.stamp, null);
  assert.equal(s.exifDate("2012:07:14 09:36:00"), "2012-07-14 09:36");
  assert.equal(s.exifDate("2021:02:29 25:61:00"), null);
  assert.throws(() =>
    s.details(db, "memories", 1, "2021-02-29", "River", null),
  );
  s.details(db, "memories", 1, "2012-07-14", "River", null);
  s.setSong(db, "memories", 1, "Water", "https://example.org/private");
  s.details(db, "parts", 1, "2012-07-14 09:36", "river", null, "Folded");
  s.write(db, 2, "NEVER_READ_OUTSIDE_SCOPE");
  const place = db.getAllSync("SELECT id FROM places")[0].id;
  assert.deepEqual(
    s.atPlace(db, place).map((x) => [x.kind, x.stamp]),
    [
      ["note", "2012-07-14 09:36"],
      ["memory", "2012-07-14"],
    ],
  );
  assert.deepEqual(s.atPlace(db, place + 1), []);
  const all = sources(db, 1);
  assert.equal(db.getAllSync("SELECT * FROM places").length, 1);
  assert(!JSON.stringify(all).includes("NEVER_READ_OUTSIDE_SCOPE"));
  assert(!JSON.stringify(all).includes("https://"));
  const linked = reflectionSources(db, 1, 2);
  const other = linked.find((s) => s.text === "NEVER_READ_OUTSIDE_SCOPE");
  assert.ok(other);
  assert(
    !promptFor(linked, new Set(["memory"]), "memory").includes(other.text),
  );
  assert(
    promptFor(linked, new Set([other.key, "place"]), "place").includes(
      other.text,
    ),
  );
  assert.throws(() =>
    promptFor(linked, new Set(linked.map((x) => x.key)), "memory"),
  );
  s.connect(db, 1, 1, 2, true);
  assert.deepEqual(reflectionSources(db, 1, 2), all);
  s.setSong(db, "boards", 1, "Water", "https://example.org/private");
  assert.deepEqual(
    recordShelf(db).map((group) => group.map((row) => row.memory)),
    [[0, 1]],
  );
  const quoted = promptFor(
    [{ key: "p", label: "note", text: "<".repeat(300) + "outside preview" }],
    new Set(["p"]),
    "p",
  );
  assert(!quoted.includes("outside preview"));
  const view = promptFor(all, new Set(["song", "place"]), "place");
  assert(!view.includes("Folded"));
  assert(view.includes("Water"));
  assert.throws(() => promptFor(all, new Set(), "song"));
  const names = new Set();
  const files = {
    stage: async () => {},
    publish: (n) => names.add(n),
    names: () => [...names],
    remove: (n) => names.delete(n),
  };
  for (const [kind, ext] of [
    ["video", "mp4"],
    ["voice", "m4a"],
    ["audio", "mp3"],
  ]) {
    const name = kind + "." + ext;
    const id = await s.attach(db, files, 1, {
      kind,
      name,
      stamp: null,
      source: "test",
      caption: "One",
    });
    assert.equal(
      db.getAllSync("SELECT kind FROM parts WHERE id=?", id)[0].kind,
      kind,
    );
    if (kind === "audio") {
      s.details(
        db,
        "parts",
        id,
        "",
        "",
        null,
        "Quiet tide\nPrivate transcript",
      );
      const local = recordShelf(db)
        .flat()
        .find((x) => x.part === id);
      assert.equal(local.title, "Quiet tide");
      assert(!JSON.stringify(local).includes("Private transcript"));
    }
    s.removePart(db, files, id);
    assert(!names.has(name));
  }
  names.add("orphan.mp4.tmp");
  names.add("firefly-v1.gguf");
  names.add("speech.bin.tmp");
  names.add("firefly-v1.gguf.tmp");
  names.add("lens.gguf.tmp");
  names.add("sight.gguf.tmp");
  s.reconcile(db, files);
  assert.deepEqual([...names], ["firefly-v1.gguf"]);
  db.close();
});
test("provider embeds are canonical and exclude query tracking", () => {
  assert.equal(
    playerFor("https://music.youtube.com/watch?v=abcdefghijk&list=private").src,
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
  );
  assert.equal(
    playerFor(
      "https://open.spotify.com/track/1234567890123456789012?si=private",
    ).src,
    "https://open.spotify.com/embed/track/1234567890123456789012",
  );
  for (const invalid of [
    "https://open.spotify.com.example.org/track/1234567890123456789012",
    "https://youtu.be/a",
    "https://example.org/?v=abcdefghijk",
  ])
    assert.equal(playerFor(invalid), null);
});

import {
  pack,
  unpack,
  restoreCopies,
  accountToken,
} from "../apps/mobile/archive.ts";
import { randomBytes } from "node:crypto";
async function crypt(raw) {
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
  return {
    async seal(data, additionalData) {
      const iv = randomBytes(12);
      return Buffer.concat([
        iv,
        Buffer.from(
          await crypto.subtle.encrypt(
            { name: "AES-GCM", iv, additionalData },
            key,
            data,
          ),
        ),
      ]);
    },
    async open(box, additionalData) {
      return new Uint8Array(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: box.slice(0, 12), additionalData },
          key,
          box.slice(12),
        ),
      );
    },
  };
}
function reader(bytes) {
  let offset = 0;
  return {
    readBytes: async (n) => bytes.slice(offset, (offset += n)),
    close() {},
  };
}
function writer(array) {
  return {
    writeBytes: async (bytes) => {
      array.push(bytes);
    },
    close() {},
  };
}
test("encrypted archive restores as copies, rejects edits and rolls back invalid links", async () => {
  const db = open(":memory:");
  s.initialize(db);
  s.demoCopy(db);
  s.details(db, "memories", 1, "2020-01-01", "Pier", null);
  s.setSong(db, "memories", 1, "A song", "https://example.org/music");
  db.runSync(
    "INSERT INTO parts(memory,kind,path) VALUES(1,'video','archive.mp4')",
  );
  const reviewed =
    "0.6s · A boat on the water.\n3.0s · Hands folding paper.\nA ferry horn.";
  db.runSync("UPDATE parts SET caption=? WHERE path='archive.mp4'", reviewed);
  db.runSync("INSERT INTO prefs VALUES(2,?)", "excluded-tone-setting");
  const source = randomBytes(1000000);
  const code = randomBytes(32).toString("hex");
  const output = [];
  await pack(db, code, randomBytes(16), crypt, writer(output), () => ({
    size: source.length,
    open: () => reader(source),
  }));
  const data = Buffer.concat(output);
  assert(
    !data.includes("Pier") &&
      !data.includes("Paper boats") &&
      !data.includes(code),
  );
  const imported = [];
  const read = (v, key = code) =>
    unpack(reader(v), v.length, key, crypt, (ext) => ({
      name: "restored." + ext,
      writer: writer(imported),
    }));
  await assert.rejects(read(data, accountToken(code)));
  await assert.rejects(read(data.slice(0, -1)));
  await assert.rejects(read(Buffer.concat([data, Buffer.alloc(1)])));
  const modified = Buffer.from(data);
  modified[modified.length - 2] ^= 1;
  await assert.rejects(read(modified));
  imported.length = 0;
  const info = await read(data);
  assert.deepEqual(Buffer.concat(imported), source);
  assert(!JSON.stringify(info).includes("excluded-tone-setting"));
  assert(!data.includes("Hands folding paper"));
  const bad = structuredClone(info);
  bad.threads[0].b = 999;
  assert.throws(() => restoreCopies(db, bad, () => {}));
  const unsafe = structuredClone(info);
  unsafe.boards[0].url = "file:///bad";
  assert.throws(() => restoreCopies(db, unsafe, () => {}));
  assert.throws(() =>
    restoreCopies(db, info, () => {
      throw Error("disk full");
    }),
  );
  assert.equal(db.getAllSync("SELECT * FROM boards").length, 1);
  assert.equal(
    restoreCopies(db, info, () => {}),
    1,
  );
  assert.equal(
    db.getAllSync("SELECT caption FROM parts WHERE path='restored.mp4'")[0]
      .caption,
    reviewed,
  );
  assert.equal(db.getAllSync("SELECT * FROM threads").length, 2);
  assert.equal(db.getAllSync("SELECT * FROM places").length, 1);
  assert.equal(
    db.getAllSync("SELECT * FROM memories WHERE id=3")[0].song,
    "A song",
  );
  assert.equal(
    db.getAllSync("SELECT * FROM parts WHERE path='restored.mp4'")[0].memory,
    3,
  );
  db.close();
});

import {
  conversation,
  defaultMood,
  related,
  readable,
} from "../apps/mobile/dialogue.ts";
test("dialogue distinguishes subjects, limits history, and uses only reviewed selections", () => {
  const db = open(":memory:");
  s.initialize(db);
  s.demoCopy(db);
  const subject = { name: "River", kind: "place", memories: [1, 1] };
  assert.deepEqual(
    related(db, subject).map((x) => x.id),
    [1],
  );
  const all = [
    {
      key: "a",
      label: "voice",
      text: "rain" + "a".repeat(156) + "after preview",
    },
    { key: "b", label: "photo", text: "private image" },
  ];
  const history = Array.from({ length: 5 }, (_, i) => ({
    user: "question" + i,
    reply: "reply" + i,
  }));
  const build = (kind) =>
    conversation(
      { ...subject, kind },
      defaultMood({ ...subject, kind }),
      all,
      new Set(["a"]),
      "a",
      history,
      "What can I hear?",
    );
  const chat = build("place");
  assert.match(chat[0].content, /landscape/);
  assert.match(chat[0].content, /rain/);
  assert.match(build("song")[0].content, /rhythmic/);
  assert.match(build("memory")[0].content, /scrapbook/);
  assert.equal(chat.at(-1).content, "What can I hear?");
  assert.equal(chat[1].content, "question2");
  assert.doesNotMatch(
    JSON.stringify(chat),
    /private image|after preview|reply1/,
  );
  assert.doesNotMatch(
    JSON.stringify(
      conversation(subject, "Tender", all, new Set(), "", [], "hello"),
    ),
    /rain|private image/,
  );
  assert.throws(() =>
    conversation(subject, "Tender", all, new Set(["b"]), "a", [], "hello"),
  );
  assert.equal(readable("I was there beside you."), null);
  assert.equal(readable("A quiet sound."), "A quiet sound.");
  db.close();
});

import { preferredMood, saveMood } from "../apps/mobile/dialogue.ts";
test("voice preferences stay separate from settings, song titles and dialogue", () => {
  const db = open(":memory:");
  s.initialize(db);
  db.runSync("INSERT INTO prefs VALUES(1,?)", "settings");
  const song = {
    kind: "song",
    identity: "https://example.org/one",
    name: "Secret name",
    memories: [1],
  };
  const second = { ...song, identity: "https://example.org/two" };
  const original = preferredMood(db, second);
  const mood = original === "Tender" ? "Curious" : "Tender";
  saveMood(db, song, mood);
  assert.equal(preferredMood(db, song), mood);
  assert.equal(preferredMood(db, second), original);
  assert.equal(
    db.getAllSync("SELECT value FROM prefs WHERE id=1")[0].value,
    "settings",
  );
  assert.doesNotMatch(
    db.getAllSync("SELECT value FROM prefs WHERE id=2")[0].value,
    /Secret|https/,
  );
  db.close();
});

import { passages } from "../apps/mobile/dialogue.ts";
test("a late frame can be included without unrelated passages", () => {
  const rows = passages([
    {
      key: "linked-3-p99",
      label: "video",
      text: "other " + "a".repeat(153) + "🌊\n5s · empty bench",
    },
  ]);
  assert.ok(
    rows.every((row) => row.text.length <= 160 && row.text.isWellFormed()),
  );
  const key = rows.at(-1).key;
  const request = JSON.stringify(
    conversation(
      { kind: "memory", name: "Boats", memories: [1] },
      "Tender",
      rows,
      new Set([key]),
      key,
      [],
      "What stands out?",
    ),
  );
  assert.match(request, /empty bench/);
  assert.doesNotMatch(request, /other aaaa/);
});

import { groundedReply } from "../apps/mobile/dialogue.ts";
test("unsupported details are withheld and model replies are never treated as evidence", () => {
  const subject = { name: "Paper boats", kind: "memory", memories: [1] };
  const sources = [{ key: "p", label: "video", text: "sky, sun and water" }];
  const history = [{ user: "What do you notice?", reply: "A blue sky" }];
  for (const response of [
    "A blue sky.",
    "It was raining.",
    "With your sister.",
    "In 1997.",
  ])
    assert.equal(
      groundedReply(response, subject, sources, history, "And the sky?"),
      null,
    );
  assert.equal(
    groundedReply("A blue sky.", subject, sources, history, "It was blue."),
    "A blue sky.",
  );
});

import { reading } from "../apps/mobile/reading.ts";
test("reading stays silent when muted or at zero and uses the chosen tone", () => {
  assert.equal(reading("song", "Tender", 65, true), null);
  assert.equal(reading("place", "Curious", 0, false), null);
  assert.equal(reading("memory", "Tender", NaN, false), null);
  const river = reading("place", "Tender", 30, false);
  const song = reading("song", "Playful", 110, false);
  assert.equal(river.volume, 0.3);
  assert.equal(song.volume, 1);
  assert.ok(river.pace < song.pace && river.pitch < song.pitch);
});
