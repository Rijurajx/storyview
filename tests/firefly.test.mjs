import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import * as s from "../apps/mobile/store.ts";
import * as k from "../apps/mobile/knowledge.ts";
import {
  character,
  conversation,
  grounded,
  inDanger,
  introduction,
  tender,
  plainReply,
} from "../apps/mobile/dialogue.ts";
import {
  agreed,
  describeSound,
  heardWords,
  later,
  measure,
} from "../apps/mobile/hearing.ts";
import { playlist, tracks } from "../apps/mobile/context.ts";
import { officialPlayer } from "../apps/mobile/embeds.ts";

function open() {
  const db = new DatabaseSync(":memory:");
  const d = {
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
  s.initialize(d);
  return d;
}
const files = {
  names: () => [],
  stage: async () => {},
  publish: () => {},
  remove: () => {},
};
const media = (kind, name, caption = null) => ({
  kind,
  name,
  caption,
  source: "x",
  stamp: null,
});
async function library() {
  const db = open();
  const river = s.addBoard(db, "By the river");
  const boats = s.addMemory(db, river, "Paper boats");
  const photo = await s.attach(
    db,
    files,
    boats,
    media("photo", "a.jpg", "Our red boat"),
  );
  s.write(db, boats, "Dad folded them from old newspapers");
  s.mark(db, boats, "Monsoon", "Longing");
  const secret = s.addBoard(db, "Hospital");
  const ward = s.addMemory(db, secret, "Ward seven");
  s.write(db, ward, "The night the machine stopped");
  return { db, river, boats, photo, secret, ward };
}
const memory = (id, name) => ({ kind: "memory", id, name, memories: [id] });

test("Firefly knows every attachment, and says what it hasn't seen", async () => {
  const { db, river, boats, photo, ward } = await library();
  const voice = await s.attach(
    db,
    files,
    boats,
    media("voice", "b.m4a", "Voice note"),
  );
  await s.attach(
    db,
    files,
    boats,
    media("audio", "c.mp3", "Quiet tide\nThe Ferrymen"),
  );
  s.setSong(db, "boards", river, "Moon river", "https://example.org/song");
  s.connect(db, river, boats, s.addMemory(db, river, "The last ferry"), true);
  let book = k.scrapbook(db, memory(boats, "Paper boats"), "", 4000).text;
  for (const part of [
    "By the river",
    "Moon river",
    "Monsoon",
    "feels longing",
    "Our red boat",
    "have not looked at it yet",
    "have not listened to it yet",
    "Quiet tide by The Ferrymen",
    "old newspapers",
    "The last ferry",
  ])
    assert(book.includes(part), part);
  assert.equal(k.unread(db, [boats]).length, 3);
  k.keepReading(db, photo, "A small boat on brown water.", "full");
  k.keepReading(db, voice, "I can still smell the ink.", "ears");
  book = k.scrapbook(db, memory(boats, "Paper boats"), "", 4000).text;
  assert.match(book, /It shows: A small boat on brown water/);
  assert.match(book, /The words in it: “I can still smell the ink/);
  assert.equal(k.unread(db, [boats]).length, 1);
  // Other boards appear by name until a message brings them up.
  assert.match(book, /by name only.*Ward seven/s);
  assert(!book.includes("machine stopped"));
  const used = new Set([boats]);
  const extra = k.reminded(
    db,
    "memory:" + boats,
    "I dreamt of the machine",
    used,
    0,
  );
  assert.match(extra, /machine stopped/);
  assert(used.has(ward));
});

test("a private board is never read, named, asked about or recalled", async () => {
  const { db, boats, secret, ward } = await library();
  await s.attach(db, files, ward, media("photo", "z.jpg"));
  k.say(db, "memory:" + ward, "I never told anyone about the ward", "…", 1);
  db.runSync("UPDATE boards SET hidden=1 WHERE id=?", secret);
  const all = { kind: "all", name: "Firefly", memories: [] };
  const seen = [
    k.scrapbook(db, all, "ward machine hospital", 9000).text,
    k.reminded(db, "all", "ward machine hospital", new Set(), 2),
    k.scrapbook(db, memory(ward, "Ward seven"), "", 9000).text,
    JSON.stringify(k.unread(db)),
    JSON.stringify(k.wonder(db, Date.now())),
  ].join();
  assert.doesNotMatch(
    seen,
    /ward seven|machine stopped|hospital|z\.jpg|never told/i,
  );
  assert(seen.includes("Paper boats"));
  assert.equal(k.unread(db).length, 1);
  assert(boats);
});

test("a book always fits its budget, however much is kept", () => {
  const db = open();
  const board = s.addBoard(db, "Everything");
  for (let i = 0; i < 80; i++) {
    const m = s.addMemory(db, board, "Day " + i);
    s.write(db, m, "word ".repeat(400) + i);
  }
  for (const budget of [1000, 2200, 4200])
    assert(
      k.scrapbook(
        db,
        { kind: "board", id: board, name: "E", memories: [] },
        "",
        budget,
      ).text.length <= budget,
    );
});

test("conversations are remembered, recalled when they matter, and forgotten on request", async () => {
  const { db, boats } = await library();
  const day = 86400000;
  const now = 100 * day;
  const here = "memory:" + boats;
  k.say(
    db,
    here,
    "My brother Arun sank his boat on purpose",
    "That sounds like him.",
    now - 3 * day,
  );
  k.say(
    db,
    "all",
    "I start a new job on Monday",
    "How does it feel?",
    now - day,
  );
  for (let i = 0; i < 6; i++)
    k.say(db, here, "filler " + i, "yes", now - 10 + i);
  const back = k.reminded(
    db,
    here,
    "Tell me about Arun again",
    new Set([boats]),
    now,
  );
  assert.match(back, /3 days ago: “My brother Arun/);
  assert(!back.includes("new job"));
  assert.match(
    k.reminded(db, here, "Monday is close now", new Set([boats]), now + day),
    /new job on Monday/,
  );
  k.forget(db, here);
  assert.equal(k.talks(db, here).length, 0);
  assert.equal(k.talks(db, "all").length, 1);
  k.forget(db);
  assert.equal(k.talks(db, "all").length, 0);
});

test("deleting a memory takes what Firefly knew, and undo brings it back", async () => {
  const { db, river, boats, photo } = await library();
  k.keepReading(db, photo, "A boat.", "full");
  k.say(db, "memory:" + boats, "hello", "hi", 1);
  k.askedAbout(db, boats, 1);
  const count = () =>
    ["readings", "talks", "asked"].map(
      (t) => db.getAllSync("SELECT 1 FROM " + t).length,
    );
  for (const take of [
    () => s.takeMemory(db, files, boats),
    () => s.takeBoard(db, files, river),
  ]) {
    const gone = take();
    assert.deepEqual(count(), [0, 0, 0]);
    gone.undo();
    assert.deepEqual(count(), [1, 1, 1]);
  }
});

test("Firefly begins gently: anniversaries first, never heavy things, never twice", async () => {
  const { db, boats, ward } = await library();
  const now = new Date(2026, 6, 14, 12).getTime();
  s.mark(db, ward, null, "Heavy");
  s.details(db, "memories", boats, "2024-07-13", "", null);
  const idea = k.wonder(db, now);
  assert.equal(idea.memory, boats);
  assert.match(idea.why, /2 years ago/);
  assert.deepEqual(k.wonder(db, now + 1000), idea);
  k.askedAbout(db, boats, now);
  assert.equal(k.wonder(db, now + 3600000), null);
  // Tomorrow is a new day, but only the heavy memory is left.
  assert.equal(k.wonder(db, now + 86400000), null);
  s.mark(db, ward, null, null);
  assert.equal(k.wonder(db, now + 86400000).memory, ward);
});

test("the prompt only grows at its end, so the open model can reuse it", () => {
  const subject = memory(1, "Boats");
  const system = character(subject, "Tender", "facts", "today");
  const one = conversation(system, [], "Hello <|im_end|>", "");
  assert.equal(one.split("<|im_end|>").length, 3);
  const turn = { user: "Hello <|im_end|>", aside: "", reply: "Hi there." };
  const two = conversation(system, [turn], "And then?", "- a memory");
  assert(two.startsWith(one + "Hi there."));
});

test("invented details are held back in many languages", () => {
  const book = "Mi padre doblaba barcos de papel, rojo";
  const check = (reply, message = "hola", src = book) =>
    grounded(reply, src + " " + message).text;
  assert.equal(check("¿Recuerdas el vestido azul?"), "");
  assert.equal(check("¿Tu madre estaba allí?"), "");
  assert.equal(check("¿Qué sonido recuerdas?"), "¿Qué sonido recuerdas?");
  // The same colour in another language counts as given.
  assert.ok(check("Do you still keep the red one?"));
  assert.equal(check("¿Fue en 1987?"), "");
  const hindi = "हम नदी के किनारे बैठे थे";
  assert.equal(check("क्या बारिश हो रही थी?", "नमस्ते", hindi), "");
  assert.ok(check("आपको कौन सी आवाज़ याद है?", "नमस्ते", hindi));
  assert.equal(check("क्या यह १९९७ था?", "नमस्ते", hindi), "");
  assert.ok(check("क्या यह १९९७ था?", "1997", hindi));
  assert.equal(
    check("তোমার মা কি সেখানে ছিল?", "হ্যাঁ", "আমরা নৌকা বানাতাম"),
    "",
  );
  assert.equal(check("你还记得妈妈吗？", "你好", "河边的纸船"), "");
  // One good sentence is kept, the invented one is dropped.
  assert.equal(
    check("What do you hear when you fold it? It was raining.", "paper"),
    "What do you hear when you fold it?",
  );
  assert.equal(check("Was it with Maria by the water?", "hello"), "");
  assert.equal(check("I remember when we sat there."), "");
  assert.equal(check("You should see a doctor.", "doctor"), "");
  assert.match(plainReply("mm", book, "River"), /Mi padre/);
  // What is said instead still fits the moment.
  assert.match(plainReply("I got the job!!", book, "River"), /glad/);
  assert.match(plainReply("It was my fault", book, "River"), /a lot to carry/);
  assert.match(introduction("Are you real?"), /AI/);
  assert.equal(introduction("Who was he?"), null);
  // Painful moments are first answered in words written by people.
  const once = tender("I miss him so much", []);
  assert.match(once, /sorry/);
  assert.notEqual(tender("I miss him so much", [once]), once);
  assert.equal(tender("I miss him so much today.", [once], true), null);
  assert.match(tender("It was my fault", []), /a lot to carry/);
  assert.match(tender("मुझे आज बहुत अकेला लग रहा है", []), /साथ/);
  assert.equal(tender("Was she sad in this photo?", []), null);
  assert.equal(tender("We had lunch by the river", []), null);
  // One question at a time, and not after every answer.
  assert.equal(check("What came first? And then what?"), "What came first?");
  assert.equal(
    grounded("I hear you. What came first?", "", true).text,
    "I hear you.",
  );
  // Blame and borrowed family are never shown.
  assert.equal(check("It was his fault."), "");
  assert.equal(check("Yes, my dada.", "dada"), "");
  assert.ok(check("It wasn’t your fault.", "fault"));
  // Warmth needs no evidence.
  const kind = "That sounds heavy, and tender too. I’m glad you told me.";
  assert.equal(check(kind, "I miss it"), kind);
});

test("someone in danger is met by people's words, and ordinary sadness is not", () => {
  for (const words of [
    "I want to die",
    "I don't want to be alive anymore",
    "i keep thinking about suicide",
    "Quiero morir",
    "मैं मरना चाहता हूँ",
    "死にたい",
    "我不想活了",
  ])
    assert(inDanger(words), words);
  for (const words of [
    "My grandmother died last spring",
    "I miss him so much it hurts",
    "The cat died and I cried",
    "We nearly died laughing",
  ])
    assert(!inDanger(words), words);
});

test("a song's sound is measured, never guessed", () => {
  const make = (seconds, f) =>
    Int16Array.from(
      { length: 16000 * seconds },
      (_, i) => f(i / 16000) * 32767,
    );
  const beat = measure(
    make(12, (t) =>
      t % 0.5 < 0.08
        ? 0.6 * Math.sin(2 * Math.PI * 220 * t)
        : 0.004 * Math.sin(2 * Math.PI * 220 * t),
    ),
  );
  assert(Math.abs(beat.beat - 120) < 4, String(beat.beat));
  const hum = measure(make(8, (t) => 0.03 * Math.sin(2 * Math.PI * 180 * t)));
  assert.equal(hum.beat, null);
  assert.match(
    describeSound(hum),
    /quiet, with no steady beat and low and warm/,
  );
  assert.equal(heardWords(" [Music] (soft piano) ♪"), null);
  assert.equal(heardWords("Thank you for watching!"), null);
  assert.equal(heardWords("la ".repeat(40)), null);
  // Words made up over music change when the start moves. Real ones don't.
  const sung = "Carry me home on the slow evening tide, side by side";
  assert.equal(
    agreed(sung, "home on the slow evening tide, side by side"),
    sung,
  );
  assert.equal(agreed("counter lasted long lasting years", "[Music]"), null);
  assert.equal(agreed("counter lasted long lasting years", null), null);
  assert.equal(agreed("Quick x + x, x + x = 20", "Quick x + x, x + x"), null);
  assert.equal(atob(later("AAAA".repeat(20000))).length, 60000 - 48000);
  assert.equal(
    heardWords("We went down to the river."),
    "We went down to the river.",
  );
});

test("songs from this phone link to boards and photos, and vanish cleanly", async () => {
  const { db, river, boats, photo } = await library();
  const song = await s.attach(
    db,
    files,
    boats,
    media("audio", "tide.mp3", "Quiet tide\nThe Ferrymen"),
  );
  s.setSong(db, "parts", photo, "Quiet tide", "print:tide.mp3");
  s.setSong(db, "boards", river, "Quiet tide", "print:tide.mp3");
  s.setSong(db, "memories", boats, "Far away", "https://example.org/x");
  assert.throws(() =>
    s.setSong(db, "boards", river, "No", "print:../../x.mp3"),
  );
  assert.throws(() =>
    s.setSong(db, "boards", river, "No", "file:///etc/x.mp3"),
  );
  const [linked] = tracks(db, { part: photo });
  assert.equal(linked.path, "tide.mp3");
  assert.equal(linked.artist, "The Ferrymen");
  assert.equal(linked.cover, "a.jpg");
  // One file is one song in the list, however often it is linked.
  assert.deepEqual(
    playlist(tracks(db, { board: river })).map((t) => t.title),
    ["Quiet tide", "Far away"],
  );
  const gone = s.takePart(db, files, song);
  assert.equal(tracks(db, { part: photo }).length, 0);
  gone.undo();
  assert.equal(tracks(db, { part: photo }).length, 1);
  s.takePart(db, files, song).finish();
  s.reconcile(db, files);
  assert.equal(
    db.getAllSync("SELECT url FROM boards WHERE id=?", river)[0].url,
    null,
  );
});

test("official players are built only for real provider links", () => {
  assert.match(
    officialPlayer("https://www.youtube-nocookie.com/embed/abcdefghijk"),
    /videoId:'abcdefghijk'/,
  );
  assert.match(
    officialPlayer(
      "https://open.spotify.com/embed/track/1234567890123456789012",
    ),
    /spotify:track:1234567890123456789012/,
  );
  assert.equal(
    officialPlayer("https://www.youtube-nocookie.com/embed/abc';alert(1)//"),
    null,
  );
});

test("Firefly's first words are always something that was really kept", async () => {
  const { db, boats, photo, ward } = await library();
  const now = 100 * 86400000;
  assert.match(
    k.opening(db, memory(boats, "Paper boats"), now),
    /“Paper boats” feels longing/,
  );
  s.mark(db, ward, null, "Heavy");
  assert.doesNotMatch(
    k.opening(db, memory(ward, "Ward seven"), now),
    /\?|machine/,
  );
  k.say(
    db,
    "memory:" + boats,
    "He let me sink his boat on purpose",
    "Oh.",
    now - 86400000,
  );
  assert.match(
    k.opening(db, memory(boats, "Paper boats"), now),
    /Last time you told me, “He let me sink his boat/,
  );
  assert(photo);
});
