import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import * as s from "../apps/mobile/store.ts";
import * as v from "../apps/mobile/visits.ts";
import {
  ArchiveError,
  missingMedia,
  pack,
  restoreCopies,
  unpack,
} from "../apps/mobile/archive.ts";
import { groundedReply, plainInvitation } from "../apps/mobile/dialogue.ts";

function open() {
  const db = new DatabaseSync(":memory:");
  return {
    execSync: (sql) => db.exec(sql),
    runSync: (sql, ...args) => ({
      lastInsertRowId: Number(db.prepare(sql).run(...args).lastInsertRowid),
    }),
    getAllSync: (sql, ...args) =>
      db
        .prepare(sql)
        .all(...args)
        .map((r) => ({ ...r })),
  };
}
function shelf(...start) {
  const names = new Set(start);
  return {
    kept: names,
    names: () => [...names],
    stage: async (_, n) => void names.add(n + ".tmp"),
    publish: (n) => (names.delete(n + ".tmp"), names.add(n)),
    remove: (n) => names.delete(n),
  };
}
const dump = (db) =>
  ["boards", "memories", "parts", "threads", "drafts"].map((t) =>
    db.getAllSync(`SELECT * FROM ${t} ORDER BY 1,2`),
  );

test("v4 libraries gain layout, seasons and drafts without losing threads", () => {
  const db = open();
  s.initialize(db, 4);
  s.demoCopy(db);
  s.initialize(db);
  assert.equal(db.getAllSync("PRAGMA user_version")[0].user_version, 5);
  assert.equal(db.getAllSync("SELECT * FROM threads").length, 1);
  assert.equal(db.getAllSync("SELECT * FROM memories")[0].x, null);
  s.mark(db, 1, "Monsoon", "Longing");
  assert.throws(() => s.mark(db, 1, "Mud", null));
  assert.throws(() => s.mark(db, 1, null, "Sad"));
  s.rename(db, "memories", 1, "  Folded boats ");
  assert.equal(
    db.getAllSync("SELECT title FROM memories WHERE id=1")[0].title,
    "Folded boats",
  );
  assert.throws(() => s.rename(db, "boards", 1, "  "));
  s.noteThread(db, 1, 2, 1, "Same evening");
  assert.equal(
    db.getAllSync("SELECT note FROM threads")[0].note,
    "Same evening",
  );
});

test("removing a memory or board can be undone exactly, then releases its files", async () => {
  const db = open();
  s.initialize(db);
  s.demoCopy(db);
  const files = shelf();
  await s.attach(db, files, 1, {
    kind: "photo",
    source: "x",
    name: "a.jpg",
    stamp: "2012",
    caption: null,
  });
  s.details(db, "memories", 1, "2012-07", "Pier", null);
  s.saveDraft(db, "note:1", 1, "note", "Half a thought");
  const before = dump(db);
  for (const take of [s.takeMemory, s.takeBoard]) {
    const removal = take(db, files, 1);
    assert.equal(db.getAllSync("SELECT * FROM memories WHERE id=1").length, 0);
    assert(files.kept.has("a.jpg"));
    removal.undo();
    removal.finish();
    assert.deepEqual(dump(db), before);
    assert(files.kept.has("a.jpg"));
  }
  const other = s.addBoard(db, "Elsewhere");
  s.addMemory(db, other, "Tree");
  s.takeBoard(db, files, 1).finish();
  assert.equal(files.kept.size, 0);
  assert.equal(db.getAllSync("SELECT * FROM places").length, 0);
  assert.deepEqual(
    db.getAllSync("SELECT title FROM memories").map((m) => m.title),
    ["Tree"],
  );
  // Closed before finishing: startup clears the file.
  await s.attach(db, files, 3, {
    kind: "photo",
    source: "x",
    name: "b.jpg",
    stamp: null,
    caption: null,
  });
  s.takePart(db, files, db.getAllSync("SELECT id FROM parts")[0].id);
  s.reconcile(db, files);
  assert.equal(files.kept.size, 0);
});

