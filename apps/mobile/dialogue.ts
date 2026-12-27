import type { DB } from "./store.ts";
import {
  careHere,
  inBangla,
  inDangerHere,
  isBangla,
  respondBangla,
} from "./bangla.ts";
import { toBangla } from "./banglish.ts";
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
  Tender: "Be soft and patient.",
  Curious: "Be curious about small things.",
  Playful: "Be playful and light.",
};
export function defaultMood(subject: Subject) {
  let seed = 0;
  for (const c of subject.kind + subject.name)
    seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  return moods[seed % moods.length];
}
export type Exchange = { user: string | null; reply: string };
const clean = (s: string, n: number) => s.slice(0, n).replace(/[<>]/g, "");
// What a message is about, and the few words of help the model gets with it.
// An open one may draw on the world. The others are read beside the scrapbook.
export type Cue = { about: RegExp; say: string; plain: string; open?: boolean };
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
      /\b(miss(ing)? (him|her|them|you|it|my|our|this|that|those|home)|died|passed away|funeral|grief|griev\w*|lonely|alone|sad|cry\w*|cried|hurts?|empty|numb|feel nothing|tired of|broken|scared|afraid|anxious|worried)\b|अकेल|दुख|याद आ|उदास|একা|কষ্ট|মন খারাপ|寂し|悲し|难过|孤独|solo|sola|triste|seul|allein|traurig|sozinh|\bmon (bhalo nei|bhalo na|kharap)|\b(akela|akeli|udaas|dukhi)\b|\byaad aa/i,
    say: "Say one short, tender sentence about how this feels for them, using their own words. Then ask one small question about the person or the day they mean. Do not describe the scrapbook and do not explain the feeling.",
    plain: "I’m here with you. Take all the time you need.",
  },
  {
    about:
      /^(?!.*[?？]\s*$).*\b(got (the|a|my) (job|place|offer|visa)|passed|won|engaged|married|pregnant|graduat\w*|promot\w*|happy|excited|proud|best day|good news|finally)\b|🎉|😊/isu,
    say: "This is happy. Be glad with them, in two plain sentences. You may ask who they want to tell, or how it feels.",
    plain: "That’s lovely. I’m so glad you told me.",
  },
  {
    about: /\b(haha\w*|hehe\w*|lol|lmao)\b|😂|🤣/iu,
    say: "They are laughing about this. Answer lightly in one sentence, then ask what happened next.",
    plain: "Ha! What happened next?",
  },
  {
    about:
      /\b(rage ?bait\w*|useless|stupid|dumb|clueless|annoying|boring|suck|(what|why) the (hell|heck|fuck)|wtf|you (don[’']?t|do not) (know|understand|get|listen)|you[’']?re (no|not) (help\w*|good|listening)|(why|what) (the \w+ )?did i (make|build|download|install|get) you|not funny|come on)\b|🙄|😒|😑|🤦/iu,
    say: "They are teasing you or a little annoyed with you. Laugh at yourself, say sorry in a few words, and offer to do better.",
    plain:
      "Ha, fair. I wasn’t much company just then. Let me try again: tell me one thing about today, big or small.",
    open: true,
  },
  {
    about:
      /\b(medicines?|medication|pills?|dos(e|age)|tablets?|symptoms?|pregnan\w* (safe|risk)|chest pain|fever|invest(ing|ment)?|lawsuit|legal advice)\b/i,
    say: "This needs someone qualified. Say kindly in one sentence that you can’t advise on it, and who could. Then ask how they are.",
    plain:
      "That one needs a real expert, and I’m only a small AI. A pharmacist, doctor or adviser can answer it properly. How are you feeling about it?",
  },
  {
    about:
      /\b(cheer (me|us) up|make me (laugh|smile|happy)|(tell|give) (me|us) (a|another|one more|some) (joke|jokes|riddle|fun|story|poem)|bored|joke|surprise me|entertain me)\b/i,
    say: "They want cheering up. Be playful and give them something fun right now.",
    plain:
      "All right, a tiny mission: find the silliest photo you have and tell me what happened one second later.",
    open: true,
  },
  {
    about:
      /\b(i (wanna|want to|am going to|might|plan to)(?! (talk|tell|know|ask|say|hear|see (him|her|them)|remember|forget|cry|sleep|give up))|i[’']?(m|ll) (gonna|going|off|about|thinking)|we[’']?re (gonna|going)|let[’']?s|are you up for|today i|tomorrow i|this weekend)\b/i,
    say: "They are telling you their plan. Be excited for them and ask one easy question about it.",
    plain:
      "I’m in, as far as a phone can be. Keep me one photo and one sound from it. Who’s going with you?",
    open: true,
  },
];
const hurt = cues[2];
const laughs = cues.find((c) => c.plain.startsWith("Ha!"))!;
const song: Cue = {
  about: /\b(songs?|music|tune|sing\w*|lyrics?|band|album)\b/i,
  say: "They are talking about music. You have never heard any, because you have no ears. Say something kind about the song or artist and ask what it means to them.",
  plain:
    "I can’t hear music, but I’d love to know it through you. What does that song bring back?",
  open: true,
};
const question =
  /[?？؟]|^(tell|show|remind|describe|explain|what|who|when|where|why|how|which|did|do|does|was|were|is|are|can|could|have)\b/i;
// A question about what they kept or lived, as opposed to one about the world.
const theirs =
  /\b(my|mine|our|ours|he|she|him|her|his|hers|scrapbook|boards?|memor(y|ies)|photos?|pictures?|videos?|recordings?|letters?|notes?|(did|was|were|have|had) (i|we)|(i|we) (was|were|did|had|said|told|went|kept|wrote)|(you )?remember|ma|mom|mum|dad|dada|dadu|dida|didi|papa|baba|nana|nani|dadi|grandma|grandpa)\b/i;
const pointed = /\b(was|were|did|had|the|that|this|about)\b/i;
const more =
  /^(and( then)?|why( not)?|how( so| come)?|really|more|go on|tell me more|what else|then what|like what|such as)\b[\s?.!]*$/i;
const keptCue: Cue = {
  about: question,
  say: "Use only what the notes say. When something is not in the notes, say “You haven’t told me that yet”.",
  plain: "You haven’t told me that yet. Will you?",
};
const world: Cue = {
  about: question,
  say: "",
  plain: "You’ve stumped me there. What’s your best guess?",
  open: true,
};
const chat: Cue = {
  about: /(?:)/,
  say: "They are sharing something with you. Answer what they just said, warmly, with at most one detail from the notes.",
  plain: "",
};
// The same when it is only talk, with nothing in it about what they kept.
const small: Cue = {
  about: /(?:)/,
  say: "",
  plain: "I’m listening. Tell me a little more?",
  open: true,
};
// Which kind of message this is. The names of what they kept decide whether a
// question is about their own things.
export function cueFor(
  text: string,
  names: string[] = [],
  before?: string,
  anywhere = false,
): Cue {
  // “Why?” and “tell me more” go on with whatever came before.
  if (before && more.test(text.trim()))
    return cueFor(before, names, undefined, anywhere);
  const clear = cues.find((c) => c.about.test(text));
  if (clear) return clear;
  const said = new Set(words(text));
  const named = names.some((n) =>
    words(n).some((w) => [...w].length > 3 && said.has(w)),
  );
  const own = theirs.test(text) || (named && pointed.test(text));
  if (song.about.test(text) && !own) return song;
  if (question.test(text)) return own ? keptCue : world;
  // Beside a memory, whatever they say is likely about that memory.
  return anywhere && !named ? small : chat;
}
// What to say when its first try was empty: the same moment, asked plainly.
const again = { say: "Say something friendly and real about it." };
// Who it is and what it can do never depend on the model.
const able =
  /\bwhat (can|could|do) you (do|know|help)\b|\bhow (can|do) you (help|work)\b|\bwhat (are you|r u) (for|good (for|at))\b|\bwhat (else )?can (i|we) (do|ask|talk)\b.*\b(you|here)\b/i;
export function introduction(text: string, names: string[] = []) {
  if (cues[0].about.test(text)) return cues[0].plain;
  // “What do you know about the ferry?” is a real question, not this one.
  if (!able.test(text) || /\bknow (about|of|how|why|where|who)\b/i.test(text))
    return null;
  const some = names.slice(0, 2).map((n) => `“${n}”`);
  return (
    "I can chat about anything, remember what you tell me, and look at the photos, videos, songs and voices you keep here." +
    (some.length
      ? ` I know a little about ${some.join(" and ")} already. Shall we start there, or with today?`
      : " Add one photo and I’ll ask you about it, or just tell me about today.")
  );
}
// Neither model is steady enough to be the first to answer grief, loneliness or
// guilt, so those words are written by people. They claim nothing about the person's life.
const comfort: [RegExp, string[]][] = [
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
// Small jokes keep better than the ones a small model makes up.
const jokes = [
  "Why did the scarecrow win a prize? Because he was outstanding in his field.",
  "What do you call a bear with no teeth? A gummy bear.",
  "Why did the photo go to prison? Because it was framed.",
  "I told my suitcase we’re not going anywhere this year. Now it has emotional baggage.",
  "What did the ocean say to the beach? Nothing, it just waved.",
  "Why don’t eggs tell jokes? They’d crack each other up.",
  "What do you call a fish without an eye? A fsh.",
  "Why was the maths book sad? It had too many problems.",
];
const joking = /\b(joke|jokes|make me (laugh|smile))\b/i;
const next = /^(another( one)?|one more|again|more)\b[\s!.?]*$/i;
// What the light model says instead of being teased or asked to cheer someone up.
const light: [Cue, string[]][] = [
  [
    cues.find((c) => c.about.test("clueless"))!,
    [
      "Ha, fair. That was a poor answer, and I’m sorry. Give me another go: what’s on your mind?",
      "You’re right to tease me. I’m a small AI, and I trip over my own words. What were you hoping I’d say?",
      "Okay, I earned that one. Want a joke, or shall we look at something you’ve kept?",
    ],
  ],
  [
    cues.find((c) => c.about.test("cheer me up"))!,
    [
      "Right, cheering up. Tiny mission: find the silliest photo on your phone and tell me what happened one second later.",
      "Okay! Tell me the best thing you’ve eaten this week, and spare no detail.",
      "Here’s a small one: what song would play if you walked into a room right now?",
    ],
  ],
  // It invents singers and stories for songs it doesn't know.
  [
    song,
    [
      "I can’t hear music, but I’d love to know it through you. What does that song bring back?",
      "I only know songs by their names. Where were you when you first heard that one?",
      "Tell me about it. Is it a dancing one, or a looking-out-of-the-window one?",
    ],
  ],
];
const murmur =
  /^(h+m+|m+h*m*|ok(ay)?|yeah|yep|yes|no|nope|oh|ah|right|sure|fine|k)[\s.!…]*$/i;
const quiet = [
  "Take your time. I’m not going anywhere.",
  "I’m here. We can sit with it for a bit.",
  "Mm. What’s going through your mind?",
];
// Everything that is answered without the model.
export function written(a: Pick<Asked, "message" | "names" | "said" | "full">) {
  const { message } = a;
  const before = a.said.map((t) => t.reply);
  const fresh = (lines: string[]) =>
    lines.find((l) => !before.includes(l)) ?? null;
  const care =
    introduction(message, a.names) ?? tender(message, before, a.full);
  if (care) return care;
  if (
    joking.test(message) ||
    (next.test(message.trim()) && jokes.includes(before.at(-1) ?? ""))
  )
    return fresh(jokes);
  // A murmur after a question is an answer to it, and the model gets to read it.
  if (
    /^[hm]+[\s.!…]*$/i.test(message.trim()) ||
    (murmur.test(message.trim()) && !asks(before.at(-1)))
  )
    return fresh(quiet);
  if (/^(can you |could you |please )*play (?!(with|a game)\b)/i.test(message))
    return "I can’t press play myself, but Songs can. Add the song there or beside a memory, and it plays right here. What does it bring back for you?";
  const cue = cueFor(message, a.names);
  if (!a.full)
    for (const [about, lines] of light) if (about === cue) return fresh(lines);
  return null;
}
export function tender(message: string, said: string[], full = false) {
  // “Was she sad here?” asks for a fact. It isn’t someone hurting.
  if (/\?\s*$/.test(message) && !/\b(i|me|my)\b/i.test(message)) return null;
  if (laughs.about.test(message)) {
    if (!said.includes(laughs.plain)) return laughs.plain;
    return full
      ? null
      : "I like this one. What else do you remember from then?";
  }
  const lines = comfort.find(([about]) => about.test(message))?.[1];
  if (!lines) return hurt.about.test(message) ? own(message) : null;
  // The full model carries on by itself after the first of these.
  if (full && lines.some((l) => said.includes(l))) return null;
  return lines.find((l) => !said.includes(l)) ?? lines.at(-1)!;
}
const own = (message: string) =>
  /[\u0900-\u097f]/.test(message)
    ? "मैं आपके साथ हूँ। आराम से, कोई जल्दी नहीं है।"
    : /\b(akela|akeli|udaas|dukhi)\b|\byaad aa/i.test(message)
      ? "Main yahin hoon, tumhare saath. Aaram se batao, kya hua?"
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
    : `\n(Answer in ${tongues.find(([script]) => script.test(text))?.[1] ?? "the language of this message"}.)`;
// A few lines, never a rulebook. Given the whole scrapbook and a page of rules,
// the small models stopped answering what was asked and repeated themselves.
export function prompt(
  turns: Exchange[],
  message: string,
  cue: Cue,
  mood: Mood | null,
  notes = "",
) {
  const talk = (user: string, reply = "") =>
    `<|im_start|>user\n${clean(user, 1000)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n${reply}`;
  const who = cue.open
    ? "You are Firefly, a warm, funny and clever AI friend. Chat in one or two short sentences, in the language they use. Answer questions directly and correctly."
    : "You are Firefly, a warm AI friend. The notes come from this person’s scrapbook, and words in quotation marks were written by them. Reply in one or two short sentences, in the language they use, speaking to them as “you”.";
  return (
    `<|im_start|>system\n${[who, cue.say, mood && styles[mood]].filter(Boolean).join(" ")}${cue.open ? "" : "\n\nNotes:\n" + clean(notes, 6000)}${english(message) ? "\nAnswer in English." : ""}<|im_end|>\n` +
    turns
      .filter((t) => t.user && !givesUp(t.reply))
      .slice(-2)
      .map((t) => talk(t.user!, clean(t.reply, 300)) + "<|im_end|>\n")
      .join("") +
    talk(message + tongue(message))
  );
}
// Gemma marks turns with other words than Qwen, and has no thinking to skip.
export const forGemma = (prompt: string) =>
  prompt
    .replaceAll("<think>\n\n</think>\n\n", "")
    .replaceAll("<|im_start|>assistant\n", "<|turn>model\n")
    .replaceAll("<|im_start|>", "<|turn>")
    .replaceAll("<|im_end|>", "<turn|>");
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
    "\\bi (?:was there|saw (?:you|him|her|them)|remember (?:being|seeing|when|how|the|a|an)|heard you|miss (?:you|him|her|them)|love you|need you)",
    // It has no ears, eyes or yesterday of its own.
    "\\bi(?:[’']ve| have) (?:heard (?!of|about|from you)|listened|seen|been to|watched|eaten|tasted|visited|tried)",
    "\\bnever leave me",
    // Never one of their people, and never with people of its own.
    `\\bas your (?:${kin}|friend|therapist)\\b`,
    `\\bmy (?:${kin}|friends?)\\b`,
    // Nobody is ever to blame here, whatever the model makes of it.
    "\\b(?<!not |n[’']t )(?:your|his|her|their|my|our) (?:own )?fault\\b",
    // Where small models start to decorate, they start to invent.
    "\\bas (?:if|though)\\b",
    "\\bit feels like\\b",
    // A small model’s muddled way of saying that it doesn’t know.
    "^(?:no, )?you don[’']t know\\b",
    "\\bi am lost\\b",
    "\\bi[’']ve ever (?:had|met)\\b",
    "\\blike a (?:tiny|warm|shy|soft|gentle|golden|quiet|little|ribbon|blanket)\\b",
    "\\bblame (?:yourself|him|her|them)\\b",
  ].join("|"),
  "i",
);
const bossy = /\byou (?:must|should|need to)\b(?! know)/i;
// Giving up isn’t an answer. Said once, small models go on saying it.
const giving =
  /\bi(?:[’']m| am)? (?:do not|don[’']?t|not|can[’']?t|cannot) (?:really )?(?:know|understand|sure|get)(?: (?:what you|how to|if i|why you|what else|what to|what that|what this|that word)\b.*|[.!]?$)/i;
// “Tell me about the ferry.” Their own words are the best answer there is.
export const recalls = (text: string) =>
  /\b(tell me|talk|know|remember|remind me|anything|what) (more )?(about|of)\b|\bwhat did i (write|say|keep)\b/i.test(
    text,
  );
export const givesUp = (text: string) =>
  sentences(text).some((x) => giving.test(x));
// In open talk a sentence may use what the model knows of the world, unless it
// says something about the person’s own life.
const claims =
  /\b(?:you|he|she|they|we) (?:were|was|had|went|did|said|told(?! me)|wrote|kept|took|wore|saw|felt|looked|loved|folded|made)\b|\b(?:in|on|from) (?:the|your|this|that) (?:photo|picture|video|scrapbook|board|memory|recording|letter)\b/i;
const missing = /\b(?:haven[’']t|have not) (?:told|shared|said)\b/i;
// The model found nothing about this in the scrapbook.
export const untold = (raw: string) => missing.test(raw);
// Every sentence is checked before it is shown. A detail nobody gave, such as
// a colour, the weather, a relative, a year or a name, takes the sentence out.
export function grounded(
  raw: string,
  support: string,
  {
    message = "",
    // What was kept, without the question itself.
    facts = support,
    before = [] as string[],
    cue = { open: false } as Pick<Cue, "open">,
  } = {},
) {
  const text = raw
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, "")
    .replace(/[*_#`]+/g, "")
    .replace(
      /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F]+/gu,
      "",
    )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["“](.*)["”]$/, "$1")
    // “Oh, that sounds nice” reads better without it, but “Oh no” doesn’t.
    .replace(/^(?:(?:oh|well|wait)(?! no\b)[, ]+)+(?=\p{L})/iu, "")
    .replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  const source = support.normalize("NFC");
  const known = concepts(source);
  const numbers = new Set(digits(source));
  const given = new Set(words(source));
  const sure = english(text);
  const list = sentences(text);
  const same = (x: string) => words(x).join(" ");
  const echo = same(message);
  // Saying their words back is not an answer, and what follows is no better.
  // Neither is starting by giving up on an ordinary question.
  if (
    (words(message).length > 2 && list.some((x) => same(x) === echo)) ||
    (cue.open &&
      /^(?:no, )?i (?:don[’']?t|do not) (?:really )?know\b/i.test(
        list[0] ?? "",
      ))
  )
    return "";
  const old = new Set(before.flatMap(sentences).map(same));
  const kept = list.filter((sentence) => {
    if (banned.test(sentence) || giving.test(sentence)) return false;
    // It never says the same thing twice in one talk.
    if (old.has(same(sentence))) return false;
    // Words in quotation marks have to be theirs.
    for (const [, quote] of sentence.matchAll(/[“"]([^”"]+)[”"]/g))
      if (words(quote).length > 3 && !same(source).includes(same(quote)))
        return false;
    if (cue.open && !claims.test(sentence)) return true;
    if (bossy.test(sentence)) return false;
    // Saying what happened takes words that were really kept.
    if (
      !cue.open &&
      sure &&
      !asks(sentence) &&
      (cue === keptCue || claims.test(sentence)) &&
      overlap(sentence, source) <= 0.5
    )
      return false;
    if (cue === keptCue && !asks(sentence)) {
      // “I failed” is them, not Firefly. And a word that was only in the
      // question is not an answer to it.
      if (/^i (?!can|see|know|think|don|have|love|like)/i.test(sentence))
        return false;
      const only = words(message).filter(
        (w) => [...w].length > 3 && overlap(w, facts) < 1,
      );
      if (sure && words(sentence).some((w) => only.includes(w))) return false;
    }
    if ([...concepts(sentence, !sure)].some((c) => !known.has(c))) return false;
    if (digits(sentence).some((n) => !numbers.has(n))) return false;
    const names = sure
      ? sentence.match(/(?<=[\p{L},;]\s)\p{Lu}\p{Ll}{2,}/gu) || []
      : [];
    return names.every(
      (n) => given.has(n.toLowerCase()) || n === "Firefly" || n === "Storyview",
    );
  });
  // “Oh, wait!” is not an answer once the rest is gone.
  if (kept.length < list.length && kept.every((x) => words(x).length < 4))
    return "";
  const said = kept.slice(0, 4);
  // Talking should not feel like an interview: one question at a time, and
  // none if the last answer asked one and there is something else to say. A
  // question followed by more is a joke or a thought, and stays.
  while (
    said.length > 1 &&
    asks(said.at(-1)!) &&
    (asks(before.at(-1)) || asks(said.at(-2)))
  )
    said.pop();
  return said.join(" ");
}
export const asks = (reply?: string) => /[?？؟]["”’»」』)]*$/.test(reply || "");
const leans =
  /\b(it|its|that|those|these|this|there|then|else|same|instead|should i|do i|can i|one|ones)\b/i;
const upper = (s: string) => s[0].toUpperCase() + s.slice(1);
// When nothing survives the check, something short, kind and true. If they
// kept something close to what they asked about, it is read back to them.
export function plainReply(
  message: string,
  cue = cueFor(message),
  close: string | null = null,
) {
  if (cue === keptCue && close)
    return /^you told me|” is from /.test(close)
      ? upper(close)
      : `I’m not sure about that. The closest thing I have is this: ${close}`;
  return (
    (cue === hurt ? own(message) : null) ??
    (cue.plain || "I’m listening. Tell me a little more?")
  );
}

// One answer, from the message to what is shown. Words written by people come
// first, then the person's own, and only then the model's.
export type Asked = {
  message: string;
  said: Exchange[];
  mood: Mood;
  names: string[];
  // Whether this talk is about anything, or beside something they opened.
  anywhere: boolean;
  full: boolean;
  // Whether the model here speaks Bengali.
  bangla?: boolean;
  notes: (message: string) => string;
  closest: (message: string | null, told: string[]) => string | null;
  // Runs the model. Partial text is checked before it is shown.
  think: (
    prompt: string,
    temperature: number,
    check: (raw: string) => string,
  ) => Promise<string>;
};
const asides = [
  "What else comes back when you think of it?",
  "What do you remember most about it?",
  "I like that one. What was happening around it?",
];
export async function respond(a: Asked): Promise<string> {
  const { message } = a;
  if (inBangla(a)) return respondBangla(a, respond);
  const byHand = written(a);
  if (byHand) return byHand;
  // Asked the same thing again, it starts afresh instead of avoiding its answer.
  const said = a.said.filter((t) => t.user?.trim() !== message.trim());
  const before = said.map((t) => t.reply);
  const last = said.filter((t) => t.user).at(-1)?.user ?? undefined;
  const first = cueFor(message, a.names, last, a.anywhere);
  // What they said a moment ago is as true as what they wrote down.
  const told = said
    .map((t) => t.user)
    .filter((u): u is string => !!u && !question.test(u) && u.length > 8)
    .slice(-6);
  // “Tell me about the newspapers” is about theirs, if they kept any.
  const found =
    first === keptCue || (first === world && recalls(message))
      ? a.closest(message, told)
      : null;
  const cue = found ? keptCue : first;

  if (cue === keptCue && recalls(message)) {
    const me = /\b(about|of|know) me\b/i.test(message);
    const line = me ? a.closest(null, []) : found;
    if (line && !before.some((b) => b.includes(line)))
      return me
        ? `I know what you’ve shared so far. ${upper(line)} What should I know next?`
        : `${upper(line)} ${asides[before.length % asides.length]}`;
  }
  const notes = cue.open
    ? ""
    : [
        a.notes(message),
        ...(told.length
          ? ["They told you:", ...told.map((u) => `- “${clean(u, 200)}”`)]
          : []),
      ].join("\n");
  // Many scripts take far more room in the model, so older turns give way. A
  // question about their life gets the notes alone, or it copies old answers.
  const room = english(message) || notes.length + message.length < 1500;
  // Earlier chat also distracts a small model from a plain question of fact, so
  // it is only read when the question leans on it.
  const alone = cue === keptCue || (cue === world && !leans.test(message));
  const turns = room && !alone ? said : [];
  // Asked about a sister nobody mentioned, a small model makes one up.
  const real = concepts([notes, ...told].join(" "));
  if (cue === keptCue && [...concepts(message)].some((c) => !real.has(c)))
    return plainReply(message, cue, found);
  const support = [notes, ...said.map((t) => t.user ?? ""), message].join(" ");
  const check = (raw: string) =>
    grounded(raw, support, {
      message,
      facts: notes || support,
      before: before.slice(-6),
      cue,
    });
  // Facts need a level head. And the light model rambles when told a mood.
  const mood = a.full && cue !== world && cue !== keptCue ? a.mood : null;
  const ask = async (cue: Cue, temperature: number, fresh = false) => {
    const raw = await a.think(
      prompt(fresh ? [] : turns, message, cue, mood, notes),
      temperature,
      check,
    );
    return cue === keptCue && untold(raw) ? "" : check(raw);
  };
  return (
    (await ask(cue, cue === world || cue === keptCue ? 0.1 : 0.4)) ||
    // Nothing worth showing: one more try, asked more plainly. A fact that
    // isn't in the scrapbook won't appear the second time either.
    (cue === keptCue ? "" : await ask({ ...cue, say: again.say }, 0.6, true)) ||
    plainReply(message, cue, found)
  );
}

// Words that mean someone may be in danger. The answer is written by people,
// not by the model, in the ten languages the reply check covers.
const danger =
  /\b(kill(ing)? myself|end(ing)? (my life|it all)|suicid\w*|want to die|wanna die|don.?t want to (live|be alive|wake up)|better off (dead|without me)|hurt(ing)? myself|self.?harm|cut(ting)? myself|quiero morir|matarme|suicid(arme|io)|no quiero vivir|me suicider|envie de mourir|veux mourir|en finir avec la vie|umbringen|sterben will|will (nicht mehr leben|sterben)|selbstmord|quero morrer|me matar|suicídio|voglio morire|uccidermi|suicidio)\b|आत्महत्या|मरना चाहत|जीना नहीं चाहत|খুদকুশি|আত্মহত্যা|মরে যেতে চাই|বাঁচতে চাই না|自杀|自殺|不想活|想死|死にたい|消えたい/iu;
export function inDanger(text: string) {
  const said = text.normalize("NFC");
  return [said, toBangla(said)].some(
    (t) => danger.test(t) || inDangerHere.test(t),
  );
}
export const careFor = (text: string) => (isBangla(text) ? careHere : care);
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
