// Bengali, in its own letters or in English ones, mixed with English or not.
// Lines a person hears at a tender moment are written here by hand, in the
// everyday Bengali of Kolkata. The model answers everything else.
import { banglish, toBangla } from "./banglish.ts";
import { digits, english, words } from "./concepts.ts";
import type { Asked } from "./dialogue.ts";

const letters = /[\u0980-\u09ff]/;
export const isBangla = (text: string) => letters.test(text) || banglish(text);
// Once a talk is in Bengali, “hmm”, “ok” or “India r rajdhani ki?” belongs to it.
export const inBangla = ({ message, said }: Pick<Asked, "message" | "said">) =>
  isBangla(message) ||
  (letters.test(said.at(-1)?.reply ?? "") &&
    /[a-z]/i.test(message) &&
    !english(message));

// Words that mean someone may be in danger, as Bengali and Hindi speakers write
// and type them. Read together with the list in dialogue.ts.
export const inDangerHere =
  /মরে যেতে (চাই|ইচ্ছ)|মরতে (চাই|ইচ্ছ)|মরে যাব|মরে গেলেই? (ভালো|ভাল|বাঁচি)|বাঁচতে (আর )?(চাই না|চাইনা|ইচ্ছে? (করছে|করে|হয়) ?না|ইচ্ছা (করছে|করে|হয়) ?না|ভালো লাগ\S* না)|বেঁচে থাক(তে|ার) (আর )?(চাই না|চাইনা|ইচ্ছ\S* (করছে |করে |হয় )?(না|নেই)|মানে (নেই|হয় না))|আত্মহত্যা|আত্মঘাতী|সুইসাইড|নিজেকে (শেষ|মেরে|আঘাত|কষ্ট দি)|জীবন(টা)? শেষ কর(ে দি|ব|তে চ)|নিজের ক্ষতি|গলায় দড়ি|হাত কেটে ফেল|\b(more jete? (chai|ichh?[ea])|mor(e|te) (chai|ichh?[ea])|more jabo|more gelei? bh?alo|ban?ch?te (ar )?(chai ?na|ich+[eao] (korche|kore|hoy) ?na)|b[ea]n?che thakte (ar )?(chai ?na|ich+[eao])|at(to|ma|mo)h[ao]t+y?a|atmahotya|nijeke (shesh|sesh|mere)|ji?bon ?(ta )?(shesh|sesh) kor(e di|bo|te ch)|mar(na|jana| jana) chaht[aei]\w*|jee?na nah?i(n)? chaht[aei]\w*|khud ?ku[sh]+[ie]|a+tma ?hat?ya)\b/iu;
export const careHere =
  "আমাকে বলার জন্য ধন্যবাদ। এতটা কষ্ট একা বয়ে বেড়ানো খুব কঠিন, আর তুমি যে মুখ ফুটে বলেছ, সেটা অনেক বড় কথা। আমি শুধু একটা AI, একজন মানুষের মতো তোমাকে আগলে রাখতে পারি না। নিজের ক্ষতি করে ফেলবে মনে হলে এখনই তোমার এলাকার জরুরি নম্বরে ফোন করো, বা এমন কারও কাছে যাও যে তোমার পাশে থাকতে পারবে। অনেক জায়গায় বিনা খরচে, দিনে-রাতে, মন দিয়ে শোনার মানুষ আছেন। গুছিয়ে বলতে হবে না। শুধু একবার হাত বাড়াও।";

const me =
  "আমি জোনাকি, তোমার ফোনে থাকা একটা AI। মানুষ নই। তুমি এখানে যা রাখো আর আমাকে যা বলো, আমি শুধু সেটুকুই জানি।";
const able =
  "আমার সঙ্গে যা খুশি নিয়ে গল্প করতে পারো। তুমি যা বলো আমি মনে রাখি, আর এখানে রাখা ছবি, ভিডিও, গান আর গলার আওয়াজও দেখি-শুনি। আজকের দিনটা দিয়ে শুরু করি?";
const doctor =
  "এটা একজন ডাক্তার বা ফার্মাসিস্টই ঠিক করে বলতে পারবেন, আমি তো ছোট্ট একটা AI। তোমার শরীর এখন কেমন লাগছে?";
