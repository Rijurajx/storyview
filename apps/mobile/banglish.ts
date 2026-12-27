// Bengali typed with English letters, turned back into Bengali ones a word at a
// time. People spell it many ways, so spellings that sound alike share one key.
// Words that aren't listed stay as they were typed, which is right for the
// English ones that people mix in.
import { words } from "./concepts.ts";

const list = `
আমি ami|আমিও amio|আমার amar|আমারও amaro|আমাকে amake|আমায় amay|আমরা amra|আমাদের amader amader|তুমি tumi|তুমিও tumio|তোমার tomar|তোমাকে tomake|তোমায় tomay|তোমরা tomra|তোমাদের tomader|সে shey|ও o|ওর or|ওকে oke|ওরা ora|ওদের oder|তার tar|তাকে take|তারা tara|তাদের tader|উনি uni|ওনার onar|আপনি apni|আপনার apnar|নিজে nije|নিজের nijer|নিজেকে nijeke|কেউ keu|সবাই shobai|সব shob|সবার shobar
কী ki|কে ke|কার kar|কাকে kake|কেন keno kano|কেমন kemon|কবে kobe|কখন kokhon|কোথায় kothay kothae|কোথাও kothao|কোন kon|কোনো kono|কোনটা konta|কত koto|কতটা kotota|কতক্ষণ kotokhon|কিছু kichu|কিছুই kichui|কীভাবে kibhabe|কিসের kisher
এই ei|ওই oi|সেই shei|এটা eta|ওটা ota|সেটা sheta|এটাই etai|এগুলো egulo|ওগুলো ogulo|এখানে ekhane|ওখানে okhane|সেখানে shekhane|এখন ekhon|এখনও ekhono|তখন tokhon|যখন jokhon|যদি jodi|তাহলে tahole tahle|তবে tobe|তবু tobu|কিন্তু kintu|কারণ karon|জন্য jonno jonne|আর ar|আরও aro|আরেকটা arekta|আবার abar|এবার ebar|তাই tai|তো toh|তো to|না na|নেই nei|নয় noy|হ্যাঁ ha han hya hyan|আচ্ছা accha acha|ঠিক thik|নাকি naki|বা ba|এবং ebong|যে je|যা ja|যার jar|যেমন jemon|এমন emon|এত eto|তত toto|মতো moto|মত mot|ছাড়া chara|থেকে theke|দিয়ে diye|নিয়ে niye|সঙ্গে shonge|সাথে shathe|কাছে kache|পাশে pashe|পরে pore|তারপর tarpor|আগে age|পর্যন্ত porjonto|মধ্যে moddhe|ভেতরে bhetore|বাইরে baire|উপরে upore|নিচে niche|সামনে shamne|পিছনে pichone|একটা ekta|একটু ektu|দুটো duto|দুটি duti|তিনটে tinte|এক ek|দুই dui|তিন tin|চার char|পাঁচ panch pach|অনেক onek|খুব khub|বেশ besh|বেশি beshi|কম kom|শুধু shudhu|প্রায় pray prai|হয়তো hoyto|বোধহয় bodhoy|আসলে ashole|সত্যি shotti|মিথ্যে mithye|মানে mane|একদম ekdom|একা eka|এভাবে ebhabe
আছি achi|আছো acho|আছে ache|আছেন achen|ছিল chilo|ছিলাম chilam|ছিলে chile|ছিলেন chilen|হয় hoy|হয়নি hoyni|হয়ে hoye|হয়েছে hoyeche|হয়েছিল hoyechilo|হলো holo|হল holo|হচ্ছে hocche|হবে hobe|হতে hote|হতো hoto|হলে hole|করি kori|করো koro|করে kore|করেন koren|করছি korchi|করছো korcho|করছে korche|করতে korte|করব korbo|করবে korbe|করবো korbo|করলাম korlam|করলে korle|করেছি korechi|করেছো korecho|করেছে koreche|করিনি korini|করেনি koreni|করার korar|যাই jai|যাও jao|যায় jay jae|যাচ্ছি jacchi|যাচ্ছো jaccho|যাচ্ছে jacche|যাব jabo|যাবে jabe|যাবো jabo|যেতে jete|গেলাম gelam|গেল gelo|গেলে gele|গেছি gechi|গেছে geche|গেছিলাম gechilam|গিয়েছিলাম giyechilam|গিয়ে giye|আসি ashi|আসো asho|আসে ashe|আসছি aschi ashchi|আসছে asche ashche|আসব ashbo|আসবে ashbe|আসতে ashte|এলাম elam|এল elo|এসেছি eshechi|এসেছে esheche|এসো esho|এসে eshe|বলি boli|বলো bolo|বলে bole|বলছি bolchi|বলছো bolcho|বলছে bolche|বলতে bolte|বলব bolbo|বলবে bolbe|বললাম bollam|বলল bollo|বলেছি bolechi|বলেছে boleche|বলেছিল bolechilo|বলেছিলাম bolechilam|বলোনি boloni|দেখি dekhi|দেখো dekho|দেখে dekhe|দেখছি dekhchi|দেখতে dekhte|দেখব dekhbo|দেখলাম dekhlam|দেখেছি dekhechi|দেখা dekha|দেখাও dekhao|শুনি shuni|শোনো shono|শুনে shune|শুনছি shunchi|শুনতে shunte|শুনব shunbo|শুনলাম shunlam|শুনেছি shunechi|খাই khai|খাও khao|খায় khay|খাচ্ছি khacchi|খাব khabo|খাবে khabe|খেতে khete|খেলাম khelam|খেয়েছি kheyechi|খেয়ে kheye|দিই dii|দাও dao|দেয় dey|দেব debo|দেবে debe|দিতে dite|দিল dilo|দিলাম dilam|দিয়েছে diyeche|দিয়েছি diyechi|নিই nii|নাও nao|নেয় ney|নেব nebo|নিতে nite|নিলাম nilam|নিয়েছি niyechi|পারি pari|পারো paro|পারে pare|পারছি parchi|পারছে parche|পারব parbo|পারবে parbe|পারিনি parini|পাই pai|পাও pao|পায় pay|পাচ্ছি pacchi|পাচ্ছে pacche|পেলাম pelam|পেয়েছি peyechi|পেতে pete|জানি jani|জানো jano|জানে jane|জানতে jante|জানতাম jantam|জানিনা janina|বুঝি bujhi|বোঝো bojho|বুঝতে bujhte|বুঝলাম bujhlam|ভাবছি bhabchi|ভাবি bhabi|ভাবো bhabo|ভাবতে bhabte|ভাবলাম bhablam|থাকি thaki|থাকো thako|থাকে thake|থাকব thakbo|থাকবে thakbe|থাকতে thakte|থাকা thaka|ঘুমোয় ghumoy ghumay|ঘুমোচ্ছে ghumocche|ঘুমাই ghumai|ঘুমোতে ghumote|ঘুম ghum|উঠে uthe|উঠি uthi|বসে boshe|বসি boshi|ফিরে fire phire|ফিরলাম firlam|ফিরব firbo|লাগে lage|লাগছে lagche|লাগল laglo|লাগবে lagbe|লাগছিল lagchilo|পড়ে pore|পড়ছে porche|পড়ছি porchi|পড়তে porte|পড়া pora|পড়ল porlo|চাই chai|চাও chao|চায় chay|চাইছি chaichi|চলো cholo|চলে chole|চলছে cholche|কাটল katlo|কাটছে katche|হাসি hashi|কাঁদছি kadchi kandchi|রাখি rakhi|রাখো rakho|রেখেছি rekhechi|লিখেছি likhechi|লিখতে likhte|ভুলে bhule|ভুলে গেছি bhulegechi|বাঁচতে bachte banchte|বেঁচে beche benche|মরতে morte|মরে more|মরে morey|উচিত uchit|দরকার dorkar|ইচ্ছে icche|ইচ্ছা iccha
ভালো bhalo|খারাপ kharap|মন mon|মনে mone|মনের moner|মনটা monta|ভালোবাসি bhalobashi|ভালোবাসা bhalobasha|ভালোবাসে bhalobashe|ভালোবাসো bhalobasho|কষ্ট koshto|দুঃখ dukkho|আনন্দ anondo|খুশি khushi|রাগ rag|ভয় bhoy|চিন্তা chinta|কান্না kanna|হাসি hashi|মজা moja|মজার mojar|ক্লান্ত klanto|সুন্দর shundor|দারুণ darun|ভীষণ bhishon|নতুন notun|পুরনো purono|ছোট choto|ছোটবেলা chotobela|ছোটবেলায় chotobelay|ছোটবেলার chotobelar|বড় boro|গরম gorom|ঠান্ডা thanda|মিষ্টি mishti|সহজ shohoj|কঠিন kothin|অসুস্থ oshustho|শরীর shorir|মাথা matha|ব্যথা betha byatha|জ্বর jor jwor
মা ma|মায়ের mayer|মাকে make|বাবা baba|বাবার babar|বাবাকে babake|ভাই bhai|ভাইয়ের bhaiyer|বোন bon|বোনের boner|দিদি didi|দিদির didir|দাদা dada|দাদার dadar|দাদু dadu|দাদুর dadur|দিদা dida|দিদার didar|ঠাকুমা thakuma|ঠাকুমার thakumar|ঠাকুরদা thakurda|মাসি mashi|পিসি pishi|কাকা kaka|কাকু kaku|মামা mama|মেয়ে meye|ছেলে chele|বউ bou|বর bor|বন্ধু bondhu|বন্ধুর bondhur|বন্ধুরা bondhura|বন্ধুদের bondhuder|মানুষ manush|লোক lok|বাচ্চা baccha|পরিবার poribar
আজ aj aaj|আজকে ajke|আজকের ajker|কাল kal|কালকে kalke|পরশু porshu|গতকাল gotokal|দিন din|দিনটা dinta|দিনগুলো dingulo|সারাদিন sharadin|রাত rat raat|রাতে rate raate|সকাল shokal|সকালে shokale|দুপুর dupur|দুপুরে dupure|বিকেল bikel|বিকেলে bikele|সন্ধ্যে shondhe|সন্ধ্যেবেলা shondhebela|সপ্তাহ shoptaho|মাস mash|বছর bochor|সময় shomoy|রবিবার robibar|সোমবার shombar|মঙ্গলবার mongolbar|বুধবার budhbar|বৃহস্পতিবার brihoshpotibar|শুক্রবার shukrobar|শনিবার shonibar|ছুটি chuti
বাড়ি bari|বাড়িতে barite|বাড়ির barir|ঘর ghor|ঘরে ghore|রাস্তা rasta|রাস্তায় rastay|কলকাতা kolkata|কলকাতায় kolkatay|দীঘা digha|দার্জিলিং darjeeling|গঙ্গা gonga|গ্রাম gram|শহর shohor|পাহাড় pahar|সমুদ্র shomudro|নদী nodi|আকাশ akash|বৃষ্টি brishti|বৃষ্টিতে brishtite|রোদ rod|মেঘ megh|শীত shit|গাছ gach|ফুল phul ful|পাখি pakhi|বিড়াল biral|বেড়াল beral|কুকুর kukur|মাছ mach|ভাত bhat|মাংস mangsho|ডাল dal|আলু alu aloo|ডিম dim|লুচি luchi|বিরিয়ানি biriyani biryani|ফুচকা phuchka fuchka|চা cha|জল jol|খাবার khabar|রান্না ranna|গান gan gaan|গানটা ganta|গল্প golpo|গল্পটা golpota|কবিতা kobita|বই boi|সিনেমা cinema|ছবি chobi|ছবিটা chobita|কথা kotha|কথাটা kothata|নাম nam naam|কাজ kaj|কাজের kajer|কাজে kaje|টাকা taka|জিনিস jinish|পুজো pujo|পুজোয় pujoy|পুজোর pujor|দুর্গাপুজো durgapujo|বিয়ে biye|জন্মদিন jonmodin|ঝগড়া jhogra|পড়াশোনা porashona|পরীক্ষা porikkha|স্কুল school|দেশ desh|রাজধানী rajdhani|রং rong|প্রিয় priyo|পাতা pata|পাতার patar|নৌকা nouka|নৌকো nouko|চিঠি chithi
রা ra|রে re|গো go|হে he|আরে are|ইশ ish|বাহ bah|ধুর dhur|টা ta|টি ti|গুলো gulo|তে te|র r|এর er|কে ke|দের der`;
const key = (w: string) =>
  w
    .toLowerCase()
    .replace(/x/g, "ks")
    .replace(/chh/g, "ch")
    .replace(/v/g, "bh")
    .replace(/ph/g, "f")
    .replace(/sh/g, "s")
    .replace(/z/g, "j")
    .replace(/w/g, "o")
    .replace(/aa+/g, "a")
    .replace(/ee+/g, "i")
    .replace(/oo+/g, "u")
    .replace(/(.)\1+/g, "$1");
