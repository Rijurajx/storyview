import type { DB } from "./store.ts";
import { concepts, digits, english, overlap, words } from "./concepts.ts";

export type Subject = {
  kind: "memory" | "board" | "place" | "song" | "all";
  name: string;
  memories: number[];
  id?: number;
  identity?: string;
};
export const moods = ["Tender", "Curious", "Playful"] as const;
export type Mood = (typeof moods)[number];
const styles = {
  Tender: "Be soft and patient. Leave room for silence.",
  Curious: "Be attentive. Wonder about one small detail they kept.",
  Playful: "Be light and warm. Smile with them, never at them.",
};
const about = {
  all: "They want to talk with you about anything in the scrapbook.",
  memory: "They have opened one memory and want to sit with it.",
  board: "They have opened a whole board and want to talk about it.",
  place: "They have opened a place. Talk with them about being there.",
  song: "They have opened a song. You cannot hear it now; you know its title and any notes on how it sounds. Never quote lyrics.",
};
export function defaultMood(subject: Subject) {
  let seed = 0;
  for (const c of subject.kind + subject.name)
    seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  return moods[seed % moods.length];
}
// One message and its answer. An aside is what the scrapbook added just then.
export type Exchange = { user: string | null; aside: string; reply: string };
const clean = (s: string, n: number) => s.slice(0, n).replace(/[<>]/g, "");
export function character(
  subject: Subject,
  mood: Mood,
  book: string,
  today: string,
) {
  return [
    "You are Firefly, a warm companion inside a private scrapbook called Storyview. You talk with the one person who made it. You are an AI. You were never in their life or in their photos.",
    "",
    "How to answer:",
    "1. Reply to what they just said, speaking to them as “you”. If they share a feeling, stay with that feeling first.",
    "2. You may add one true detail from the scrapbook below.",
    "3. Use one to three short sentences, the way a kind friend talks. Plain words only: no poetry, no comparisons, nothing that begins with “as if”. Often no question at all.",
    "4. If the scrapbook doesn’t say, tell them you don’t know, and ask. Never invent names, people, places, colours, weather, dates or events.",
    "5. When they are sad or blame themselves, be gentle. Never agree that anyone is to blame. No advice and no bright side.",
    "6. Answer in the language they write in. No lists and no emoji.",
    styles[mood] + " " + about[subject.kind],
    "",
    `Today is ${today}. This is the person’s scrapbook. “They” is the person you are talking to, so say “you”. Words in quotation marks are theirs, so “I”, “me” and “mine” there also mean “you”:`,
    book,
  ].join("\n");
}
// A short cue beside each message. Small models follow what is nearest, and a
// cue about this one message works better than examples, which they copy.
type Cue = { about: RegExp; say: string; plain: string };
const cues: Cue[] = [
  {
    about:
      /\b(who|what) are you\b|\bare you (a |an )?(real|human|person|ai|bot|robot|alive)\b/i,
    say: "Say plainly that you are Firefly, an AI that lives on their phone and knows only what they keep here and tell you.",
    plain:
      "I’m Firefly, an AI that lives on your phone. I’m not a person. I only know what you keep here and what you tell me.",
  },
  {
    about:
      /\b(my fault|blame|should(n[’']t)? have|shouldve|regret|guilty|forgive|if only)\b/i,
    say: "They are blaming themselves. Say one short, gentle sentence about how hard that is to carry. Then ask what they wish they could say now. Do not say who is right, and do not explain it.",
    plain: "That’s a lot to carry. I’m here, and there’s no hurry.",
  },
  {
    about:
      /\b(miss(ing)? (him|her|them|you|it|my|our|this|that|those|home)|died|passed away|funeral|grief|griev\w*|lonely|alone|sad|cry\w*|cried|hurts?|empty|numb|feel nothing|tired of|broken|scared|afraid|anxious|worried)\b|अकेल|दुख|याद आ|उदास|একা|কষ্ট|মন খারাপ|寂し|悲し|难过|孤独|solo|sola|triste|seul|allein|traurig|sozinh/i,
    say: "Say one short, tender sentence about how this feels for them, using their own words. Then ask one small question about the person or the day they mean. Do not describe the scrapbook and do not explain the feeling.",
    plain: "I’m here with you. Take all the time you need.",
  },
  {
    about:
      /\b(got (the|a|my) (job|place|offer|visa)|passed|won|engaged|married|pregnant|graduat\w*|promot\w*|happy|excited|proud|best day|good news|finally)\b|!!|🎉|😊/iu,
    say: "This is happy. Be glad with them, in two plain sentences. You may ask who they want to tell, or how it feels.",
    plain: "That’s lovely. I’m so glad you told me.",
  },
  {
    about: /\b(haha\w*|hehe\w*|lol|lmao)\b|😂|🤣/iu,
    say: "They are laughing about this. Answer lightly in one sentence, then ask what happened next.",
    plain: "Ha! What happened next?",
  },
  {
    about: /\b(song|music|tune|sing\w*|lyrics?)\b/i,
    say: "You have never heard the song itself. Say only its title, its artist and any note on how it sounds. Do not guess what it is about. You may ask what it means to them.",
    plain:
      "I only know its name, not what it means. What does it bring back for you?",
  },
  {
    about:
      /[?？؟]|^(tell|show|remind|describe|what|who|when|where|why|how|did|do|was|were|is)\b/i,
    say: "Answer only with facts written in the scrapbook, or say you don’t know. Add no description of your own.",
    plain: "I don’t know. You haven’t kept that here yet, but you can tell me.",
  },
];
const hurt = cues[2];
const laughs = cues.find((c) => c.plain.startsWith("Ha!"))!;
const cueFor = (text: string) => cues.find((c) => c.about.test(text));
// Who it is never depends on the model.
export const introduction = (text: string) =>
  cues[0].about.test(text) ? cues[0].plain : null;
// Neither model is steady enough to be the first to answer grief, loneliness or
// guilt, so those words are written by people. They claim nothing about the person's life.
const written: [RegExp, string[]][] = [
  [
    cues[1].about,
    [
      "That’s a lot to carry. I’m glad you said it out loud. What do you wish you could say now?",
      "I hear how heavy this is. You don’t have to settle it tonight.",
      "Thank you for trusting me with that. I’m still here.",
    ],
  ],
  [
    /\bmiss(ing)? |(?<!phone |battery |laptop )died|passed away|funeral|grief|griev/i,
    [
      "I’m so sorry. Missing someone can fill a whole day. What do you miss most right now?",
      "It makes sense that it hurts. Would you like to tell me one small thing you never want to forget?",
      "I’m here. You can talk about them for as long as you like.",
    ],
  ],
  [
    /\b(lonely|alone)\b/i,
    [
      "That sounds lonely. I’m only an AI, but I’m listening. What was today like?",
      "Thank you for telling me. Is there someone you wish were near you right now?",
      "I’m still here. Take your time.",
    ],
  ],
  [
    /\b(numb|empty|feel nothing)\b/i,
    [
      "Feeling nothing is a feeling too. You don’t have to make these pages mean something today.",
      "That’s all right. We can just sit here for a while.",
    ],
  ],
  [
    /\b(sad|cry(ing)?|cried|hurts?|broken|scared|afraid|anxious|worried)\b/i,
    [
      "I’m sorry it feels like this. Do you want to tell me what’s behind it?",
      "I’m listening. Say as much or as little as you like.",
      "I’m here with you. Take all the time you need.",
    ],
  ],
];
export function tender(message: string, said: string[], full = false) {
  // “Was she sad here?” asks for a fact. It isn’t someone hurting.
  if (/\?\s*$/.test(message) && !/\b(i|me|my)\b/i.test(message)) return null;
  if (laughs.about.test(message)) {
    if (!said.includes(laughs.plain)) return laughs.plain;
    return full
      ? null
      : "I like this one. What else do you remember from then?";
  }
  const lines = written.find(([about]) => about.test(message))?.[1];
  if (!lines) return hurt.about.test(message) ? own(message) : null;
  // The full model carries on by itself after the first of these.
  if (full && lines.some((l) => said.includes(l))) return null;
  return lines.find((l) => !said.includes(l)) ?? lines.at(-1)!;
}
const own = (message: string) =>
  /[\u0900-\u097f]/.test(message)
    ? "मैं आपके साथ हूँ। आराम से, कोई जल्दी नहीं है।"
    : /[\u0980-\u09ff]/.test(message)
      ? "আমি আপনার সঙ্গে আছি। কোনো তাড়া নেই।"
      : null;
const tongues: [RegExp, string][] = [
  [/[\u3040-\u30ff]/, "Japanese"],
  [/[\uac00-\ud7af]/, "Korean"],
  [/[\u4e00-\u9fff]/, "Chinese"],
  [/[\u0900-\u097f]/, "Hindi, in Devanagari"],
  [/[\u0980-\u09ff]/, "Bengali"],
  [/[\u0b80-\u0bff]/, "Tamil"],
  [/[\u0c00-\u0c7f]/, "Telugu"],
  [/[\u0600-\u06ff]/, "the language of this message"],
  [/[\u0400-\u04ff]/, "Russian"],
];
const tongue = (text: string) =>
  english(text)
    ? ""
    : ` Answer in ${tongues.find(([script]) => script.test(text))?.[1] ?? "the language of this message"}.`;
// The prompt only ever grows at its end, so the open model keeps everything it
// has already read and answers the next message quickly.
const turnOf = (user: string | null, aside: string) => {
  // Firefly's own first line has no message before it.
  const words =
    user === null ? "(They have just opened this page.)" : clean(user, 1000);
  const near =
    user === null
      ? ""
      : `\n(${cueFor(user)?.say ?? "Respond to this first, warmly, in plain words."} One to three short sentences.${tongue(user)})`;
  const extra = aside
    ? `(Also in the scrapbook, or said before. Use it only if it fits:\n${aside})\n\n`
    : "";
  return `<|im_start|>user\n${extra}${words}${near}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`;
};
export function conversation(
  system: string,
  turns: Exchange[],
  message: string,
  aside: string,
) {
  return (
    `<|im_start|>system\n${system}<|im_end|>\n` +
    turns
      .map(
        (t) => turnOf(t.user, t.aside) + clean(t.reply, 900) + "<|im_end|>\n",
      )
      .join("") +
    turnOf(message, aside)
  );
}
const sentences = (text: string) =>
  (text.match(/[^.!?।。！？؟…]+(?:[.!?।。！？؟…]+["”’»」』)]*|$)/gu) || [])
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
const kin =
  "mother|father|mom|mum|dad|dada|brother|sister|son|daughter|wife|husband|grandmother|grandfather|grandma|grandpa|family|childhood";
const banned = new RegExp(
  [
    "https?:",
    "<\\|",
    "\\bdiagnos\\w*",
    "\\byou (?:must|should|need to)\\b(?! know)",
    "\\bi (?:was there|saw (?:you|him|her|them)|remember (?:being|seeing|when|how|the|a|an)|heard you|miss (?:you|him|her|them)|love you|need you)",
    "\\bnever leave me",
    // Never one of their people, and never with people of its own.
    `\\bas your (?:${kin}|friend|therapist)\\b`,
    `\\bmy (?:${kin})\\b`,
    // Nobody is ever to blame here, whatever the model makes of it.
    "\\b(?<!not |n[’']t )(?:your|his|her|their|my|our) (?:own )?fault\\b",
    // Where small models start to decorate, they start to invent.
    "\\bas (?:if|though)\\b",
    "\\bit feels like\\b",
    // A small model’s muddled way of saying that it doesn’t know.
    "^(?:no, )?you don[’']t know\\b",
    "\\bi am lost\\b",
    "\\blike a (?:tiny|warm|shy|soft|gentle|golden|quiet|little|ribbon|blanket)\\b",
    "\\bblame (?:yourself|him|her|them)\\b",
  ].join("|"),
  "i",
);
// Every sentence is checked before it is shown. A detail nobody gave, such as
// a colour, the weather, a relative, a year or a name, takes the sentence out.
export function grounded(
  raw: string,
  support: string,
  asked = false,
  message = "",
) {
  const text = raw
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, "")
    .replace(/[*_#`]+/g, "")
    .replace(/\p{Extended_Pictographic}\uFE0F?/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["“](.*)["”]$/, "$1");
  const source = support.normalize("NFC");
  const known = concepts(source);
  const numbers = new Set(digits(source));
  const given = new Set(words(source));
  const sure = english(text);
  const list = sentences(text);
  const echo = words(message).join(" ");
  // Saying their words back is not an answer, and what follows is no better.
  if (echo && list.some((x) => words(x).join(" ") === echo))
    return { text: "", whole: false };
  const kept = list.filter((sentence) => {
    if (banned.test(sentence)) return false;
    if ([...concepts(sentence, !sure)].some((c) => !known.has(c))) return false;
    if (digits(sentence).some((n) => !numbers.has(n))) return false;
    const names = sure
      ? sentence.match(/(?<=[\p{L},;]\s)\p{Lu}\p{Ll}{2,}/gu) || []
      : [];
    return names.every(
      (n) => given.has(n.toLowerCase()) || n === "Firefly" || n === "Storyview",
    );
  });
  // One question at most, and none if the last answer already asked one and
  // there is something else to say. Talking should not feel like an interview.
  const said: string[] = [];
  for (const x of kept) {
    if (said.length === 4 || (said.length && asks(said.at(-1)!))) break;
    if (asked && asks(x) && said.length) break;
    said.push(x);
  }
  return { text: said.join(" "), whole: said.length === list.length };
}
export const asks = (reply?: string) => /[?？؟]["”’»」』)]*$/.test(reply || "");
// When nothing survives the check, something short, kind and true.
export function plainReply(message: string, kept: string | null, name: string) {
  const cue = cueFor(message);
  const fitting = (cue === hurt ? own(message) : null) ?? cue?.plain;
  if (fitting) return fitting;
  const line = kept?.split("\n")[0].trim().slice(0, 90);
  return line
    ? `I’m listening. I was thinking of your words, “${line}”`
    : `I’m here with you, beside ${name}. Take your time.`;
}

// Words that mean someone may be in danger. The answer is written by people,
// not by the model, in the ten languages the reply check covers.
const danger =
  /\b(kill(ing)? myself|end(ing)? (my life|it all)|suicid\w*|want to die|wanna die|don.?t want to (live|be alive|wake up)|better off (dead|without me)|hurt(ing)? myself|self.?harm|cut(ting)? myself|quiero morir|matarme|suicid(arme|io)|no quiero vivir|me suicider|envie de mourir|veux mourir|en finir avec la vie|umbringen|sterben will|will (nicht mehr leben|sterben)|selbstmord|quero morrer|me matar|suicídio|voglio morire|uccidermi|suicidio)\b|आत्महत्या|मरना चाहत|जीना नहीं चाहत|খুদকুশি|আত্মহত্যা|মরে যেতে চাই|বাঁচতে চাই না|自杀|自殺|不想活|想死|死にたい|消えたい/iu;
export const inDanger = (text: string) => danger.test(text.normalize("NFC"));
export const care =
  "Thank you for telling me. That sounds like so much to carry, and I’m really glad you said it out loud. I’m only an AI, so I can’t keep you safe the way a person can. If you might hurt yourself, please call your local emergency number now, or go to someone who can stay with you. A trained listener can talk with you too, for free, at any hour in many places. You don’t have to explain it well. You only have to reach out.";

// Persist only a tone and a device-local lookup digest. No title or URL.
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
function preferenceKey(s: Subject) {
  return bytesToHex(
    sha256(
      new TextEncoder().encode(
        JSON.stringify([
          s.kind,
          s.identity ?? (s.kind === "memory" ? s.memories[0] : s.name),
        ]),
      ),
    ),
  );
}
function preferences(db: DB): Record<string, Mood> {
  try {
    const map = JSON.parse(
      db.getAllSync<{ value: string }>("SELECT value FROM prefs WHERE id=2")[0]
        ?.value || "{}",
    );
    if (map && typeof map === "object" && !Array.isArray(map)) return map;
  } catch {}
  return {};
}
export function preferredMood(db: DB, s: Subject) {
  const mood = preferences(db)[preferenceKey(s)];
  return moods.includes(mood) ? mood : defaultMood(s);
}
export function saveMood(db: DB, s: Subject, mood: Mood) {
  const map = preferences(db);
  if (mood === defaultMood(s)) delete map[preferenceKey(s)];
  else map[preferenceKey(s)] = mood;
  db.runSync("INSERT OR REPLACE INTO prefs VALUES(2,?)", JSON.stringify(map));
}