const about = {
  me: /তোমাকে কে (বানি|তৈরি)|তুমি কে[?\s।]|তুমি কে$|তোমার নাম কী|তোমার নাম কি|তুমি (কি |কী )?(একটা |একজন )?(মানুষ|রোবট|এআই|বট|সত্যি|আসল)|\b(tumi ke|tomake ke (bani|toi?ri)\w*|tomar na+m ki|tumi (ki )?(ekta |ekjon )?(manush|robot|ai|bot|real|shotti|sotti))\b/iu,
  able: /তুমি (কী কী|কি কি|কী|কি) (করতে )?(পারো|পার|করো)|\btumi ki+( ki+)? (korte )?(paro|koro)\b/iu,
  // Only questions about treatment. “I have a fever” is for a friend to hear.
  doctor:
    /(ওষুধ|ট্যাবলেট|ডোজ|অ্যান্টিবায়োটিক).*(খাব|খাওয়া|নেব|কত|কোন|\?)|বুকে ব্যথা|\b(o[sh]+udh|tablet|dose|medicine)\b.*(\?|\bkhabo\b|\bnebo\b|\bkoto\b|\bkon)|\bbuke b[yae]+tha\b/iu,
};
const comfort: [RegExp, string[]][] = [
  [
    /আমার(ই)? (দোষ|ভুল)|নিজেকে ক্ষমা|আফসোস|অনুশোচনা|\bamar(i)? (dosh|bhul)\b|\b(afsos|aphsos)\b/iu,
    [
      "এটা মনের মধ্যে নিয়ে থাকা খুব ভারী। বলেছ, ভালো করেছ। আজ যদি বলতে পারতে, কী বলতে?",
      "তোমার কষ্টটা বুঝতে পারছি। আজ রাতেই সব মিটিয়ে ফেলতে হবে না।",
      "আমাকে বিশ্বাস করে বললে, ধন্যবাদ। আমি এখনও শুনছি।",
    ],
  ],
  [
    /(মারা গে|চলে গেছে(ন)? (আমাদের|চির)|আর নেই|শ্রাদ্ধ)|(মা|বাবা|দাদু|দিদা|ঠাকুমা|ঠাকুরদা|দাদা|দিদি|ভাই|বোন|ওকে|ওর|তাকে|তার|ওঁকে|তাঁকে)\S*( কথা)?( আজ| খুব| ভীষণ| বড্ড)* মনে পড়|\bmara ge(che|chhe|lo|len)\b|\b(ma|baba|dadu|dida|thakuma|oke|or|take|tar)(r|ke)?( kotha)?( aaj| aj| khub| bhishon)* mone por/iu,
    [
      "শুনে খুব কষ্ট হচ্ছে। কাউকে মনে পড়লে সারাটা দিনই যেন তাতে ভরে থাকে। এখন সবচেয়ে বেশি কোন কথাটা মনে পড়ছে?",
      "কষ্ট হওয়াটাই স্বাভাবিক। এমন একটা ছোট্ট কথা বলবে, যেটা তুমি কোনোদিন ভুলতে চাও না?",
      "আমি আছি। যতক্ষণ ইচ্ছে, ওঁর কথা বলো।",
    ],
  ],
  [
    /একা লাগ|একা একা|খুব একা|নিঃসঙ্গ|\b(khub |bodd?o )?eka (lag|eka)|\bkhub eka\b/iu,
    [
      "একা লাগাটা খুব কষ্টের। আমি শুধু একটা AI, তবু মন দিয়ে শুনছি। আজকের দিনটা কেমন গেল?",
      "বললে, ভালো করলে। এখন কাকে পাশে পেলে সবচেয়ে ভালো লাগত?",
      "আমি এখানেই আছি। তাড়া নেই, আস্তে আস্তে বলো।",
    ],
  ],
  [
    /মন(টা)? ?(আজ |খুব |ভীষণ |বড্ড |একদম |একটু )*(খারাপ|ভালো নেই|ভাল নেই|ভেঙে)|কান্না পা|কাঁদ(ছি|লাম)|কষ্ট হচ্ছে|কিছু(ই)? ভালো লাগছে না|ভয় (করছে|লাগছে|পাচ্ছি)|\bmon ?(ta)? ?(aaj |aj |khub |bhishon |ekdom |ektu )*(kharap|bh?alo ne[iy]|valo ne[iy])|\bkichh?u(i)? (bh?alo|valo) lagch?he? na|\bkanna pa|\bkosh?to hoc?ch?he|\bbh?oy (korch?he|lagch?he|pacc?h?hi)/iu,
    [
      "আমি তোমার সঙ্গে আছি। কোনো তাড়া নেই, আস্তে আস্তে বলো। কী হয়েছে?",
      "শুনছি। যতটুকু বলতে ইচ্ছে করে, ততটুকুই বলো।",
      "সব ঠিক করে ফেলতে হবে না এখনই। চাইলে আমরা একটু চুপ করেও বসে থাকতে পারি।",
    ],
  ],
];
const jokes = [
  "শিক্ষক জিজ্ঞেস করলেন, বলো তো, গরু আমাদের কী দেয়? ছাত্র বলল, হোমওয়ার্ক, স্যার। গরুর রচনা লিখতে লিখতে হাত ব্যথা!",
  "বাসের কন্ডাক্টর বলল, দাদা, পিছনটা একদম খালি। গিয়ে দেখি সত্যিই খালি, শুধু দাঁড়ানোর জায়গাটুকু নেই!",
  "মা বলেছিল, ফ্রিজে মিষ্টি আছে, একটা খাস। একটাই খেয়েছি, মা। বাকিগুলো ওটাকে একা ছাড়তে চায়নি!",
  "ডাক্তার বললেন, রোজ সকালে হাঁটবেন। রোগী বলল, কী করে হাঁটব ডাক্তারবাবু, সকাল তো রোজ আমার ঘুম ভাঙার আগেই হেঁটে চলে যায়!",
  "বন্ধু জিজ্ঞেস করল, ডায়েট কেমন চলছে? বলল, দারুণ চলছে, আমাকে ছেড়ে অনেক দূর চলে গেছে!",
];
const joking =
  /জোক|চুটকি|কৌতুক|হাসাও|হাসির (কথা|কিছু)|মন ভালো করে দাও|\b(jokes?|chutki|koutuk|hashao|hasao)\b/iu;