test("the first move keeps the rest of the table still and stays in bounds", () => {
  const db = open();
  s.initialize(db);
  s.demoCopy(db);
  s.addMemory(db, 1, "Rain");
  const rows = () =>
    db.getAllSync("SELECT * FROM memories WHERE board=1 ORDER BY id");
  const seen = s.layout(rows());
  s.settle(db, 1, { id: 2, x: 5, y: -1 });
  const [a, b, c] = rows();
  assert.deepEqual([a.x, a.y], [seen.get(1).x, seen.get(1).y]);
  assert.deepEqual([c.x, c.y], [seen.get(3).x, seen.get(3).y]);
  assert.equal(b.y, 0);
  assert.ok(Math.abs(b.x + s.span - 1) < 1e-9);
  assert(b.z > a.z);
  assert.throws(() => s.settle(db, 1, { id: 2, x: NaN, y: 0 }));
  s.addMemory(db, 1, "New");
  const fresh = s.layout(rows());
  assert(fresh.get(4).y >= Math.max(a.y, b.y, c.y));
  const back = s.tidy(db, 1);
  assert.equal(rows()[1].x, null);
  back();
  assert.equal(rows()[1].y, 0);
});

test("dates can be a year or a month, and only real years appear", () => {
  const db = open();
  s.initialize(db);
  s.demoCopy(db);
  assert.equal(s.checkStamp("2012"), "2012");
  assert.equal(s.checkStamp("2012-07"), "2012-07");
  for (const bad of ["2012-13", "201", "2012-7", "2012-00"])
    assert.throws(() => s.checkStamp(bad));
  assert.equal(s.when("2012"), "2012");
  assert.equal(s.when("2012-07"), "July 2012");
  assert.equal(s.when("2012-07-04 09:05"), "4 July 2012, 09:05");
  s.details(db, "memories", 1, "2012-07", "Ghat", null);
  s.details(db, "parts", 2, "2026", "ghat", null);
  s.addMemory(db, 1, "Undated 100%");
  s.mark(db, 1, "Monsoon", null);
  assert.deepEqual(s.years(db), ["2012", "2026"]);
  const list = (f, n = 10, o = 0) => s.moments(db, f, n, o).map((m) => m.title);
  assert.deepEqual(list({}), ["The last ferry", "Paper boats", "Undated 100%"]);
  assert.deepEqual(list({}, 1, 1), ["Paper boats"]);
  assert.deepEqual(list({ year: "2012" }), ["Paper boats"]);
  assert.deepEqual(list({ season: "Monsoon" }), ["Paper boats"]);
  assert.deepEqual(list({ text: "oars" }), ["The last ferry"]);
  assert.deepEqual(list({ text: "0%" }), ["Undated 100%"]);
  assert.deepEqual(list({ text: "_" }), []);
  const place = db.getAllSync("SELECT id FROM places")[0].id;
  assert.deepEqual(
    s.group(s.traces(db, place), "year").map((y) => [y.name, y.entries.length]),
    [
      ["2012", 1],
      ["2026", 1],
    ],
  );
  assert.deepEqual(
    s.group(s.traces(db, null), "season").map((g) => g.name),
    ["Monsoon"],
  );
  s.keepPlace(db, "Garden");
  s.prunePlaces(db);
  assert.equal(db.getAllSync("SELECT * FROM places").length, 2);
  s.forgetPlace(db, place);
  assert.equal(
    db.getAllSync("SELECT place_id FROM memories WHERE id=1")[0].place_id,
    null,
  );
});

test("unfinished words and interrupted recordings survive a restart", async () => {
  const db = open();
  s.initialize(db);
  s.demoCopy(db);
  s.saveDraft(db, "letter:1", 1, "letter", "Dear ri");
  s.saveDraft(db, "letter:1", 1, "letter", "Dear river");
  assert.equal(s.drafts(db).length, 1);
  s.saveDraft(db, "letter:1", 1, "letter", "  ");
  assert.equal(s.drafts(db).length, 0);
  const files = shelf();
  const media = {
    kind: "voice",
    source: "cache",
    name: "v-1.m4a",
    stamp: "2026-01-02 10:00",
    caption: null,
  };
  const key = await s.holdVoice(db, files, 1, media);
  s.reconcile(db, files);
  assert(files.kept.has("v-1.m4a"));
  const id = s.keepVoice(db, key);
  assert.equal(
    db.getAllSync("SELECT stamp FROM parts WHERE id=?", id)[0].stamp,
    media.stamp,
  );
  assert.equal(s.drafts(db).length, 0);
  const second = await s.holdVoice(db, files, 1, { ...media, name: "v-2.m4a" });
  s.dropDraft(db, second, files);
  assert.deepEqual([...files.kept], ["v-1.m4a"]);
});

