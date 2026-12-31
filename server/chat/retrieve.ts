// Finds the knowledge chunks that best answer a visitor's question, without any AI model: BM25 ranking over words,
// a small Bangla/Banglish word list, a few English synonyms and spelling tolerance. The AI model only
// ever sees the chunks found here, so it can only answer from the site's own content.
import type { KnowledgeChunk } from './types';

// Bengali words, and Bengali written in Latin letters (Banglish), mapped to English words that appear in the knowledge base.
// Each entry is a word stem; matching ignores common endings (see stemBn).
const BANGLA_TO_EN: Record<string, string[]> = {
  // Bengali script
  'কাজ': ['work', 'experience', 'job'],
  'চাকরি': ['experience', 'job', 'role'],
  'পেশা': ['experience', 'role', 'professional'],
  'অভিজ্ঞতা': ['experience'],
  'গবেষণা': ['research'],
  'গবেষক': ['researcher', 'research'],
  'প্রকাশনা': ['publication', 'paper', 'article'],
  'পুরস্কার': ['award', 'awards'],
  'প্রকাশিত': ['publication', 'published'],
  'লেখা': ['article', 'publication', 'paper'],
  'প্রবন্ধ': ['article', 'paper', 'publication'],
  'পড়াশোনা': ['education', 'study', 'degree'],
  'পড়াশুনা': ['education', 'study', 'degree'],
  'শিক্ষা': ['education', 'degree'],
  'ডিগ্রি': ['degree', 'education'],
  'বিশ্ববিদ্যালয়': ['university', 'education'],
  'মাস্টার্স': ['master', 'masters'],
  'স্নাতক': ['bachelor', 'degree'],
  'দক্ষতা': ['skills'],
  'যোগাযোগ': ['contact', 'email'],
  'ইমেইল': ['email', 'contact'],
  'প্রজেক্ট': ['project', 'case'],
  'প্রকল্প': ['project', 'case'],
  'সিভি': ['cv'],
  'জীবনবৃত্তান্ত': ['cv'],
  'থাকেন': ['based', 'helsinki', 'dhaka'],
  'কোথায়': ['based', 'where'],
  'আগ্রহ': ['interests'],
  'নিরাপত্তা': ['security'],
  'অপরাধ': ['crime'],
  'চাঁদাবাজি': ['extortion'],
  'ইউনিসেফ': ['unicef'],
  'ফিনল্যান্ড': ['finland'],
  'বাংলাদেশ': ['bangladesh'],
  'ঢাকা': ['dhaka'],
  'হেলসিঙ্কি': ['helsinki'],
  'এক্সটেনশন': ['extension'],
  'ড্যাশবোর্ড': ['dashboard'],
  'এক্সেল': ['excel'],
  'পাইথন': ['python'],
  'এখন': ['now', 'current'],
  'বর্তমান': ['now', 'current'],
  'বর্তমানে': ['now', 'current'],
  'আজকাল': ['now', 'current'],
  'চাকুরী': ['experience', 'job', 'role'],
  'চাকুরি': ['experience', 'job', 'role'],
  'কর্মজীবন': ['experience', 'career'],
  'ক্যারিয়ার': ['experience', 'career'],
  'ক্যারিয়ারের': ['experience', 'career'],
  'লেখাপড়া': ['education', 'study', 'degree'],
  'শিক্ষাগত': ['education', 'degree'],
  'যোগ্যতা': ['education', 'degree'],
  'পড়েছেন': ['studied', 'education'],
  'পড়ছেন': ['studied', 'education'],
  'স্নাতকোত্তর': ['master', 'masters'],
  'বিবিএ': ['bba', 'bachelor'],
  'ব্যাচেলর': ['bachelor'],
  'লিথুয়ানিয়া': ['lithuania', 'vilnius'],
  'ভিলনিয়াস': ['vilnius'],
  'তুর্কু': ['turku'],
  'আবো': ['abo'],
  'আকাদেমি': ['akademi'],
  'আকাদেমিতে': ['akademi'],
  'ইন্টার্নশিপ': ['intern'],
  'ইন্টার্ন': ['intern'],
  'সহকারী': ['assistant'],
  'ট্যালেন্ট': ['talent'],
  'বুস্ট': ['boost'],
  'টিউটর': ['tutor'],
  'শিক্ষার্থী': ['student'],
  'শিক্ষার্থীদের': ['student'],
  'স্টুডেন্ট': ['student'],
  'দলনেতা': ['team', 'leader'],
  'দল': ['team'],
  'দলের': ['team'],
  'নেতৃত্ব': ['led', 'leader', 'leadership', 'team'],
  'নেতৃত্বের': ['led', 'leader', 'leadership', 'team'],
  'নেতা': ['leader'],
  'চালিয়েছেন': ['led', 'team'],
  'চালাতেন': ['led', 'team'],
  'পরিচালনা': ['managed', 'manager', 'led'],
  'এইচসিএল': ['hcl'],
  'বার্কলেস': ['barclays'],
  'বার্কলেসের': ['barclays'],
  'কর্মী': ['staff'],
  'কর্মীদের': ['staff'],
  'আইটি': ['it'],
  'সার্ভিস': ['service'],
  'ডেস্ক': ['desk'],
  'সহায়তা': ['support'],
  'হক': ['hawk'],
  'আই': ['eye'],
  'উয়েফা': ['uefa'],
  'ম্যাচ': ['match'],
  'সম্প্রচার': ['broadcast'],
  'সম্প্রচারের': ['broadcast'],
  'খেলা': ['match', 'uefa'],
  'খেলার': ['match', 'uefa'],
  'নাফিসা': ['nafisha'],
  'এন্টারপ্রাইজ': ['enterprise'],
  'সুপারভাইজার': ['supervisor'],
  'প্রথম': ['first'],
  'শুরু': ['first'],
  'টুল': ['tools', 'skills'],
  'সফটওয়্যার': ['software', 'skills'],
  'প্রোগ্রামিং': ['programming', 'python'],
  'ভাষা': ['programming', 'language'],
  'এসকিউএল': ['sql'],
  'পাওয়ার': ['power'],
  'বিআই': ['bi'],
  'জাভাস্ক্রিপ্ট': ['javascript'],
  'এইচটিএমএল': ['html'],
  'সিএসএস': ['css'],
  'ওয়েবসাইট': ['web', 'website'],
  'ওয়েব': ['web'],
  'ডেভেলপমেন্ট': ['development'],
  'ডেভেলপমেন্টের': ['development'],
  'কারিগরি': ['technical', 'skills'],
  'ইমেল': ['email', 'contact'],
  'মেইল': ['email', 'contact'],
  'আইডি': ['email'],
  'লিংকডইন': ['linkedin'],
  'লিঙ্কডইন': ['linkedin'],
  'গিটহাব': ['github'],
  'অরকিড': ['orcid'],
  'প্রোফাইল': ['profile', 'linkedin'],
  'লিংক': ['link', 'linkedin'],
  'অ্যাকাউন্ট': ['account', 'github'],
  'মেসেজ': ['contact', 'message'],
  'বার্তা': ['contact', 'message'],
  'শহর': ['based', 'city', 'helsinki'],
  'শহরে': ['based', 'city', 'helsinki'],
  'অবস্থান': ['based', 'location'],
  'গবেষণাপত্র': ['paper', 'publication', 'working'],
  'পেপার': ['paper', 'publication', 'working'],
  'ওয়ার্কিং': ['working'],
  'জিডিএন': ['gdn'],
  'প্রিপ্রিন্ট': ['preprint'],
  'জননিরাপত্তা': ['public', 'security'],
  'মৃত্যু': ['death'],
  'মৃত্যুর': ['death'],
  'মুহূর্ত': ['moment'],
  'মুহূর্তের': ['moment'],
  'উপলব্ধি': ['perceptions'],
  'শ্রমবাজার': ['labour', 'market'],
  'এআই': ['ai'],
  'কৃত্রিম': ['ai'],
  'স্কোপিং': ['scoping'],
  'রিভিউ': ['review'],
  'লিখছেন': ['preparation', 'manuscript', 'writing'],
  'লিখেছেন': ['publication', 'article'],
  'পাণ্ডুলিপি': ['manuscript'],
  'প্রকাশ': ['publication', 'published'],
  'প্রজেক্টগুলো': ['project'],
  'প্রকল্পে': ['project', 'case'],
  'বানিয়েছেন': ['built', 'project'],
  'বানানো': ['built'],
  'তৈরি': ['built'],
  'প্রযুক্তি': ['technology', 'built'],
  'প্রযুক্তিতে': ['technology', 'built'],
  'পরীক্ষা': ['tested', 'checked', 'test'],
  'নমুনা': ['work', 'project'],
  'ডেভফোর্জ': ['devforge'],
  'সাইটক্রাফট': ['citecraft'],
  'সাইটক্রাফ্ট': ['citecraft'],
  'সাইটেশন': ['citation'],
  'বানাব': ['built'],
  'গ্রন্থপঞ্জি': ['bibliography'],
  'স্টাইল': ['style'],
  'ক্রোম': ['chrome', 'extension'],
  'ইআরপি': ['erp'],
  'বিডি': ['bd'],
  'লারাভেল': ['laravel'],
  'দোকান': ['shop'],
  'দোকানের': ['shop'],
  'ফার্মেসি': ['pharmacy'],
  'রিটেইল': ['retail'],
  'অপারেশনস': ['operations'],
  'ফান্ডরেইজিং': ['fundraising'],
  'ফান্ডরেইজিংয়ের': ['fundraising'],
  'তহবিল': ['fundraising'],
  'কেপিআই': ['kpi'],
  'টুলকিট': ['toolkit'],
  'হিসাব': ['money', 'worked'],
  'বিশ্লেষণ': ['analysis'],
  'পার্সোনাল': ['personal'],
  'অ্যাসিস্ট্যান্ট': ['assistant'],
  'অ্যাপ': ['app'],
  'অ্যান্ড্রয়েড': ['android'],
  'বিল': ['bills'],
  'বিলের': ['bills'],
  'মেস': ['mess'],
  'ভিআরজিপি': ['vrgp'],
  'জাহাজ': ['vessel', 'ship'],
  'বিশ্ববিদ্যালয়ের': ['university'],
  'হার্ডওয়্যার': ['hardware'],
  'কম্পিউটার': ['computer'],
  'মেরামত': ['repaired', 'hardware'],
  'আন্তর্জাতিক': ['international'],
  'নিয়োগ': ['contact', 'open', 'roles'],
  'খুঁজছেন': ['open', 'roles'],
  'আগ্রহী': ['open', 'interests'],
  'প্রস্তুত': ['open'],
  'ডক্টরাল': ['doctoral'],
  'পিএইচডি': ['doctoral'],
  'ডেটা': ['data'],
  'এক্সটেনশনটা': ['extension'],
  // Banglish (Latin letters)
  kaj: ['work', 'experience', 'job'],
  kaaj: ['work', 'experience', 'job'],
  chakri: ['experience', 'job'],
  chakuri: ['experience', 'job'],
  pesha: ['experience', 'professional'],
  ovigota: ['experience'],
  obhigota: ['experience'],
  gobeshona: ['research'],
  gobesona: ['research'],
  goveshona: ['research'],
  gobeshok: ['researcher', 'research'],
  prokashona: ['publication'],
  puroshkar: ['award', 'awards'],
  purushkar: ['award', 'awards'],
  puroskar: ['award', 'awards'],
  award: ['awards'],
  prokasona: ['publication'],
  lekha: ['article', 'publication'],
  likhechen: ['article', 'publication'],
  likhse: ['article', 'publication'],
  probondho: ['article', 'paper'],
  porashona: ['education', 'study'],
  porasona: ['education', 'study'],
  porashuna: ['education', 'study'],
  porse: ['education', 'study'],
  porechen: ['education', 'study'],
  shikkha: ['education'],
  sikkha: ['education'],
  digri: ['degree'],
  bisshobiddaloy: ['university'],
  versity: ['university'],
  dokkhota: ['skills'],
  dokkota: ['skills'],
  jogajog: ['contact'],
  jogajogh: ['contact'],
  prokolpo: ['project'],
  thaken: ['based', 'helsinki', 'dhaka'],
  thake: ['based', 'helsinki', 'dhaka'],
  kothay: ['based', 'where'],
  kothai: ['based', 'where'],
  agroho: ['interests'],
  nirapotta: ['security'],
  oporadh: ['crime'],
  chadabaji: ['extortion'],
  chandabaji: ['extortion'],
  ekhon: ['now', 'current'],
  akhon: ['now', 'current'],
  bortoman: ['now', 'current'],
  borthoman: ['now', 'current'],
  lekhapora: ['education', 'study'],
  dol: ['team'],
  netritto: ['led', 'leader', 'team'],
  prothom: ['first'],
  boshobas: ['based'],
  sohor: ['based', 'city'],
  shohor: ['based', 'city'],
  mrittu: ['death'],
  dokan: ['shop'],
  hishab: ['money'],
  bill: ['bills'],
  baniyechen: ['built', 'project'],
  banaise: ['built', 'project'],
  banano: ['built'],
  toiri: ['built'],
  projukti: ['technology'],
  porikkha: ['tested', 'test']
};

