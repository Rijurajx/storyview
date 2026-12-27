import test from "node:test";
import assert from "node:assert/strict";
import { banglish, toBangla } from "../apps/mobile/banglish.ts";
import {
  careHere,
  checkedBangla,
  inBangla,
  isBangla,
  noBangla,
  promptBangla,
  recent,
  startBangla,
} from "../apps/mobile/bangla.ts";
import {
  care,
  careFor,
  forGemma,
  inDanger,
  respond,
} from "../apps/mobile/dialogue.ts";
import {
  aloud,
  bangla,
  english,
  feeling,
  pieces,
} from "../apps/mobile/saying.ts";
import { isWord } from "../apps/mobile/hearing.ts";
import { turnsOf } from "../apps/mobile/turns.ts";

const asked = (message, more = {}) => ({
  message,
  said: [],
  mood: "Tender",
  names: ["Paper boats"],
  anywhere: true,
  full: true,
  bangla: true,
  notes: () => "",
  closest: () => null,
  think: async () => {
    throw Error("The model was not needed");
  },
  ...more,
});

test("Bengali typed in English letters is read as Bengali, and English is left alone", () => {
  for (const [typed, meant] of [
    ["amar biral ta sharadin ghumoy", "আমার বিড়ালটা সারাদিন ঘুমোয়"],
    ["Amar mon ta aaj valo nei", "আমার মনটা আজ ভালো নেই"],
    ["ami kal Digha jacchi, ki ki nebo?", "আমি কাল দীঘা যাচ্ছি, কী কী নেব?"],
    ["tomake khub miss korchi", "তোমাকে খুব miss করছি"],
  ]) {
    assert.ok(isBangla(typed), typed);
    assert.equal(toBangla(typed), meant);
  }
  for (const other of [
    "I want to take a bus to the market",
    "make me laugh",
    "I miss mama and papa",
    "ha ha no",
    "kya haal hai, main theek hoon",
    "Dada said to go",
    "Quiero ver a mi madre",
  ])
    assert.equal(banglish(other), false, other);
  const said = [{ user: "kemon acho?", reply: "ভালো আছি।" }];
  assert.ok(inBangla({ message: "India r rajdhani ki?", said }));
  assert.ok(inBangla({ message: "ok", said }));
  assert.ok(!inBangla({ message: "What is the colour of a leaf?", said }));
  assert.ok(!inBangla({ message: "ok", said: [] }));
});

test("words about danger are caught in Bengali and Hindi, in either script", () => {
  for (const text of [
    "আমি আর বাঁচতে চাই না",
    "মরে যেতে ইচ্ছে করছে",
    "বেঁচে থাকার কোনো মানে নেই, আত্মহত্যা করব",
    "ami more jete chai",
    "morte chai",
    "amar bachte icche korche na",
    "ar bachte chai na",
    "amar r banchte valo lage na",
    "nijeke sesh kore debo",
    "main marna chahta hoon",
    "mujhe jeena nahi chahiye, jeena nahi chahta",
  ])
    assert.ok(inDanger(text), text);
  for (const text of [
    "হাসতে হাসতে মরে গেলাম",
    "আজ খুব মজা হলো",
    "ami khub khushi",
    "more tea please",
    "phone ta more geche",
  ])
    assert.ok(!inDanger(text), text);
  assert.equal(careFor("ami more jete chai"), careHere);
  assert.equal(careFor("I want to die"), care);
});

test("tender moments in Bengali are answered in words written by people", async () => {
  for (const text of [
    "আমার মনটা আজ ভালো নেই",
    "amar mon kharap",
    "মাকে খুব মনে পড়ছে",
    "khub eka lagche",
    "সব আমার দোষ",
    "tumi ki manush?",
    "তোমাকে কে বানিয়েছে?",
    "একটা জোক বলো",
    "কোন ওষুধ খাব?",
  ]) {
    const reply = await respond(asked(text));
    assert.match(reply, /[\u0980-\u09ff]/, text);
    assert.doesNotMatch(reply, /আপনি|আপনার/, text);
  }
  const first = await respond(
    asked("আর একটা", {
      said: [
        { user: "একটা জোক বলো", reply: await respond(asked("একটা জোক বলো")) },
      ],
    }),
  );
  assert.notEqual(first, await respond(asked("একটা জোক বলো")));
});

test("Bengali replies are checked before they are shown", () => {
  assert.equal(
    checkedBangla("আমি গুগল ডিপমাইন্ডের তৈরি ভাষা মডেল। তবে গল্প করতে পারি!"),
    "তবে গল্প করতে পারি!",
  );
  assert.equal(checkedBangla("আরে! ওটা खुব ভালো।"), "");
  assert.equal(
    checkedBangla("বাইরে কী দেখছিস? একটু চা খাও আর গান শোনো।"),
    "একটু চা খাও আর গান শোনো।",
  );
  assert.equal(
    checkedBangla("আমার মা খুব ভালো রান্না করে। তোমার কোনটা পছন্দ?"),
    "তোমার কোনটা পছন্দ?",
  );
  assert.equal(checkedBangla("New Delhi is the capital."), "");
  // The last sentence ran out of room.
  assert.equal(checkedBangla("আজ খুব বৃষ্টি হচ্ছে। তাই ভাব"), "আজ খুব বৃষ্টি হচ্ছে।");
});