test("visit invitations wait, rest and forget", () => {
  const db = open();
  s.initialize(db);
  s.demoCopy(db);
  const place = s.keepPlace(db, "Ghat");
  const min = 60000;
  const noon = new Date(2026, 5, 10, 12).getTime();
  assert.equal(v.arrive(db, place, noon), null);
  assert.equal(v.leave(db, place, noon + 60 * min), null, "not opted in");
  db.runSync("UPDATE places SET monitor=1 WHERE id=?", place);
  // Leaving without arriving, as Android reports when monitoring begins.
  assert.equal(v.leave(db, place, noon), null);
  // A quick pass leaves nothing behind.
  v.arrive(db, place, noon);
  assert.equal(v.leave(db, place, noon + 9 * min), null);
  assert.equal(db.getAllSync("SELECT * FROM visits").length, 0);
  // Duplicate arrivals keep the first time.
  v.arrive(db, place, noon);
  v.arrive(db, place, noon + 8 * min);
  assert.equal(v.leave(db, place, noon + 11 * min), noon + 31 * min);
  assert.equal(v.leave(db, place, noon + 12 * min), null);
  v.noticed(db, place, "n1");
  assert.equal(v.invitation(db, noon + 30 * min), undefined);
  // Coming back cancels it.
  assert.equal(v.arrive(db, place, noon + 15 * min), "n1");
  assert.equal(v.invitation(db, noon + 40 * min), undefined);
  assert.equal(v.leave(db, place, noon + 50 * min), noon + 70 * min);
  const due = v.invitation(db, noon + 71 * min);
  assert.equal(due.name, "Ghat");
  v.answer(db, due, noon + 72 * min);
  assert.equal(db.getAllSync("SELECT * FROM visits").length, 0);
  // Rest after an invitation.
  v.arrive(db, place, noon + 100 * min);
  assert.equal(v.leave(db, place, noon + 160 * min), null);
  // Already written about.
  const later = noon + 5 * 24 * 60 * min;
  v.arrive(db, place, later);
  db.runSync(
    "UPDATE memories SET place_id=?,stamp=? WHERE id=1",
    place,
    s.now(new Date(later + 5 * min)),
  );
  assert.equal(v.leave(db, place, later + 60 * min), null);
  // Late evening waits for nine in the morning.
  const ten = new Date(2026, 5, 20, 22).getTime();
  assert.equal(v.gentleHour(ten), new Date(2026, 5, 21, 9).getTime());
  assert.equal(
    v.gentleHour(new Date(2026, 5, 20, 3).getTime()),
    new Date(2026, 5, 20, 9).getTime(),
  );
  // Ignored invitations expire.
  v.arrive(db, place, later + 9e8);
  v.leave(db, place, later + 9e8 + 30 * min);
  assert.equal(v.invitation(db, later + 9e8 + 10 * 24 * 60 * min), undefined);
});