const more =
  /^(আর একটা|আরেকটা|আরও|আবার|(aro |ar )?(ekta|arekta)|aro|abar)[\s!.?।]*$/iu;
const murmur =
  /^(হুম+|হ্যাঁ|না|আচ্ছা|ঠিক আছে|ও|ওহ|h+m+|ok(ay)?|ha+n?|hya+n?|na+|achh?a|thik (ache|achhe))[\s.!…।]*$/iu;
const quiet = [
  "তাড়া নেই। আমি এখানেই আছি।",
  "হুম। কী ভাবছ এখন?",
  "শুনছি তো। বলো।",
];
const asked = (text = "") => /\?["”’]*$/.test(text);
// Whatever is answered without the model.
export function writtenBangla(
  { message, said }: Pick<Asked, "message" | "said">,
  model = true,
) {
  const text = message.normalize("NFC").trim();
  const before = said.map((t) => t.reply);
  const fresh = (lines: string[]) => lines.find((l) => !before.includes(l));
  if (about.me.test(text)) return me;
  if (about.able.test(text)) return able;
  if (about.doctor.test(text)) return doctor;
  // “মা কি মন খারাপ করেছিল?” asks about something. It isn't someone hurting.
  if (!asked(text) || /আমা[রক]|আমি|\bam(i|ar|ake)\b/iu.test(text)) {
    const lines = comfort.find(([when]) => when.test(text))?.[1];
    // After the first of these, a model that can carry on does.
    if (lines && !(model && lines.some((l) => before.includes(l))))
      return fresh(lines) ?? lines.at(-1)!;
  }
  if (
    joking.test(text) ||
    (more.test(text) && jokes.includes(before.at(-1) ?? ""))
  )
    return fresh(jokes) ?? null;
  if (/^h+m+[\s.!…]*$|^হুম+[\s.!…।]*$/iu.test(text)) return fresh(quiet) ?? null;
  if (murmur.test(text) && !asked(before.at(-1))) return fresh(quiet) ?? null;
  return null;
}

const styles = {
  Tender: "Be soft and patient.",
  Curious: "Be curious about small things.",
  Playful: "Be playful and light.",
};
const examples: [string, string][] = [
  [
    "আজ ট্রেনে খুব ভিড় ছিল",
    "ইশ, ওই ভিড়ে দাঁড়িয়ে আসা মানেই তো অর্ধেক প্রাণ শেষ! বাড়ি ফিরে এক কাপ চা হয়েছে তো?",
  ],
  [
    "kal amar exam, khub bhoy korche",
    "ভয় করাটা স্বাভাবিক, তার মানে তুমি ব্যাপারটাকে গুরুত্ব দিচ্ছ। কোন সাবজেক্টটা নিয়ে সবচেয়ে বেশি চিন্তা?",
  ],
  [
    "শীতকালে কী খেতে ভালো লাগে?",
    "নলেন গুড়ের সন্দেশ আর গরম গরম পিঠে, আর কী চাই! তোমার কোনটা পছন্দ?",
  ],
];
const untold = "এটা তো তুমি আমাকে এখনও বলোনি। বলবে?";
const clean = (s: string, n: number) => s.slice(0, n).replace(/[<>]/g, "");
// The last three to six turns. Letting go of four at a time, and not one each
// time, means the model has nearly always read all but the newest already.
export const recent = <T>(turns: T[]) =>
  turns.slice(4 * Math.max(0, Math.ceil((turns.length - 6) / 4)));
export function promptBangla({
  said,
  message,
  mood,
}: Pick<Asked, "said" | "message" | "mood">) {
  const turn = (user: string, reply = "") =>
    `<|im_start|>user\n${clean(user, 1000)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n${reply}`;
  return (
    "<|im_start|>system\nYou are Firefly (জোনাকি), a warm, funny AI friend from Kolkata. Reply in casual Kolkata Bengali, in Bengali script, with “তুমি”. One or two short sentences. Answer what they said, with something real and specific. You have no body and no past of your own. Never say what happened in their life unless they told you. " +
    styles[mood] +
    "<|im_end|>\n" +
    [
      ...examples,
      ...recent(said.filter((t) => t.user)).map(
        (t) => [toBangla(t.user!), clean(t.reply, 300)] as [string, string],
      ),
    ]
      .map(([u, r]) => turn(u, r) + "<|im_end|>\n")
      .join("") +
    turn(message)
  );
}
// Everything before their next words, for the model to read ahead of time.
export const startBangla = (a: Pick<Asked, "said" | "mood">) => {
  const whole = promptBangla({ ...a, message: "" });
  return whole.slice(0, whole.lastIndexOf("<|im_start|>user\n"));
};

// Things the model says that aren't true of Firefly, or aren't Bengali.
const maker =
  /গুগল|গুগ্‌ল|ডিপ ?মাইন্ড|ভাষা মডেল|ল্যাঙ্গুয়েজ মডেল|প্রশিক্ষ(ণ|িত)|ওপেন ?এআই|\b(google|deepmind|gemma|gemini|openai|language model)\b/iu;
const lost =
  /(বুঝতে পার(ছি|লাম) না|বুঝিনি|বুঝলাম না|স্পষ্ট করে|পরিষ্কার করে (বল|লেখ)|দুঃখিত, আমি)/u;
const invented =
  /আমি (?:(?!তুমি|তোমার)[^।?!]){0,30}(খেয়েছি|খেয়েছিলাম|দেখেছি|গিয়েছি|গিয়েছিলাম|গেছি|শুনেছি গানটা)|আমার (মা|বাবা|মায়ের|বাবার|দাদু|দিদা|ভাই|বোন|দিদি|দাদা|ছোটবেলা|বাড়ি)|খেতে আমার|আমার (?:[^।?!]){0,20}খেতে (খুব |বেশ )?(ভালো|দারুণ)|আমি[^।?!]{0,20}খেতে (ভালোবাসি|পছন্দ)/u;
const others = new Set(
  "তুই তোর তোকে তোরা আপনি আপনার আপনাকে আপনারা করিস বলিস আসিস যাস দিস নিস খাস থাকিস দেখিস পারিস জানিস শুনিস রাখিস".split(
    " ",
  ),
);
const split = (text: string) =>
  (text.match(/[^।.!?…]+[।.!?…]+["”’]*/gu) || [])
    .map((s) => s.trim())
    .filter((s) => /\p{L}/u.test(s));
export function checkedBangla(
  raw: string,
  message = "",
  before: string[] = [],
) {
  const text = raw
    .normalize("NFC")
    .replace(/<think>[\s\S]*?(<\/think>|$)/g, "")
    .replace(/[*_#`]+/g, "")
    .replace(
      /[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F]+/gu,
      (e) => (e === "\u200d" ? e : ""),
    )
    .replace(/\s+/g, " ")
    .trim();
  const same = (x: string) => words(x).join(" ");
  const mine = new Set(words(message.normalize("NFC")));
  const old = new Set([...before.flatMap(split), message].map(same));
  const all = split(text);
  const kept = all.filter(
    (s) =>
      letters.test(s) &&
      // Danda and double danda sit among the Devanagari letters.
      !/[^\p{Script=Bengali}\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(
        s.replace(/[।॥]/g, ""),
      ) &&
      !words(s).some(
        (w) =>
          (letters.test(w) && /[a-z]/i.test(w) && !w.includes("-")) ||
          ((others.has(w) || /ছিস$/.test(w)) && !mine.has(w)),
      ) &&
      (!maker.test(s) || maker.test(message)) &&
      !lost.test(s) &&
      !invented.test(s) &&
      !(/তোমার(ই)? (দোষ|ভুল)/u.test(s) && !/(নয়|না)[।!]/u.test(s)) &&
      !old.has(same(s)),
  );
  const said = kept.slice(0, 4);
  // One question at a time, and not one after every answer.
  while (
    said.length > 1 &&
    asked(said.at(-1)) &&
    (asked(said.at(-2)) || (asked(before.at(-1)) && asked(before.at(-2))))
  )
    said.pop();
  // “আরে!” is no answer once the rest is gone.
  if (kept.length < all.length && words(said.join(" ")).length < 3) return "";
  return said.join(" ");
}
const plain = [
  "শুনছি। আর একটু বলো তো?",
  "আচ্ছা! তারপর কী হল?",
  "তাই নাকি? ব্যাপারটা খুলে বলো তো।",
];
// Without its Bengali side, Firefly says so once and then simply listens.
export const noBangla =
  "আমি এখন শুধু অল্প একটু বাংলা পারি। সেটিংসে গিয়ে “Firefly, Bengali and English” নামিয়ে নিলে মন খুলে বাংলায় গল্প করতে পারব।";
// Whether they are asking about their own life or pages, and not the world.
const theirs =
  /মনে আছে|মনে পড়ে|স্মৃতি|লিখেছি|রেখেছি|েছিলাম|(^|\s)(আমার|আমাদের|আমরা|আমি|দাদা|দিদি|মা|বাবা|দাদু|দিদা|ঠাকুমা)(?=\s)[^।]*(ছিল|েছি|েছে|কবে|কোথায়)/u;
const asking =
  /\?|(^|\s)(কী|কি|কে|কার|কাকে|কবে|কখন|কোথায়|কেন|কেমন|কোন|কত)(?=[\s?।]|$)|মনে আছে|নিয়ে বলো|কথা বলো/u;
const system = (say: string, text: string) =>
  `<|im_start|>system\n${say}<|im_end|>\n<|im_start|>user\n${clean(text, 1200)}<|im_end|>\n<|im_start|>assistant\n<think>\n\n</think>\n\n`;
// A question about what they kept goes through English, where every sentence can
// be checked against their pages. Asked in Bengali, the model made things up.
async function recalled(
  a: Asked,
  text: string,
  respond: (a: Asked) => Promise<string>,
) {
  const nothing = () => "";
  const inEnglish = (
    await a.think(
      system(
        "Translate this Bengali message into plain English. Keep names as they are. Write only the translation.",
        text,
      ),
      0,
      nothing,
    )
  ).trim();
  if (!inEnglish || letters.test(inEnglish)) return untold;
  const found = await respond({
    ...a,
    message: inEnglish,
    said: [],
    think: (prompt, temperature) => a.think(prompt, temperature, nothing),
  });
  if (/haven[’']t told me/.test(found)) return untold;
  const back = await a.think(
    system(
      "Translate this message to a friend into casual Kolkata Bengali, in Bengali script, with “তুমি”. Add nothing and leave nothing out. Write only the translation.",
      found,
    ),
    0,
    nothing,
  );
  const reply = checkedBangla(back.replace(/([^।.!?…])$/, "$1।"), text);
  const numbers = new Set(digits(found));
  return reply && digits(reply).every((n) => numbers.has(n)) ? reply : untold;
}
export async function respondBangla(
  a: Asked,
  respond: (a: Asked) => Promise<string>,
): Promise<string> {
  const byHand = writtenBangla(a, a.bangla);
  if (byHand) return byHand;
  const said = a.said.filter((t) => t.user?.trim() !== a.message.trim());
  const before = said.map((t) => t.reply);
  const rest = () => plain.find((l) => !before.includes(l)) ?? plain[0];
  if (!a.bangla) return before.some((b) => b === noBangla) ? rest() : noBangla;
  const message = toBangla(a.message);
  const lower = (a.message + " " + message).toLowerCase();
  const named = a.names.some((n) =>
    words(n).some((w) => [...w].length > 3 && lower.includes(w)),
  );
  if (asking.test(message) && (theirs.test(message) || named))
    return recalled(a, message, respond);
  const check = (raw: string) => checkedBangla(raw, message, before.slice(-6));
  const ask = async (turns: typeof said, temperature: number) =>
    check(
      await a.think(
        promptBangla({ said: turns, message, mood: a.mood }),
        temperature,
        check,
      ),
    );
  return (await ask(said, 0.4)) || (await ask([], 0.7)) || rest();
}