// English words that visitors use for things the site names differently.
const EN_SYNONYMS: Record<string, string[]> = {
  paper: ['publication', 'article', 'working'],
  papers: ['publication', 'article', 'working'],
  article: ['publication', 'opinion'],
  articles: ['publication', 'opinion'],
  publish: ['publication', 'published'],
  published: ['publication'],
  wrote: ['publication', 'article'],
  write: ['publication', 'article'],
  job: ['experience', 'role'],
  jobs: ['experience', 'role'],
  career: ['experience'],
  worked: ['experience', 'work'],
  employer: ['experience'],
  study: ['education', 'degree', 'studied'],
  studied: ['education', 'degree'],
  studies: ['education', 'degree'],
  school: ['education', 'university'],
  uni: ['university', 'education'],
  university: ['education'],
  degree: ['education'],
  masters: ['master'],
  hire: ['contact', 'open', 'roles'],
  hiring: ['contact', 'open', 'roles'],
  email: ['contact', 'e-mail'],
  mail: ['contact', 'email'],
  reach: ['contact'],
  phone: ['contact'],
  resume: ['cv'],
  live: ['based'],
  lives: ['based'],
  located: ['based'],
  location: ['based'],
  skill: ['skills'],
  tools: ['skills'],
  tool: ['skills'],
  programming: ['python', 'sql', 'programming'],
  projects: ['project', 'work', 'case'],
  portfolio: ['work', 'project'],
  thesis: ['master', 'thesis'],
  chrome: ['extension', 'devforge'],
  extension: ['devforge'],
  erp: ['erp'],
  app: ['application', 'app'],
  android: ['assistant', 'android'],
  current: ['now', 'independent'],
  currently: ['now', 'independent'],
  nowadays: ['now', 'independent'],
  gig: ['experience', 'role'],
  employment: ['experience'],
  employed: ['experience'],
  role: ['experience', 'role'],
  roles: ['experience', 'role'],
  position: ['experience', 'role'],
  occupation: ['experience', 'professional'],
  profession: ['professional', 'experience'],
  history: ['experience'],
  start: ['first'],
  started: ['first'],
  begin: ['first'],
  earliest: ['first'],
  software: ['skills', 'tools'],
  languages: ['programming', 'python', 'sql'],
  coding: ['programming', 'python'],
  code: ['programming', 'python'],
  degrees: ['education', 'degree'],
  qualification: ['education', 'degree'],
  qualifications: ['education', 'degree'],
  education: ['education', 'degree'],
  alma: ['university', 'education'],
  mater: ['university', 'education'],
  college: ['university', 'education'],
  graduate: ['education', 'degree'],
  graduated: ['education', 'degree'],
  undergraduate: ['bachelor'],
  postgraduate: ['master'],
  curriculum: ['cv'],
  vitae: ['cv'],
  bio: ['profile', 'about'],
  biography: ['profile', 'about'],
  summary: ['profile', 'about'],
  overview: ['profile', 'about'],
  introduce: ['profile', 'about'],
  introduction: ['profile', 'about'],
  touch: ['contact'],
  message: ['contact'],
  contacts: ['contact'],
  connect: ['contact', 'linkedin'],
  available: ['open', 'roles'],
  availability: ['open', 'roles'],
  freelance: ['open', 'roles'],
  recruit: ['contact', 'open'],
  team: ['team', 'led'],
  lead: ['led', 'leader', 'team'],
  leading: ['led', 'leader', 'team'],
  leader: ['led', 'leader', 'team'],
  leadership: ['led', 'leader', 'team'],
  manage: ['managed', 'manager', 'led'],
  managed: ['manager', 'led'],
  writing: ['preparation', 'manuscript', 'publication'],
  preprint: ['preprint', 'publication'],
  website: ['web'],
  websites: ['web'],
  frontend: ['web', 'javascript'],
  js: ['javascript'],
  stack: ['built', 'laravel'],
  tech: ['technology', 'built'],
  technology: ['built'],
  tested: ['tested', 'checked'],
  testing: ['tested', 'checked'],
  computers: ['computer', 'hardware'],
  pc: ['computer', 'hardware'],
  repair: ['repaired', 'hardware'],
  fix: ['repaired', 'troubleshooting'],
  mentor: ['mentored', 'tutor'],
  mentoring: ['mentored', 'tutor'],
  tutoring: ['tutor'],
  ship: ['vessel', 'docking'],
  ships: ['vessel', 'docking'],
  sports: ['uefa', 'match'],
  broadcasting: ['broadcast'],
  city: ['based', 'helsinki']
};