const crypt = async (raw) => {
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
};
const reader = (bytes) => {
  let at = 0;
  return { readBytes: async (n) => bytes.slice(at, (at += n)), close() {} };
};
test("a missing file no longer blocks a backup, and failures say why", async () => {
  const db = open();
  s.initialize(db);
  s.demoCopy(db);
  for (const [name, caption] of [
    ["lost.jpg", "Grandpa's gate"],
    ["empty.mp4", null],
    ["here.jpg", "Still here"],
  ])
    db.runSync(
      "INSERT INTO parts(memory,path,kind,caption,stamp) VALUES(1,?,?,?,'2001')",
      name,
      name.endsWith("mp4") ? "video" : "photo",
      caption,
    );
  s.setSong(db, "parts", 3, "Rain", "https://example.org/rain");
  s.settle(db, 1, { id: 1, x: 0.1, y: 0.2 });
  s.mark(db, 1, "Winter", "Heavy");
  s.noteThread(db, 1, 1, 2, "Same week");
  const place = s.keepPlace(db, "Gate");
  db.runSync("UPDATE places SET monitor=1,lat=1,lon=2 WHERE id=?", place);
  const good = randomBytes(700000);
  const asset = (p) =>
    p === "here.jpg"
      ? { size: good.length, open: () => reader(good) }
      : p === "empty.mp4"
        ? { size: 0, open: () => reader(good) }
        : null;
  assert.deepEqual(missingMedia(db, asset), [
    { title: "Paper boats", kind: "photo" },
    { title: "Paper boats", kind: "video" },
  ]);
  const out = [];
  const code = randomBytes(32).toString("hex");
  await pack(
    db,
    code,
    randomBytes(16),
    crypt,
    { writeBytes: async (b) => void out.push(b), close() {} },
    asset,
  );
  const data = Buffer.concat(out);
  const read = (bytes, key = code) =>
    unpack(reader(bytes), bytes.length, key, crypt, (ext) => ({
      name: "r." + ext,
      writer: { writeBytes: async () => {}, close() {} },
    }));
  const why = (reason) => (e) =>
    e instanceof ArchiveError && e.reason === reason;
  await assert.rejects(read(data, "0".repeat(64)), why("code"));
  await assert.rejects(read(Buffer.alloc(99, 7)), why("format"));
  await assert.rejects(read(Buffer.alloc(3)), why("format"));
  await assert.rejects(read(data.slice(0, 60)), why("damaged"));
  const info = await read(data);
  assert(!JSON.stringify(info).includes("monitor"));
  const target = open();
  s.initialize(target);
  s.addBoard(target, "By the river");
  restoreCopies(target, info, () => {});
  const parts = target.getAllSync("SELECT * FROM parts WHERE stamp='2001'");
  assert.deepEqual(
    parts.map((p) => [p.kind, p.body, p.path]),
    [
      ["note", "Grandpa's gate", null],
      ["note", "(video file missing)", null],
      ["photo", null, "r.jpg"],
    ],
  );
  const m = target.getAllSync("SELECT * FROM memories")[0];
  assert.deepEqual([m.x, m.season, m.feeling], [0.1, "Winter", "Heavy"]);
  assert.equal(
    target.getAllSync("SELECT note FROM threads")[0].note,
    "Same week",
  );
  assert.equal(
    target.getAllSync("SELECT title FROM boards ORDER BY id DESC")[0].title,
    "By the river (restored)",
  );
  const restored = target.getAllSync("SELECT * FROM places")[0];
  assert.deepEqual([restored.monitor, restored.lat], [0, 1]);
  // Files made by version 1 still open.
  const old = structuredClone(info);
  old.version = 1;
  for (const x of old.memories)
    for (const k of ["x", "y", "z", "season", "feeling"]) delete x[k];
  for (const x of old.places) (delete x.lat, delete x.lon, delete x.kept);
  for (const x of old.threads) delete x.note;
  for (const x of old.parts) if (x.path) x.path = "old.jpg";
  assert.equal(
    restoreCopies(target, old, () => {}),
    1,
  );
});

test("invented details are held back in many languages", () => {
  const subject = { name: "River", kind: "place", memories: [1] };
  const sources = [
    { key: "a", label: "note", text: "Mi padre doblaba barcos de papel, rojo" },
  ];
  const check = (reply, message = "hola", src = sources) =>
    groundedReply(reply, subject, src, [], message);
  assert.equal(check("¿Recuerdas el vestido azul?"), null);
  assert.equal(check("¿Tu madre estaba allí?"), null);
  assert.equal(check("¿Qué sonido recuerdas?"), "¿Qué sonido recuerdas?");
  // The same colour in another language counts as given.
  assert.ok(check("Do you still keep the red one?"));
  // Outside English, statements need the person's own words.
  assert.equal(check("El viento cantaba sobre las montañas."), null);
  assert.ok(check("Barcos de papel doblaba."));
  assert.equal(check("¿Fue en 1987?"), null);
  const hindi = [{ key: "a", label: "note", text: "हम नदी के किनारे बैठे थे" }];
  assert.equal(check("क्या बारिश हो रही थी?", "नमस्ते", hindi), null);
  assert.ok(check("आपको कौन सी आवाज़ याद है?", "नमस्ते", hindi));
  assert.equal(check("क्या यह १९९७ था?", "नमस्ते", hindi), null);
  assert.ok(check("क्या यह १९९७ था?", "1997", hindi));
  const bengali = [{ key: "a", label: "note", text: "আমরা নৌকা বানাতাম" }];
  assert.equal(check("তোমার মা কি সেখানে ছিল?", "হ্যাঁ", bengali), null);
  assert.equal(
    check("你还记得妈妈吗？", "你好", [
      { key: "a", label: "n", text: "河边的纸船" },
    ]),
    null,
  );
  // One good sentence is kept, the invented one is dropped.
  assert.equal(
    check("What do you hear when you fold it? It was raining.", "paper"),
    "What do you hear when you fold it?",
  );
  // Invented names and places.
  assert.equal(check("Was it with Maria by the water?", "hello"), null);
  assert.match(plainInvitation(subject, sources), /Mi padre/);
});
