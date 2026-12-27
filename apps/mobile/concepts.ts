// Words for the details a small model most often invents, grouped by meaning so
// "rojo" is supported by "red". English, Spanish, French, German, Portuguese,
// Italian, Hindi, Bengali, Chinese and Japanese. Not a dictionary.
const groups = [
  "red rojo roja rouge rot rote rotes roten vermelho vermelha rosso rossa लाल লাল 红 紅 赤",
  "orange naranja laranja arancione नारंगी কমলা 橙 オレンジ",
  "yellow amarillo amarilla jaune gelb gelbe amarelo amarela giallo gialla पीला पीली হলুদ 黄",
  "green verde verdes vert verte grün grüne हरा हरी সবুজ 绿 緑",
  "blue azul azules bleu bleue blau blaue blu नीला नीली নীল 蓝 藍 青",
  "purple violet morado morada púrpura violette lila roxo roxa viola बैंगनी বেগুনি 紫",
  "pink rosa rose गुलाबी গোলাপি 粉 ピンク",
  "white blanco blanca blanc blanche weiß weiße branco branca bianco bianca सफ़ेद सफेद সাদা 白",
  "black negro negra noir noire schwarz schwarze preto preta nero nera काला काली কালো 黑 黒",
  "gray grey gris grau graue cinza grigio grigia स्लेटी ধূসর 灰",
  "golden gold dorado dorada doré dorée goldene dourado dourada dorato dorata सुनहरा सुनहरी সোনালি সোনালী 金",
  "snow snowy snowing nieve neige schnee neve बर्फ তুষার 雪",
  "rain rainy raining rained lluvia llovía llovia pluie pleuvait regen regnete chuva chovia pioggia pioveva बारिश वर्षा বৃষ্টি 雨",
  "cloud clouds cloudy nube nubes nuage nuages wolke wolken nuvem nuvens nuvola nuvole बादल মেঘ 云 雲",
  "sunset atardecer puesta crépuscule sonnenuntergang tramonto सूर्यास्त সূর্যাস্ত 日落 夕日 夕焼け",
  "sunrise amanecer aube sonnenaufgang amanhecer alba सूर्योदय সূর্যোদয় 日出 朝日",
  "winter invierno hiver inverno सर्दी सर्दियों শীত 冬",
  "summer verano été sommer verão estate गर्मी गर्मियों গ্রীষ্ম 夏",
  "autumn fall otoño automne herbst outono autunno शरद শরৎ 秋",
  "spring primavera printemps frühling वसंत বসন্ত 春",
  "monsoon monzón mousson monsun monção monsone मानसून বর্ষা 梅雨",
  "mother mom mum mama madre mère maman mutter mãe mamá मां माँ मम्मी মা 妈 母 お母さん",
  "father dad papa padre père vater pai papá babbo पिता पापा বাবা 爸 父 お父さん",
  "sister hermana sœur soeur schwester irmã sorella बहन বোন দিদি 姐 妹 姉",
  "brother hermano frère bruder irmão fratello भाई ভাই দাদা 哥 弟 兄",
  "daughter hija fille tochter filha figlia बेटी মেয়ে 女儿 娘",
  "son hijo fils sohn filho figlio बेटा ছেলে 儿子 息子",
  "grandmother grandma abuela grand-mère mamie großmutter oma avó vovó nonna दादी नानी দিদা ঠাকুমা 奶奶 外婆 祖母 おばあさん",
  "grandfather grandpa abuelo grand-père papi großvater opa avô vovô nonno दादा नाना দাদু ঠাকুরদা 爷爷 外公 祖父 おじいさん",
  "husband marido esposo mari ehemann पति স্বামী 丈夫 夫",
  "wife esposa mujer épouse ehefrau moglie पत्नी স্ত্রী 妻",
];
const spaced = /^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+$/u;
const meaning = new Map<string, number>();
const glued: [string, number][] = [];
groups.forEach((line, i) => {
  for (const word of line.split(" "))
    if (spaced.test(word)) glued.push([word, i]);
    else if (!meaning.has(word)) meaning.set(word, i);
});
// Verbs, conjunctions and other everyday words that happen to match a detail.
const everyday = new Set(["estate", "fall", "rose", "son", "opa", "mari"]);

export const words = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+(?:-[\p{L}\p{M}\p{N}]+)*/gu) || [];
export function concepts(text: string, strict = false) {
  const found = new Set<number>();
  for (const w of words(text)) {
    const id = meaning.get(w);
    if (id !== undefined && !(strict && everyday.has(w))) found.add(id);
  }
  const lower = text.normalize("NFC");
  for (const [w, id] of glued) if (lower.includes(w)) found.add(id);
  return found;
}
const common = new Set(
  "the a an and or of to in on is it its i you your my we that this what with for was were do did does as at by from be are have has when where how me".split(
    " ",
  ),
);
// Enough everyday English to trust the English checks.
export function english(text: string) {
  const all = words(text);
  if (!all.length || /[^\x00-\x7F‘’“”—–…]/.test(text)) return false;
  return all.filter((w) => common.has(w)).length / all.length >= 0.2;
}
const filler = new Set(
  "about after again also always because been before being both came come could does doing down even ever every from give goes going gone have here into just keep kept knew know like made make many more most much must never only other over really same should some still such take tell than that their them then there these they thing things think this those through told very want wanted well went were what when where which while will with wrote would your yours".split(
    " ",
  ),
);
// Share of a sentence's longer words that come from the person's own text.
export function overlap(sentence: string, support: string) {
  const cjk = sentence.match(
    /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/gu,
  );
  if (cjk && cjk.length > 3) {
    const pairs = cjk.slice(1).map((c, i) => cjk[i] + c);
    return pairs.filter((p) => support.includes(p)).length / pairs.length;
  }
  const base = words(support).map((w) => w.slice(0, 5));
  const long = words(sentence).filter(
    (w) => [...w].length >= 4 && !filler.has(w),
  );
  if (!long.length) return 1;
  return long.filter((w) => base.includes(w.slice(0, 5))).length / long.length;
}
export const digits = (text: string) =>
  (text.match(/\p{Nd}+/gu) || []).map((n) =>
    // Read every script's digits as the same number.
    [...n]
      .map((c) => {
        const code = c.codePointAt(0)!;
        let zero = code;
        while (
          /\p{Nd}/u.test(String.fromCodePoint(zero - 1)) &&
          code - zero < 9
        )
          zero--;
        return String(code - zero);
      })
      .join(""),
  );