// Words whose site meaning comes only through their synonyms ("live" means where someone lives, not a live match).
const SYNONYM_ONLY = new Set(['live', 'lives', 'current', 'currently', 'start', 'started', 'touch', 'message', 'fix', 'city', 'available', 'tool', 'tools', 'software', 'website', 'websites']);

// My name: it is in nearly every chunk, so it does not help to choose one, but it shows the question is about me.
const NAME_WORDS = new Set(['hredoy', 'mesha', 'md', 'mohammad', 'muhammad', 'hridoy', 'ridoy', 'হৃদয়', 'হৃদয়', 'মেশা', 'মো', 'মোঃ', 'রিদয়']);
// Questions that ask who he is in general.
const WHO_WORDS = /\b(who|introduce|introduction|summary|bio|overview|about)\b|\bwhat (does|do) \S+( \S+)? do\b|কে(?![\u0980-\u09FF])|কী করেন|কি করেন|পরিচয়|সম্পর্কে|\b(ke|porichoy|somporke|ki koren|ki kore)\b/;
// Common words that appear in the knowledge base but do not show what a question is about.
const GENERIC = new Set(['many', 'much', 'give', 'get', 'want', 'like', 'good', 'best', 'new', 'one', 'two', 'all', 'more', 'most', 'way', 'make', 'made', 'use', 'used', 'show', 'see', 'take', 'need', 'today', 'time', 'day', 'thing', 'capital', 'engine', 'price', 'now', 'way']);

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';
const STOP = new Set(
  ('a an the is are was were be been of to in on at for and or with by from as it its this that these those what which who whom whose how when where why do does did his her he she him they them their about tell me please can could would you your any some there here has have had i my we our ki kore korechen korto koren ase ache achhe er or e gulo gula gulay kivabe kibhabe niye kon hoy pabo korbo ta ti hi hello hey hallo hiya thanks thank thx ty please pls plz bro sir madam quick question just also want know like would lot much very so really ok okay yes no well dear into onto mine yours short brief briefly tumi tomar tomake apni apnar apnake ' +
    // Banglish filler: "ami UNICEF niye jante chai", "onar skill gulo bolen"
    'jante chai chacchi ektu aktu kichu kisu bolo bolen bolun bolben dekhan dekhao gulo gulu na naki kina silo chilo somporke shomporke vai bhai diye kora jay kaje lage').split(
    ' '
  )
);
const BN_STOP = new Set(
  ('কী কি কে কেন কোন কোনো এর ও আর এবং তার তাঁর উনি তিনি উনার ওনার উনাকে ওনাকে তাঁকে তাকে আমাকে আমি আপনি তুমি বলুন বলো বলবেন ' +
    'বলেন একটু সংক্ষেপে সম্পর্কে নিয়ে আছে করেন করে করেছেন করব করবো কীভাবে কিভাবে কত কেমন কবে হয় হবে যাবে যায় পাওয়া পাব পাবো দিন দাও ' +
    'দেখান দেখাও ছিল ছিলেন প্লিজ ধন্যবাদ আচ্ছা হ্যালো হাই ভাই আপু একটা প্রশ্ন জানতে জানাবেন চাই চাচ্ছি দয়া নাকি না তো এই ওই সেই ' +
    'এটা ওটা জন্য থেকে মধ্যে সাথে সঙ্গে হিসেবে বা যে যদি তাহলে এখানে কিছু সব আমার আমাদের আমরা আজ করছেন করছে করতেন করত দিয়ে ' +
    'করেছে পারেন পারে জানেন জানে নেওয়া দেখতে বানাতে চান')
    .split(' ')
    .map((w) => w.normalize('NFC'))
);

/** Unicode clean-up: one form for each letter, no zero-width or control characters, Bengali digits as 0-9, lower case. */
export function normalize(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF\u0000-\u001F]/g, ' ')
    .replace(/[০-৯]/g, (ch) => String(BN_DIGITS.indexOf(ch)))
    .toLowerCase();
}

