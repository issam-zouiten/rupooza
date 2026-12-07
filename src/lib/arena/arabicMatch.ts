const TASHKEEL_AND_TATWEEL = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const PUNCTUATION = /[\u060C\u061B\u061F.,/#!$%^&*;:{}=\-_`~()'"«»[\]\\|?@+]/g;

export function normalizeArabic(input: string): string {
  return String(input || '')
    .normalize('NFKC')
    .replace(TASHKEEL_AND_TATWEEL, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(PUNCTUATION, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function stripDefiniteArticle(normalized: string): string {
  if (!normalized) return '';
  return normalized
    .split(' ')
    .map((word) => (word.length > 3 && word.startsWith('ال') ? word.slice(2) : word))
    .join(' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

export interface AnswerMatchResult {
  matched: boolean;
  matchedAlias?: string;
  distance: number;
}

/**
 * Normalizes Arabic & Latin text (tashkeel, أ/إ/آ->ا, ى->ي, ة->ه, optional ال, case-insensitive)
 * and accepts Levenshtein distance <= 1 when target length > 5.
 */
export function isAnswerMatch(userInput: string, acceptedAliases: string[]): AnswerMatchResult {
  const normUser = normalizeArabic(userInput);
  if (!normUser) {
    return { matched: false, distance: 999 };
  }
  const strippedUser = stripDefiniteArticle(normUser);

  let bestDistance = 999;

  for (const rawAlias of acceptedAliases) {
    const normAlias = normalizeArabic(rawAlias);
    if (!normAlias) continue;
    const strippedAlias = stripDefiniteArticle(normAlias);

    if (
      normUser === normAlias ||
      strippedUser === normAlias ||
      normUser === strippedAlias ||
      (strippedUser.length > 0 && strippedUser === strippedAlias)
    ) {
      return { matched: true, matchedAlias: rawAlias, distance: 0 };
    }

    if (normAlias.length > 5 && normUser.length >= 4) {
      const d1 = levenshtein(normUser, normAlias);
      const d2 = strippedAlias.length > 4 ? levenshtein(strippedUser, strippedAlias) : 99;
      const d = Math.min(d1, d2);
      if (d < bestDistance) bestDistance = d;
      if (d <= 1) {
        return { matched: true, matchedAlias: rawAlias, distance: d };
      }
    }
  }

  return { matched: false, distance: bestDistance };
}

const PROFANITY_STEMS = [
  'كلب',
  'حمار',
  'غبي',
  'تافه',
  'قذر',
  'لعن',
  'ابن ال',
  'زفت',
  'خرا',
  'شرموط',
  'منيوك',
  'قحبة',
  'عاهرة',
  'كس ام',
  'fuck',
  'shit',
  'bitch',
  'asshole',
];

export function containsArabicProfanity(text: string): boolean {
  const norm = normalizeArabic(text);
  const compact = norm.replace(/\s+/g, '');
  return PROFANITY_STEMS.some((stem) => {
    const nStem = normalizeArabic(stem);
    return norm.includes(nStem) || compact.includes(nStem.replace(/\s+/g, ''));
  });
}

export function sanitizeChatMessage(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
}