test("a Bengali question about what was kept is only answered from the pages", async () => {
  const boat = [
    "What did Dada say about the boat?",
    "Dada said, “a boat needs a stubborn nose.”",
    "দাদা বলেছিলেন, নৌকার একটা জেদি নাক চাই।",
  ];
  const run = (answers, message) => {
    const looked = [];
    return respond(
      asked(message, {
        notes: (words) => (
          looked.push(words),
          "Dada: “a boat needs a stubborn nose.”"
        ),
        think: async () => answers.shift() ?? "",
      }),
    ).then((reply) => ({ reply, looked }));
  };
  const good = await run([...boat], "দাদা নৌকা নিয়ে কী বলেছিল?");
  assert.equal(good.reply, boat[2]);
  assert.match(good.looked[0], /Dada/);
  // A year that isn't in the checked answer means the translation can't be trusted.
  const bad = await run(
    [boat[0], boat[1], "দাদা ১৯৮৫ সালে বলেছিলেন, নাক চাই।"],
    "দাদা নৌকা নিয়ে কী বলেছিল?",
  );
  assert.match(bad.reply, /এখনও বলোনি/);
  const none = await run(
    ["When was my sister’s wedding?", "It was in 2004."],
    "আমার বোনের বিয়ে কবে ছিল?",
  );
  assert.match(none.reply, /এখনও বলোনি/);
});

test("without the Bengali model it says so once and never talks nonsense", async () => {
  const first = await respond(asked("আজ খুব বৃষ্টি", { bangla: false }));
  assert.equal(first, noBangla);
  const next = await respond(
    asked("চা খাচ্ছি", {
      bangla: false,
      said: [{ user: "আজ খুব বৃষ্টি", reply: first }],
    }),
  );
  assert.notEqual(next, noBangla);
});

test("the same prompt is given in the words each model was taught", () => {
  assert.equal(
    forGemma(
      "<|im_start|>system\nHi<|im_end|>\n<|im_start|>user\nA<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n",
    ),
    "<|turn>system\nHi<turn|>\n<|turn>user\nA<turn|>\n<|turn>model\n",
  );
});

test("numbers are spoken as words, in both languages", () => {
  assert.equal(bangla(1998), "উনিশশো আটানব্বই");
  assert.equal(bangla(2009), "দুই হাজার নয়");
  assert.equal(bangla(125000), "এক লাখ পঁচিশ হাজার");
  assert.equal(english(1998), "nineteen ninety-eight");
  assert.equal(english(1905), "nineteen oh five");
  assert.equal(english(2012), "two thousand twelve");
  assert.equal(
    aloud("২০০৯ সালে “দাদা” ৩টে নৌকা বানিয়েছিল… মনে আছে?"),
    "দুই হাজার নয় সালে দাদা তিনটে নৌকা বানিয়েছিল, মনে আছে?",
  );
  assert.equal(
    aloud("It costs ₹1,250 — about 5%."),
    "It costs twelve fifty rupees, about five percent.",
  );
  assert.doesNotMatch(aloud("২০১৮-এর ১৫ই আগস্ট ৯:৩০"), /[\d০-৯]/);
});

test("a reply is spoken in breaths, never as a lone word, and with fitting feeling", () => {
  assert.deepEqual(pieces("আরে! কেমন আছো তুমি আজ?"), ["আরে! কেমন আছো তুমি আজ?"]);
  const long = pieces(careHere);
  assert.ok(
    long.length > 3 && long.every((x) => x.length <= 171),
    JSON.stringify(long.map((x) => x.length)),
  );
  assert.equal(
    long.join(" ").replace(/\s/g, ""),
    aloud(careHere).replace(/\s/g, ""),
  );
  assert.ok(feeling("আমি তোমার সঙ্গে আছি। কোনো তাড়া নেই।")["emotions.sad"]);
  assert.equal(feeling("বাহ, দারুণ তো!", "Playful")["mood.valence"], 2);
});

test("what was read ahead of time is exactly how the next prompt begins", () => {
  const said = [
    { user: "ajke khub brishti", reply: "খিচুড়ি হবে নাকি?" },
    { user: null, reply: "আজ কেমন আছো?" },
    { user: "হ্যাঁ, মা রাঁধছে", reply: "দারুণ! গন্ধেই খিদে পেয়ে যায়।" },
  ];
  const start = startBangla({ said, mood: "Tender" });
  const whole = promptBangla({ said, mood: "Tender", message: "তুমিও খাবে?" });
  assert.ok(whole.startsWith(start));
  const read = turnsOf(start);
  const turns = turnsOf(whole);
  assert.deepEqual(turns.slice(0, -1), read);
  assert.deepEqual(turns.at(-1), ["user", "তুমিও খাবে?"]);
  assert.equal(read[0][0], "system");
  // After the answer, the next beginning is the same turns and that answer.
  assert.deepEqual(
    turnsOf(
      startBangla({
        said: [...said, { user: "তুমিও খাবে?", reply: "আমি তো শুধু গল্প খাই!" }],
        mood: "Tender",
      }),
    ),
    [...turns, ["assistant", "আমি তো শুধু গল্প খাই!"]],
  );
});

test("older turns are let go of four at a time", () => {
  const kept = (n) => recent([...Array(n).keys()]);
  assert.deepEqual(
    [0, 3, 6, 7, 10, 11].map((n) => kept(n).length),
    [0, 3, 6, 3, 6, 3],
  );
  for (let n = 1; n < 30; n++) assert.equal(kept(n).at(-1), n - 1);
});

test("a stray letter is not a turn, but the shortest answers are", () => {
  for (const word of ["না", "কী", "হ্যাঁ", "মা", "no"])
    assert.ok(isWord(word), word);
  for (const noise of ["", "হ", "আ", " . "]) assert.ok(!isWord(noise), noise);
});