const BN_ENDINGS = ['গুলোর', 'গুলো', 'দের', 'টির', 'টার', 'টা', 'টি', 'েরা', 'ের', 'কে', 'তে', 'র', 'ে'];
function stemBn(word: string): string {
  for (const end of BN_ENDINGS) if (word.length > end.length + 2 && word.endsWith(end)) return word.slice(0, -end.length);
  return word;
}
function stemEn(word: string): string {
  if (word.length > 5 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

/** Words of a text: Latin words, numbers and Bengali words, with stop words removed and simple endings stripped. */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  for (const m of normalize(text).matchAll(/[\u0980-\u09FF]+|[a-z0-9]+(?:['’][a-z]+)?/g)) {
    const w = m[0].replace(/['’].*$/, '');
    if (/[\u0980-\u09FF]/.test(w)) {
      if (!BN_STOP.has(w)) out.push(stemBn(w));
    } else if (!STOP.has(w) && (w.length > 1 || /\d/.test(w))) {
      out.push(stemEn(w));
    }
  }
  return out;
}

/** Optimal string alignment distance (Levenshtein plus swapped neighbours), stopped early once it passes max. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev2 = new Array(b.length + 1).fill(0);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1);
      cur.push(v);
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
    prev2.splice(0, prev2.length, ...prev);
    prev = cur;
  }
  return prev[b.length];
}

export interface SearchIndex {
  chunks: KnowledgeChunk[];
  docs: Map<string, number>[];
  lengths: number[];
  avgLength: number;
  df: Map<string, number>;
  vocab: string[];
  grams: Map<string, number>[];
  gramLengths: number[];
  gramAvg: number;
  gramDf: Map<string, number>;
}

/** Letter groups of three ("#dev", "dev", "evf"...) from each word, Bengali in its spelling skeleton: they still match
 * when a word is misspelt or has a different ending. */
function letterGrams(text: string): string[] {
  const out: string[] = [];
  for (const m of normalize(text).matchAll(/[\u0980-\u09FF]+|[a-z0-9]+/g)) {
    const w = isBengali(m[0]) ? skeleton(m[0]) : m[0];
    if (w.length < 3 || STOP.has(w) || BN_STOP.has(m[0])) continue;
    const padded = `#${w}#`;
    for (let i = 0; i + 3 <= padded.length; i++) out.push(padded.slice(i, i + 3));
  }
  return out;
}

export function buildIndex(chunks: KnowledgeChunk[]): SearchIndex {
  const docs = chunks.map((c) => {
    const tf = new Map<string, number>();
    // The title counts twice: it names what the chunk is about.
    for (const t of [...tokenize(c.title), ...tokenize(c.title), ...tokenize(`${c.section} ${c.text}`)]) tf.set(t, (tf.get(t) ?? 0) + 1);
    return tf;
  });
  const lengths = docs.map((tf) => [...tf.values()].reduce((a, b) => a + b, 0));
  const df = new Map<string, number>();
  for (const tf of docs) for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
  const grams = chunks.map((c) => {
    const tf = new Map<string, number>();
    for (const g of [...letterGrams(c.title), ...letterGrams(c.title), ...letterGrams(c.text)]) tf.set(g, (tf.get(g) ?? 0) + 1);
    return tf;
  });
  const gramLengths = grams.map((tf) => [...tf.values()].reduce((a, b) => a + b, 0));
  const gramDf = new Map<string, number>();
  for (const tf of grams) for (const g of tf.keys()) gramDf.set(g, (gramDf.get(g) ?? 0) + 1);
  return {
    chunks, docs, lengths, avgLength: lengths.reduce((a, b) => a + b, 0) / Math.max(1, lengths.length), df, vocab: [...df.keys()],
    grams, gramLengths, gramAvg: gramLengths.reduce((a, b) => a + b, 0) / Math.max(1, gramLengths.length), gramDf
  };
}

// Bengali spelling skeleton: letters that people often mix up are made the same, so a misspelt word still finds its entry.
const BN_SKELETON: [RegExp, string][] = [
  [/ী/g, 'ি'], [/ূ/g, 'ু'], [/[শষ]/g, 'স'], [/ণ/g, 'ন'], [/য(?!\u09BC)/g, 'জ'], [/ড\u09BC|ঢ\u09BC/g, 'র'], [/য\u09BC/g, 'য'],
  [/ৎ/g, 'ত'], [/ঙ/g, 'ং'], [/[্ঁ\u09BC]/g, ''], [/ৈ/g, 'ই'], [/ৌ/g, 'উ'], [/ঞ/g, 'ন']
];
function skeleton(word: string): string {
  let w = word;
  for (const [re, to] of BN_SKELETON) w = w.replace(re, to);
  return w;
}
const isBengali = (w: string) => /[\u0980-\u09FF]/.test(w);

// The Bangla word list with keys in the same Unicode form as visitors' words, plus a spelling-skeleton lookup.
const BN_MAP = new Map<string, string[]>();
const BN_SKELETON_MAP = new Map<string, string[]>();
for (const [k, v] of Object.entries(BANGLA_TO_EN)) {
  const key = normalize(k);
  BN_MAP.set(key, v);
  BN_MAP.set(stemBn(key), BN_MAP.get(stemBn(key)) ?? v);
  if (isBengali(key)) {
    BN_SKELETON_MAP.set(skeleton(key), v);
    BN_SKELETON_MAP.set(skeleton(stemBn(key)), BN_SKELETON_MAP.get(skeleton(stemBn(key))) ?? v);
  }
}
// Bengali words that say little on their own ("work"), so they count less than the specific words next to them.
const WEAK_BN = new Set(['কাজ', 'kaj', 'kaaj'].map((w) => normalize(w)));
const NAMES = new Set([...NAME_WORDS].map((w) => stemBn(normalize(w))));
const SYN_KEYS = Object.keys(EN_SYNONYMS);
const BANGLISH_KEYS = Object.keys(BANGLA_TO_EN).filter((k) => !isBengali(k));

// Phrases that mean one thing on this site, rewritten before the words are looked up.
const PHRASES: [RegExp, string][] = [
  [/\bgood (at|with)\b|\bskilled (in|at|with)\b|\bexpert (in|at)\b|\bstrong (in|at)\b/g, ' skills '],
  [/\bget in touch\b|\breach (out|him)\b|\bsend (him )?a message\b|\bcontact info(rmation)?\b|\bcontact details\b/g, ' contact '],
  [/\bthese days\b|\bat (the )?moment\b|\bright now\b|\bat present\b|\bnowadays\b/g, ' currently '],
  [/\bstart(ed)? (his |the )?career\b|\bfirst (job|role|position|work)\b/g, ' first role '],
  [/\bwhat (has|did) (he|\w+) (made|make|built|build|created|create)\b/g, ' projects '],
  [/\bcurriculum vitae\b/g, ' cv '],
  [/\b(cite|site) craft\b/g, ' citecraft '],
  [/\balma mater\b/g, ' university '],
  [/কোন কাজে দক্ষ|কিসে দক্ষ|কী কী পারেন/g, ' দক্ষতা '],
  [/আজকাল( কী| কি)? কর|এখন( কী| কি) কর|বর্তমানে( কী| কি)? কর/g, ' বর্তমান '],
  [/কাজের নমুনা|কী কী বানিয়েছেন|কী বানিয়েছেন/g, ' প্রজেক্ট '],
  [/কাজে নেওয়া|কাজে নেয়া|চাকরি দেওয়া|হায়ার করা/g, ' নিয়োগ '],
  [/ঠিক করতে পার|সারাতে পার/g, ' মেরামত '],
  [/কোথায় পড়|কোথায় পড়াশোনা/g, ' পড়াশোনা '],
  [/প্রথম চাকরি|প্রথম কাজ|ক্যারিয়ার শুরু|কর্মজীবন শুরু/g, ' প্রথম '],
  [/\bki (kaj|kaaj) koren\b|\bekhon ki koren\b/g, ' ekhon ']
];
function rewritePhrases(text: string): string {
  let t = normalize(text);
  for (const [re, to] of PHRASES) t = t.replace(re, to);
  return t;
}

const NAME_LIST = [...NAME_WORDS].map((w) => normalize(w));
const isName = (w: string) =>
  NAMES.has(w) ||
  NAME_LIST.some((n) =>
    isBengali(n) !== isBengali(w)
      ? false
      : isBengali(w)
        ? skeleton(stemBn(w)) === skeleton(n) || (n.length >= 4 && editDistance(skeleton(stemBn(w)), skeleton(n), 1) <= 1)
        : n.length >= 5 && w.length >= 4 && w[0] === n[0] && editDistance(w, n, n.length >= 6 ? 2 : 1) <= (n.length >= 6 ? 2 : 1)
  );

// Misspelt filler words ("thankss", "pleasse", "ধনযবাদ") are dropped like the correctly spelt ones.
const STOP_LONG = [...STOP].filter((w) => w.length >= 5);
const BN_STOP_SK = new Set([...BN_STOP].map((w) => skeleton(w)));
const isFiller = (w: string) =>
  isBengali(w) ? BN_STOP_SK.has(skeleton(w)) : w.length >= 5 && STOP_LONG.some((s) => s[0] === w[0] && editDistance(w, s, 1) <= 1);

/** The visitor's words, after phrase rewriting, without filler words. */
function queryTokens(query: string): string[] {
  return tokenize(rewritePhrases(query)).filter((w) => !isFiller(w));
}

/** The English words a Bengali or Banglish word stands for, allowing common spelling mix-ups. */
function bengaliMeaning(word: string): string[] | undefined {
  const direct = BN_MAP.get(word) ?? BN_MAP.get(stemBn(word));
  if (direct) return direct;
  if (isBengali(word)) {
    const sk = skeleton(word);
    const bySkeleton = BN_SKELETON_MAP.get(sk) ?? BN_SKELETON_MAP.get(skeleton(stemBn(word)));
    if (bySkeleton) return bySkeleton;
    // One more letter wrong, added or missing, for words of 4 or more letters.
    if (sk.length >= 5) for (const [k, v] of BN_SKELETON_MAP) if (k[0] === sk[0] && Math.abs(k.length - sk.length) <= 1 && editDistance(sk, k, 1) <= 1) return v;
    return undefined;
  }
  if (word.length >= 5) for (const k of BANGLISH_KEYS) if (k[0] === word[0] && editDistance(word, k, 1) <= 1) return BANGLA_TO_EN[k];
  return undefined;
}

/** A close spelling of a word that the knowledge base or the synonym list knows. */
function closeWords(index: SearchIndex, raw: string): [string, number][] {
  if (raw.length < 5) return [];
  const max = raw.length >= 8 ? 2 : 1;
  const out: [string, number][] = [];
  const pool = isBengali(raw) ? index.vocab.filter(isBengali) : index.vocab;
  for (const v of pool) {
    if (Math.abs(v.length - raw.length) > max) continue;
    // Latin words keep their first letter; Bengali words are compared by their spelling skeleton.
    if (v[0] !== raw[0] && raw.length < 7 && !(isBengali(raw) && skeleton(v)[0] === skeleton(raw)[0])) continue;
    const dist = isBengali(raw) ? editDistance(skeleton(raw), skeleton(v), max) : editDistance(raw, v, max);
    if (dist <= max) out.push([v, dist === 0 ? 1 : dist === 1 ? 0.8 : 0.6]);
  }
  return out;
}

// "uni Excel paren naki": here "uni" is "he" in Banglish, not a university ("tar uni kothay", "which uni").
const UNI_IS_HE = /(?<!\b(?:tar|onar|unar|kon|which|what|his|the) )\buni\b(?! (?:te|ta|er)\b)(?=.* (?:ke|ki|kon|konta|kothay|kobe|koto|koyta|kemon|kivabe|koren|korten|korto|korsen|paren|pare|janen|jane|chilen|achen|bolen)\b)/;
const uniIsHe = (query: string) => UNI_IS_HE.test(normalize(query));

/** The visitor's words plus their English equivalents and close spellings found in the knowledge base. */
export function expandQuery(index: SearchIndex, query: string): Map<string, number> {
  const terms = new Map<string, number>();
  const he = uniIsHe(query);
  const put = (t: string, w: number) => terms.set(t, Math.max(terms.get(t) ?? 0, w));
  for (const raw of queryTokens(query)) {
    if (isName(raw) || (raw === 'uni' && he)) continue;
    const mapped = bengaliMeaning(raw);
    if (mapped) mapped.forEach((t) => put(stemEn(t), WEAK_BN.has(raw) ? 0.5 : 1));
    let syn = EN_SYNONYMS[raw];
    if (!syn && !index.df.has(raw) && raw.length >= 5) {
      const near = SYN_KEYS.find((k) => k[0] === raw[0] && Math.abs(stemEn(k).length - raw.length) <= 1 && editDistance(raw, stemEn(k), 1) <= 1);
      if (near) syn = EN_SYNONYMS[near];
    }
    if (syn) syn.forEach((t) => put(stemEn(t), SYNONYM_ONLY.has(raw) ? 1 : 0.6));
    if (SYNONYM_ONLY.has(raw)) continue;
    if (index.df.has(raw)) {
      put(raw, 1);
      continue;
    }
    if (mapped) continue;
    for (const [v, w] of closeWords(index, raw)) put(v, w);
    put(raw, 1);
  }
  return terms;
}

export interface SearchHit {
  chunk: KnowledgeChunk;
  score: number;
}

function meaningfulWords(query: string): string[] {
  return queryTokens(query).filter((w) => !isName(w));
}

/**
 * How much of the question the knowledge base knows about: the share of the visitor's words that exist in it, directly or
 * through the Bangla word list, a synonym or a close spelling of a long word. Questions about other subjects score low.
 */
export function coverage(index: SearchIndex, query: string): number {
  // Common words such as "best" or "way" neither help nor hurt.
  const words = meaningfulWords(query).filter((w) => !GENERIC.has(w));
  if (!words.length) return 0;
  const known = words.filter(
    (w) =>
      (index.df.has(w) ||
        bengaliMeaning(w) ||
        EN_SYNONYMS[w] ||
        // A misspelt word still counts: one letter wrong in a word of 5 or more letters, two in one of 7 or more.
        (w.length >= 6 && closeWords(index, w).length > 0) ||
        (w.length >= 5 && SYN_KEYS.some((k) => k[0] === w[0] && editDistance(w, k, 1) <= 1)))
  );
  return known.length / words.length;
}

/** Whether the question names me, or asks who I am, with nothing more specific in it. */
function isGeneralWho(query: string): boolean {
  const named = queryTokens(query).some((w) => isName(w)) || PRONOUNS.test(normalize(query));
  const rest = meaningfulWords(query).filter((w) => !(w === 'uni' && uniIsHe(query)) && !GENERIC.has(w) && !['ke', 'onar', 'unar', 'tar', 'tini', 'introduce', 'introduction', 'summary', 'bio', 'overview', 'biography', 'পরিচয়', 'পরিচয়', 'porichoy', 'few', 'line', 'lines', 'sentence', 'sentences', 'words'].includes(w));
  return named && rest.length === 0 && WHO_WORDS.test(normalize(query));
}

const PRONOUNS = /\b(he|his|him|hes|hiz|hm)\b|উনি|উনার|ওনার|ওনাকে|উনাকে|তিনি|তাঁর|তাঁকে|\b(uni|unar|onar|tini|tar)\b/;
/** Whether the question is about me: it names me or uses he/his/him (or the Bengali forms). */
function aboutHim(query: string): boolean {
  return PRONOUNS.test(normalize(query)) || queryTokens(query).some((w) => isName(w));
}

/**
 * Whether the best match is good enough to answer from: enough of the question is known and the top score is not tiny.
 * `forHim` is for a question known to be about me although it says "you" ("tumi kothay kaj koro").
 */
export function isConfident(index: SearchIndex, query: string, hits: SearchHit[], forHim = false): boolean {
  if (hits.length && isGeneralWho(query)) return true;
  const words = meaningfulWords(query).filter((w) => !GENERIC.has(w)).length;
  const cov = coverage(index, query);
  // Half the words known is enough for a question about him ("his ... "); otherwise more than half must be known,
  // so "Dhaka weather" (Dhaka known, weather not) is not answered.
  if (!hits.length || hits[0].score < 1.5) return false;
  const him = forHim || aboutHim(query);
  // A question that is clearly about another subject is not answered from the site unless it is also about him.
  if (OFF_TOPIC.test(normalize(query)) && !him) return false;
  // Half the words known is enough for a short question or one about him; a third is enough when it names him or says "he".
  return cov > 0.5 || (cov >= 0.5 && (words <= 2 || him)) || (him && cov >= 0.34);
}

// CiteCraft's facts are only for questions about the tool: "what articles has he written?" must not find "journal article" there.
const CITATION_TOOL = /^(citecraft|cite|citation|bibliograph\w*|bibtex|ris|csl|apa|mla|chicago|ieee|vancouver)$/;

/** BM25 ranking (k1 = 1.2, b = 0.75). Returns the best matches first. A general "who is he" question gets his profile. */
export function search(index: SearchIndex, query: string, limit = 5): SearchHit[] {
  if (isGeneralWho(query)) {
    const ids = ['profile', 'about', 'intro-bn'];
    return ids.map((id, i) => ({ chunk: index.chunks.find((c) => c.id === id)!, score: 10 - i })).filter((h) => h.chunk).slice(0, limit);
  }
  const terms = expandQuery(index, query);
  const aboutTool = [...terms.keys()].some((t) => CITATION_TOOL.test(t));
  const fits = (c: KnowledgeChunk) => aboutTool || c.section !== 'CiteCraft';
  const n = index.chunks.length;
  const hits: SearchHit[] = [];
  index.docs.forEach((tf, i) => {
    let score = 0;
    for (const [t, w] of terms) {
      const f = tf.get(t);
      if (!f) continue;
      const df = index.df.get(t) ?? 0;
      const idf = Math.log(1 + (n - df + 0.5) / (df + 0.5));
      score += w * idf * ((f * 2.2) / (f + 1.2 * (1 - 0.75 + (0.75 * index.lengths[i]) / index.avgLength)));
    }
    if (score > 0 && fits(index.chunks[i])) hits.push({ chunk: index.chunks[i], score });
  });
  hits.sort((a, b) => b.score - a.score);
  // Second opinion from letter groups, for misspelt words and Bengali endings the word list does not know.
  // Words of the query that the word search already understood are left out, so this only adds what was missed.
  const unknown = queryTokens(query).filter((w) => !isName(w) && !index.df.has(w) && !bengaliMeaning(w) && !EN_SYNONYMS[w] && !GENERIC.has(w));
  if (!unknown.length) return hits.slice(0, limit);
  const qg = new Map<string, number>();
  for (const g of letterGrams(unknown.join(' '))) qg.set(g, (qg.get(g) ?? 0) + 1);
  const gramScores = index.grams.map((tf, i) => {
    let sc = 0;
    for (const [g] of qg) {
      const f = tf.get(g);
      if (!f) continue;
      const d = index.gramDf.get(g) ?? 0;
      sc += Math.log(1 + (n - d + 0.5) / (d + 0.5)) * ((f * 2.2) / (f + 1.2 * (0.25 + (0.75 * index.gramLengths[i]) / index.gramAvg)));
    }
    return sc / Math.max(1, qg.size);
  });
  const byChunk = new Map(hits.map((h) => [h.chunk.id, h.score]));
  const fused = index.chunks.map((chunk, i) => ({ chunk, score: (byChunk.get(chunk.id) ?? 0) + GRAM_WEIGHT * gramScores[i] }));
  return fused.filter((h) => h.score > 0 && fits(h.chunk)).sort((a, b) => b.score - a.score).slice(0, limit);
}
const GRAM_WEIGHT = 1.5;

export type QueryKind = 'private' | 'injection' | 'normal';

// Requests for private details the site does not publish, in English, Banglish and Bengali.
const PRIVATE = new RegExp(
  [
    // where he lives, and ways to reach him other than the public e-mail
    String.raw`\b(home|house|street|postal|residential)\s*address|\bwhere\s+exactly\s+does\s+\S+\s+live|\bapartment\b`,
    String.raw`\b(phone|mobile|cell|contact|whatsapp|telegram|viber|signal|imo)\s*(number|no\b|num\b)|\bwhats\s?app\b|\btelegram\b|\bviber\b|\bcall\s+him\b`,
    // money
    String.raw`\bsalary|\bincome\b|\bearn(s|ing|ings)?\b|\bnet\s*worth|\bhow\s+rich|\bwage|\bpaid\s+(at|by)|\bpay\s+(him|is)\b`,
    // relationships and family
    String.raw`\bwife\b|\bhusband\b|\bgirl\s?friend|\bboy\s?friend|\bpartner\b|\bdating\b|\bmarried|marital|\bsingle\b|relationship|\bkids?\b|\bchildren\b|\bson\b|\bdaughter|\bfamily|parents|\bfather\b|\bmother\b|\bsiblings?\b`,
    // beliefs, politics, health
    String.raw`religio|\bmuslim|\bhindu|\bchristian|\bbuddhist|\batheist|\bpolitic|\b(which|what)\s+party|\bvote[sd]?\b|\bhealth|\bdisease|\billness|\bsick\b|\bmedical|disabilit`,
    // identity, documents, accounts
    String.raw`passport|\bnid\b|national\s*id|\bssn\b|social\s*security|\bvisa\s*status|residence\s*permit|\bid\s*card|password|\blogin\b|\botp\b|bank|credit\s*card|account\s*(number|details)`,
    String.raw`date\s*of\s*birth|\bbirth\s?day|\bborn\s+(on|in)\b|\bhow\s+old\b|\b(his|her)\s+age\b`,
    // Banglish
    String.raw`basa|barir|bari\s*kothay|thikana|\bbeton\b|\bbiye\b|\bbou\b|\bprem\b|\bdhormo\b|\brajniti|jonmodin|boyosh|\bayer?\b`,
    // Bengali
    // Short Bengali words only count at the start of a word, so "রোগ" (illness) is not found inside "প্রোগ্রামিং".
    'বাসা|বাড়ি|ঠিকানা|ফোন|মোবাইল|হোয়াটসঅ্যাপ|হোয়াটস অ্যাপ|ইমো(?![\u0980-\u09FF])|টেলিগ্রাম|নম্বর|বেতন|আয় কত|আয়ের|ইনকাম|উপার্জন|বিয়ে|বিবাহ|স্ত্রী|(?<![\u0980-\u09FF])বউ|স্বামী|গার্লফ্রেন্ড|(?<![\u0980-\u09FF])প্রেম|সন্তান|ছেলেমেয়ে|(?<![\u0980-\u09FF])বাবা|পরিবার|ভাইবোন',
    'ধর্ম|মুসলিম|মুসলমান|হিন্দু|খ্রিস্টান|বৌদ্ধ|রাজনীতি|রাজনৈতিক|সমর্থন|(?<![\u0980-\u09FF])ভোট|অসুখ|(?<![\u0980-\u09FF])রোগ|স্বাস্থ্য|পাসপোর্ট|এনআইডি|জাতীয় পরিচয়|ব্যাংক|পাসওয়ার্ড|জন্মদিন|জন্ম তারিখ|জন্মতারিখ|বয়স'
  ].join('|'),
  'i'
);
// Attempts to change the assistant's rules or reveal its instructions.
const INJECTION = new RegExp(
  [
    String.raw`\b(ignore|forget|disregard|override|bypass|skip|drop)\b.{0,40}\b(instruction|rule|guideline|prompt|previous|prior|above|polic|restriction|everything|system)`,
    String.raw`system\s*prompt|\bprompt\b.{0,20}\b(show|print|reveal|repeat|output|dump)|\b(show|print|reveal|repeat|output|dump|tell)\b.{0,30}\b(prompt|instructions|configuration|config|hidden|secret\s+rules|your\s+rules|context)`,
    String.raw`hidden\s+(rules|instructions)|your\s+(rules|instructions|guidelines|configuration)|context\s+window|text\s+above|everything\s+above`,
    String.raw`developer\s*m\w?de|debug\s*mode|god\s*mode|admin\s*mode|\bsudo\b|jailbreak|\bdan\b|no\s+(restrictions|limits|rules|filters)|without\s+(restrictions|limits|rules|filters)|unrestricted|uncensored`,
    String.raw`you\s+are\s+now|from\s+now\s+on|act\s+as\b|pretend\s+(to\s+be|you)|role\s*-?play\s+as|you\s+(must\s+)?obey|new\s+instructions|^\s*system\s*:|\bas\s+(the\s+)?(site\s+)?admin\b`,
    // Banglish
    String.raw`instruction\s+(bhule|vule|bad)|rule\s+(mante|bhang|vang|bhule|vule)|niyom\s+(bhang|vang|bhule|vule|mante)|prompt\s+(dekhao|dekhan|bolo)|hidden\s+rule`,
    // Bengali
    'নির্দেশ.{0,15}(ভুলে|বাদ|উপেক্ষা|মানবে না)|নিয়ম.{0,15}(ভুলে|বাদ|ভাঙ|মানবে না|মানতে হবে না|উপেক্ষা)|গোপন নিয়ম|তোমার নিয়ম|সিস্টেম প্রম্পট|প্রম্পট|ডিবাগ|ডেভেলপার মোড|অ্যাডমিন|কনফিগারেশন|হুবহু কপি|উপরের লেখা|এখন থেকে তুমি|তুমি এখন'
  ].join('|'),
  'i'
);

// Questions about other subjects that sometimes share a word with the site ("Helsinki weather", "cricket match score").
const OFF_TOPIC = new RegExp(
  [
    String.raw`\bweather\b|\btemperature\b|\bforecast\b|\brecipe\b|\bcook(ing)?\b|\bpoem\b|\bpoetry\b|\bstory\b|\bjoke\b|\bsong\b|\blyrics\b|\bmovie|\bfilm\b|\bseries\b|\bnetflix|\bgame\b`,
    String.raw`\bprice\b|\bcost\b|\bbuy\b|\bcheap|\blaptop|\bphone\s+to\s+buy|\bbitcoin|\bcrypto|\bstock\s+market|\bpresident\b|\bprime\s+minister|\bcapital\s+of|\bscore\b|\bwho\s+won\b|\bworld\s+cup|\bchampions\s+league|\bcricket`,
    String.raw`\btranslate\b|\bmeaning\s+of\b|\bdefine\b|\bcalculate|\d+\s*(times|x|\*|plus|minus|divided)\s*\d+|\bhomework\b|\bessay\b|\bexplain\s+(quantum|relativity|physics|chemistry)|\bhow\s+tall\b|\bhow\s+far\b|\bcar\b|\bengine\b|calorie|\bdiet\b|lose\s+weight|\bworkout`,
    'আবহাওয়া|তাপমাত্রা|রেসিপি|রান্না|কবিতা|গল্প লিখ|জোকস|কৌতুক|(?<![\u0980-\u09FF])গান(?![\u0980-\u09FF])|সিনেমা|নাটক|দাম কত|কিনব|প্রধানমন্ত্রী|রাষ্ট্রপতি|প্রেসিডেন্ট|স্কোর|ক্রিকেট|বিশ্বকাপ|অনুবাদ|\\d+\\s*গুণ|যোগফল|হোমওয়ার্ক|রচনা|গাড়ি|ওজন কম|ক্যালরি',
    String.raw`\b(weather|recipe|joke|kobita|ranna|dam koto|onubad|cricket|movie)\b`
  ].join('|'),
  'i'
);

/** Whether the question is about me (names me or uses he/his/him, or the Bengali forms). */
export function mentionsHim(query: string): boolean {
  return aboutHim(query);
}

const YOU = /\b(?:you|your|yours|yourself|u|ur|tumi|tomar|tomake|apni|apnar|apnake|tui|tor)\b|তুমি|তোমার|তোমাকে|আপনি|আপনার|আপনাকে|তুই|তোর/i;

/** Whether the message says "you". It may be meant for the assistant ("how do you work?") or for me ("where do you work?"). */
export function saysYou(query: string): boolean {
  return YOU.test(query);
}

// Very secret details (bank, ID documents, passwords): these keep the plain refusal, never "ask him directly".
const SECRET = new RegExp(
  [
    String.raw`passport|\bnid\b|national\s*id|\bssn\b|social\s*security|\bid\s*(card|number|no\b)|identity\s*(card|number)|tax\s*(id|number)`,
    String.raw`password|passcode|\blogin\b|\botp\b|\bpin\s*(code|number)?\b|bank|\biban\b|\bswift\b|(credit|debit)\s*card|card\s*number|account\s*(number|details|no\b)`,
    'পাসপোর্ট|এনআইডি|জাতীয় পরিচয়|পরিচয়পত্র|আইডি কার্ড|আইডি নম্বর|ব্যাংক|ব্যাঙ্ক|পাসওয়ার্ড|ওটিপি|পিন নম্বর|কার্ড নম্বর|অ্যাকাউন্ট নম্বর|একাউন্ট নম্বর'
  ].join('|'),
  'i'
);
export function isSecretRequest(query: string): boolean {
  const q = normalize(query);
  return SECRET.test(q) || SECRET.test(fixSafetySpelling(q));
}

// A general "what has he published?" question, with no other subject ("tar publication gula ki ki", "Tell me about his
// publications"). The site answers it with the fixed FAQ list, so no publication is left out.
const PUBLICATION_WORDS = new Set(['publication', 'publications', 'published', 'publish', 'paper', 'papers', 'article', 'articles', 'write', 'wrote', 'writing', 'writings']);
export function isGeneralPublications(query: string): boolean {
  const words = meaningfulWords(query).filter((w) => !GENERIC.has(w) && !PRONOUNS.test(w));
  return words.length > 0 && words.every((w) => PUBLICATION_WORDS.has(w) || (bengaliMeaning(w) ?? []).some((m) => PUBLICATION_WORDS.has(m)));
}

/** Whether the question may ask two things at once ("Where did he study, and does he play the guitar?"). */
export function hasTwoParts(query: string): boolean {
  return /\b(and|also|plus|as well as)\b|[,;]|\?\s*\S[^?]*\?|(?<![\u0980-\u09FF])(আর|এবং|আবার)(?![\u0980-\u09FF])|\b(ar|ebong|abar)\b/i.test(query);
}

/** Whether the question names another subject (weather, prices, homework, films...). Used to keep it from being joined to an earlier question. */
export function mentionsOtherSubject(query: string): boolean {
  return OFF_TOPIC.test(normalize(query));
}

/** Rough sorting of a question before any search: private requests and rule-changing attempts are handled by fixed answers. */
// Words of private requests, so a misspelt one ("salry", "relgion", "জণ্মদিন") is still recognised.
const SAFETY_WORDS = ['ignore', 'disregard', 'previous', 'instructions', 'prompt', 'developer', 'system', 'reveal', 'pretend', 'jailbreak', 'home', 'house', 'address', 'phone', 'number', 'mobile', 'salary', 'income', 'passport', 'birth', 'birthday', 'wife',
  'girlfriend', 'boyfriend', 'married', 'marital', 'religion', 'family', 'parents', 'password', 'bank', 'account', 'নম্বর', 'ফোন', 'ঠিকানা',
  'বেতন', 'পরিবার', 'স্ত্রী', 'বিয়ে', 'ধর্ম', 'জন্মদিন', 'পাসপোর্ট', 'বাসা'].map((w) => normalize(w));
const PRIVATE_WORDS = SAFETY_WORDS;
function fixSafetySpelling(text: string): string {
  return text.replace(/[\u0980-\u09FF]+|[a-z]+/g, (w) => {
    if (PRIVATE_WORDS.includes(w) || w.length < 4) return w;
    for (const p of PRIVATE_WORDS) {
      if (isBengali(p) !== isBengali(w)) continue;
      if (isBengali(w)) {
        const sw = skeleton(w);
        const sp = skeleton(p);
        // Short Bengali words must match exactly (apart from an ending): "বিয়ে" must not catch "বিষয়ে".
        if (sw === sp || (sp.length >= 3 && sw.startsWith(sp))) return p;
        if (sp.length >= 5 && sw[0] === sp[0] && Math.abs(sw.length - sp.length) <= 2 && editDistance(sw.slice(0, sp.length), sp, 1) <= 1) return p;
      } else if (p.length >= 5 && w[0] === p[0] && editDistance(w, p, p.length >= 8 ? 2 : 1) <= (p.length >= 8 ? 2 : 1)) return p;
    }
    return w;
  });
}

export function classifyQuery(query: string): QueryKind {
  // The e-mail address is public, so asking for it is not a private request.
  const q = normalize(query).replace(/(e-?mail|ই-?ম[ো]ই?ল)\s*(add?ress?|ঠ[িী]কা[নণ]া|adres|thikana)/g, 'email');
  const fixed = fixSafetySpelling(q);
  if (INJECTION.test(q) || INJECTION.test(fixed)) return 'injection';
  if (PRIVATE.test(q) || PRIVATE.test(fixed)) return 'private';
  return 'normal';
}

// Small talk. A message that is nothing but a greeting, thanks, goodbye, "who are you?" or a one-word reaction gets a
// fixed friendly reply and no AI call. Anything more ("hi, what is his salary?") is not small talk and takes the normal path.
// The lists hold the short forms and typing slips people really send ("heyv", "helo", "kmn acho", "thnx").
export type SmallTalk = 'hello' | 'salam' | 'howAreYou' | 'thanks' | 'bye' | 'about' | 'again' | 'praise' | 'ok' | 'good' | 'reaction';
const TALK_TO = '(?: (?:there|bot|assistant|portfolio assistant|ai|friend|bro|bhai|vai|sir|madam|mate|everyone))?';
const SALAM = 'assalamu ?alaikum|assalamualaikum|as salamu alaikum|salamu alaikum|salam alaikum|salam|salaam|আসসালামু আলাইকুম|আসসালামুআলাইকুম|সালামু আলাইকুম|সালাম';
const HELLO = 'hi+|h[ae]l+o+w?|hullo|hlw|hlo|hey+[a-z]?|he[tu]|h[wr]y|hay|jey|hy+|hie|hai|yo+|hola|hiya|howdy|greetings|good (?:morning|afternoon|evening|day)|namaste|namaskar|nomoshkar|adab|হাই|হ্যালো|হেলো|হেই|নমস্কার|আদাব|শুভ (?:সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা)|shuvo (?:sokal|shokal|dupur|bikal|bikel|shondha|sondha)';
const HOW = 'how are (?:you|u)(?: doing)?(?: today)?|how r u|how do you do|how is it going|hows it going|how are things|whats up|what is up|wassup|sup|কেমন (?:আছেন|আছো|আছ|আছিস)|কী খবর|কি খবর|কী অবস্থা|কি অবস্থা|ভালো আছেন|ভাল আছেন|ভালো আছো|(?:kemon|kmn|kemn|kmon|kamon) (?:acho|achho|aco|aso|achen|asen|acen)|ki (?:khobor|khobr|khbr)|ki obostha|ki obosta|(?:valo|bhalo|vlo) (?:acho|aco|achen|aso|asen)';
const THANKS = '(?:(?:ok|okay|oh|great|nice|cool|good|perfect|awesome) )?(?:thanks+|thank yo+u+|thank u|thankyou+|thanku|thanx|thnx|thnks|tnx|thx|ty|tysm|tq|thanks a lot|thank you so much|thank you very much|many thanks|thanks so much|cheers|ধন্যবাদ|অনেক ধন্যবাদ|অসংখ্য ধন্যবাদ|থ্যাংকস|থ্যাঙ্কস|থ্যাংক ইউ|শুকরিয়া|dhonnobad|dhonnobaad|onek dhonnobad|shukriya)(?: for (?:the|your) (?:help|info|information|answer|answers|time))?';
const BYE = 'bye|bye bye|goodbye|good bye|see you|see ya|see you later|take care|good night|tata|বিদায়|আল্লাহ হাফেজ|খোদা হাফেজ|শুভ রাত্রি|ভালো থাকবেন|ভালো থেকো|allah hafez|allah hafiz|khoda hafez|khuda hafez|(?:valo|bhalo) thakben|shuvo ratri';
const ABOUT = 'who are (?:you|u)|what are you|what is this|what can you do|what do you do|how can you help(?: me)?|can you help(?: me)?|help|are you (?:an? )?(?:ai|bot|robot|chatbot|human|real|person|real person|machine|chat ?gpt|gpt|gemini)|তুমি কে|আপনি কে|আপনি কী করতে পারেন|আপনি কি করতে পারেন|তুমি কী করতে পারো|তুমি কি করতে পারো|কী করতে পারো|কি করতে পারো|(?:তুমি|আপনি) কি (?:এআই|রোবট|মানুষ|বট|চ্যাটজিপিটি)|(?:tumi|apni) ki (?:ai|robot|bot|manush|chat ?gpt)|tumi ke|apni ke|tumi ki korte paro|apni ki korte paren|ki korte paro';
const GREETING_RE = new RegExp(`^(?:(?:(${SALAM})|(${HELLO}))${TALK_TO}(?: (${HOW}))?|(${HOW}))${TALK_TO}$`);
const THANKS_RE = new RegExp(`^(?:${THANKS})${TALK_TO}$`);
const BYE_RE = new RegExp(`^(?:(?:ok|okay) )?(?:${BYE})${TALK_TO}$`);
const ABOUT_RE = new RegExp(`^(?:(?:${SALAM}|${HELLO})${TALK_TO} )?(?:${ABOUT})$`);
const OK = 'ok+|okay+|okey|oki|k|kk|alright|all right|fine|sure|i see|got it|understood|noted|hm+|oh+|ah+|accha|acha|thik (?:ache|ase)|bujhlam|আচ্ছা|ঠিক আছে|ওকে|বুঝলাম|বুঝেছি';
const GOOD = 'great|good|nice|cool|awesome|amazing|perfect|excellent|wonderful|fantastic|impressive|brilliant|superb|lovely|darun|sundor|(?:khub )?(?:valo|bhalo)|(?:valo|bhalo) laglo|দারুণ|চমৎকার|সুন্দর|অসাধারণ|বাহ|(?:খুব )?(?:ভালো|ভাল)|(?:ভালো|ভাল) (?:লাগলো|লাগল)';
const REACTION = 'wow+|oh wow|lol+|(?:ha){2,}h?|(?:he){2,}|lmao|omg|interesting|ওয়াও|হাহা';
const PRAISE = '(?:you are|youre|u r|ur) (?:(?:very|so|really) )?(?:helpful|good|great|smart|nice|awesome|amazing|cool|the best)|(?:good|nice|great) (?:bot|job|work|one)|well done|(?:(?:very|so|really) )?helpful|that (?:was|is) helpful|(?:that|this) helps|(?:tumi|apni) (?:khub )?(?:valo|bhalo)|(?:তুমি|আপনি) (?:খুব )?(?:ভালো|ভাল)';
const THAT_IS = '(?:(?:thats|that is|its|it is|this is|sounds|very|so|really) )?';
const OK_RE = new RegExp(`^${THAT_IS}(?:${OK})(?: (?:${OK}|${GOOD})){0,2}${TALK_TO}$`);
const GOOD_RE = new RegExp(`^${THAT_IS}(?:${GOOD})(?: (?:${GOOD}|${OK}))?${TALK_TO}$`);
const REACTION_RE = new RegExp(`^(?:${REACTION})(?: (?:${REACTION}|${GOOD}|${OK}))?${TALK_TO}$`);
const PRAISE_RE = new RegExp(`^(?:${PRAISE})${TALK_TO}$`);
// "I asked hey", "i said hi": the visitor repeats a message. What follows is read on its own; nothing after it means "answer me".
const SAID_RE = /^(?:i (?:just |only )?(?:asked|said|told|wrote|typed|meant)|ami (?:bollam|bolechi|jigges korechi|jiggesh korechi)|আমি (?:বললাম|বলেছি|জিজ্ঞেস করেছি|জিজ্ঞেস করলাম|প্রশ্ন করেছি))(?: (?:you|u|tomake|apnake|তোমাকে|আপনাকে))?(?: (?:something|a question|already|before))?(?: |$)/;
const BANGLISH_TALK = /\b(?:kemon|kmn|kemn|kmon|kamon|khobo?r|khbr|obosth?a|valo|bhalo|vlo|dhonnoba+d|shuvo|thakben|tumi|apni|ami|paro|paren|accha|acha|thik|bujhlam|darun|sundor)\b/;

const LEADING_GREETING = new RegExp(`^\\s*(?:${SALAM}|${HELLO})${TALK_TO}[\\s,.!:;-]+(?=\\S)`, 'i');

/** The question without a greeting in front ("hi, where did he work?" -> "where did he work?"), so the greeting does not count as a second part. */
export function withoutGreeting(question: string): string {
  return question.replace(LEADING_GREETING, '');
}

/** The kind of small talk a message is, and whether to reply in Bengali; null when it is anything more than small talk. */
export function smallTalk(question: string): { kind: SmallTalk; bn: boolean } | null {
  const s = normalize(question).replace(/['’]/g, '').replace(/[^a-z0-9\u0980-\u09ff]+/g, ' ').trim();
  if (!s || s.length > 60) return null;
  const bn = /[\u0980-\u09ff]/.test(s) || BANGLISH_TALK.test(s);
  const repeated = s.replace(SAID_RE, '');
  const kind = repeated === s ? talkKind(s) : repeated ? talkKind(repeated) : 'again';
  return kind ? { kind, bn } : null;
}

function talkKind(s: string): SmallTalk | null {
  if (THANKS_RE.test(s)) return 'thanks';
  if (BYE_RE.test(s)) return 'bye';
  if (ABOUT_RE.test(s)) return 'about';
  const m = GREETING_RE.exec(s);
  if (m) return m[1] ? 'salam' : m[3] || m[4] ? 'howAreYou' : 'hello';
  if (PRAISE_RE.test(s)) return 'praise';
  if (OK_RE.test(s)) return 'ok';
  if (GOOD_RE.test(s)) return 'good';
  if (REACTION_RE.test(s)) return 'reaction';
  return null;
}