const known = new Map<string, string>();
for (const entry of list.split(/[|\n]/)) {
  const cut = entry.lastIndexOf(" ") < 0 ? -1 : entry.search(/ [a-z]/);
  if (cut < 0) continue;
  for (const w of entry.slice(cut + 1).split(" "))
    if (!known.has(key(w))) known.set(key(w), entry.slice(0, cut));
}
// Everyday English words that would otherwise be read as Bengali ones.
const english = new Set(
  "more to or go he are take make age chat hole pore tar her the on in is it of me my we you no so do at an as if by be can all for and but was not dim fire rate pay jar bore bus pen".split(
    " ",
  ),
);
export function toBangla(text: string) {
  const all = words(text);
  // In a sentence that is mostly Bengali, “take” is তাকে and “to” is তো.
  const sure = all.filter((w) => !english.has(w) && known.has(key(w))).length;
  const mostly = sure / Math.max(1, all.length) >= 0.5;
  return (
    text
      .replace(/[A-Za-z]+/g, (w) => {
        if (english.has(w.toLowerCase()) && !mostly) return w;
        return known.get(key(w)) ?? w;
      })
      // Endings that are typed as a word of their own.
      .replace(
        /([\u0980-\u09ff]) (টা|টি|গুলো|তে|র|রা|এর|দের)(?=[\s.,!?।]|$)/g,
        "$1$2",
      )
  );
}
const hindi = new Set(
  "hai hain hoon hu tum mera meri mere nahi nahin kya tha thi main mujhe tumhara aap kaise haal".split(
    " ",
  ),
);
// Whether a message is Bengali in English letters. One word is too few to tell,
// except for the ones people often send alone.
export function banglish(text: string) {
  const all = words(text);
  if (all.length === 1) return /^(bh?alo|valo|kharap|kemon|thik)$/.test(all[0]);
  const sure = all.filter((w) => !english.has(w) && known.has(key(w)));
  return (
    new Set(sure).size > 1 &&
    sure.length / all.length >= 0.4 &&
    !all.some((w) => hindi.has(w))
  );
}
