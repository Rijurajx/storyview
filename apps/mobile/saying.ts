// How Firefly says a reply aloud: numbers as words, in pieces short enough to
// speak in one breath, and with the feeling the words ask for.
import type { Mood } from "./dialogue.ts";

const bn =
  "শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চোদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ কুড়ি একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আঠাশ উনত্রিশ তিরিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ উনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ উনপঞ্চাশ পঞ্চাশ একান্ন বাহান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন উনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি উনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর উনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টআশি উননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই".split(
    " ",
  );
const en =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const tens = "  twenty thirty forty fifty sixty seventy eighty ninety".split(
  " ",
);
export function bangla(n: number): string {
  if (n < 100) return bn[n];
  const part = (size: number, name: string) => {
    const rest = n % size;
    return (
      bangla(Math.floor(n / size)) + name + (rest ? " " + bangla(rest) : "")
    );
  };
  // উনিশশো আটানব্বই, as years before 2000 are said.
  if (n < 1000 || (n >= 1100 && n < 2000)) return part(100, "শো");
  if (n < 1e5) return part(1000, " হাজার");
  if (n < 1e7) return part(1e5, " লাখ");
  return part(1e7, " কোটি");
}
export function english(n: number): string {
  if (n < 20) return en[n];
  if (n < 100)
    return tens[Math.floor(n / 10)] + (n % 10 ? "-" + en[n % 10] : "");
  const part = (size: number, name: string) => {
    const rest = n % size;
    return (
      english(Math.floor(n / size)) +
      " " +
      name +
      (rest ? " " + english(rest) : "")
    );
  };
  // “Nineteen ninety-eight”, as years are said.
  if (n >= 1100 && n < 2000 && n % 100)
    return (
      english(Math.floor(n / 100)) +
      (n % 100 < 10 ? " oh " : " ") +
      english(n % 100)
    );
  if (n < 1000) return part(100, "hundred");
  if (n < 1e6) return part(1000, "thousand");
  return part(1e6, "million");
}
const count = (text: string, inBangla: boolean) => {
  const n = Number(
    [...text.replace(/,/g, "")]
      .map((c) => {
        const at = "০১২৩৪৫৬৭৮৯".indexOf(c);
        return at < 0 ? c : at;
      })
      .join(""),
  );
  if (!Number.isSafeInteger(n) || n >= 1e9) return [...String(n)].join(" ");
  return inBangla ? bangla(n) : english(n);
};
// Every number a reply can hold, in words, and nothing the voice would stumble on.
export function aloud(text: string) {
  const inBangla = /[\u0980-\u09ff]/.test(text);
  const point = inBangla ? " দশমিক " : " point ";
  return (
    text
      .normalize("NFC")
      .replace(/https?:\S+/g, "")
      .replace(/[“”"«»*_#`()[\]{}<>|~^]/g, " ")
      .replace(/(^|\s)['‘]|['’](?=\s|$|[.,!?।])/g, "$1")
      .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, "")
      .replace(/([\d০-৯]):([\d০-৯])/g, "$1 $2")
      .replace(/₹\s*([\d০-৯,.]+)/g, inBangla ? "$1 টাকা" : "$1 rupees")
      .replace(/([\d০-৯])\s*%/g, inBangla ? "$1 শতাংশ" : "$1 percent")
      .replace(
        /([\d০-৯]+(?:,[\d০-৯]{2,3})*)(?:\.([\d০-৯]+))?/g,
        (_, whole: string, part?: string) =>
          ` ${count(whole, inBangla)}${part ? point + [...part].map((d) => count(d, inBangla)).join(" ") : ""} `,
      )
      // Endings belong to the number: ১৯৯৮-এর, ২টো.
      .replace(/\s+-(?=\S)/g, "-")
      .replace(
        /\s+(টা|টি|টে|টো|জন|এর|তে|সালে|সালের)(?=[\s,.!?।]|$)/g,
        (m, w) => (w.length > 3 || w === "জন" ? " " + w : w),
      )
      .replace(/&/g, inBangla ? " আর " : " and ")
      .replace(/\s*[—–]\s*/g, ", ")
      .replace(/…|\.{2,}/g, ", ")
      .replace(/\s+/g, " ")
      .replace(/\s+([,.!?।])/g, "$1")
      .replace(/,(?=[,.!?।])/g, "")
      .trim()
  );
}
// One or two sentences at a time. The voice is unsteady on a lone word, so a
// short sentence goes together with the next one.
export function pieces(text: string, most = 170) {
  const parts = (aloud(text).match(/[^.!?।]+[.!?।]*/gu) || []).map((s) =>
    s.trim(),
  );
  const out: string[] = [];
  for (const part of parts) {
    if (!/\p{L}/u.test(part)) continue;
    const last = out.at(-1);
    if (
      last &&
      (last.length < 28 || part.length < 14) &&
      last.length + part.length < most
    )
      out[out.length - 1] = last + " " + part;
    else if (part.length <= most) out.push(part);
    else {
      // A long one breaks where a person would breathe.
      let line = "";
      for (const bit of part.split(
        /(?<=[,;])\s+|\s+(?=(?:আর|কিন্তু|তাই|and|but|because|so)\s)/u,
      )) {
        if (line && line.length + bit.length > most) {
          out.push(line);
          line = bit;
        } else line = line ? line + " " + bit : bit;
      }
      if (line) out.push(line);
    }
  }
  return out;
}

// What the voice can lean towards, and how far. Chosen by ear-safe amounts: more
// than this and the words themselves begin to suffer.
export type Feeling = Record<string, number>;
const gentle =
  /কষ্ট|দুঃখ|মন খারাপ|একা লাগ|মনে পড়|তাড়া নেই|আমি আছি|আমি এখানেই|সঙ্গে আছি|শুনছি|ধন্যবাদ|শান্ত|বিশ্রাম|শুভ ?রাত্রি|\b(sorry|heavy|lonely|hurts?|miss(ing)?|take your time|i[’']m here|still here|thank you for (telling|trusting)|rest|good night)\b/iu;
const glad =
  /বাহ|দারুণ|মজা|খুশি|হা হা|ফাটাফাটি|আনন্দ|জমে|ইশ|\b(ha|haha|great|wonderful|lovely|excited|fun|yay|brilliant|love (that|this|it))\b/iu;
export function feeling(text: string, mood: Mood = "Tender"): Feeling {
  if (gentle.test(text))
    return {
      "texture.soft": 1,
      "emotions.sad": 1.5,
      "delivery.conversational": 1,
    };
  const base: Feeling = {
    "delivery.conversational": 2,
    "expressive.expressive": { Tender: 2, Curious: 2.5, Playful: 3.5 }[mood],
    "mood.valence": 1,
  };
  if (glad.test(text) || /!/.test(text)) base["mood.valence"] = 2;
  if (mood === "Tender") base["texture.soft"] = 0.5;
  return base;
}
