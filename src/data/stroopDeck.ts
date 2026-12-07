export type StroopColorId = 'red' | 'cyan' | 'yellow' | 'green' | 'purple' | 'orange';
export type StroopRuleMode = 'ink' | 'word' | 'avoid';

export interface StroopColorSpec {
  id: StroopColorId;
  label: string;
  hex: string;
  textDark?: boolean;
}

export const STROOP_COLORS: StroopColorSpec[] = [
  { id: 'red', label: 'أحمر', hex: '#FF2A54' },
  { id: 'cyan', label: 'أزرق', hex: '#00E5FF', textDark: true },
  { id: 'yellow', label: 'أصفر', hex: '#FFE600', textDark: true },
  { id: 'green', label: 'أخضر', hex: '#00FF87', textDark: true },
  { id: 'purple', label: 'بنفسجي', hex: '#9D4EDD' },
  { id: 'orange', label: 'برتقالي', hex: '#FF8C00', textDark: true },
];

export interface StroopChallenge {
  id: string;
  tier: 'سهل' | 'متوسط' | 'صعب';
  wordId: StroopColorId;
  inkId: StroopColorId;
  mode: StroopRuleMode;
  limitMs: number;
}

const COLOR_IDS: StroopColorId[] = ['red', 'cyan', 'yellow', 'green', 'purple', 'orange'];

/**
 * Deterministic 100-item escalating Stroop deck across 6 colors and 3 rule traps:
 * - 35 'سهل' (ink color, 3400ms)
 * - 35 'متوسط' (word meaning / ink alternating, 2900ms)
 * - 30 'صعب' (word / ink / 'avoid' negation trap, 2400ms)
 */
export const STROOP_DECK: StroopChallenge[] = Array.from({ length: 100 }, (_, i) => {
  const wordIdx = (i * 7 + 1) % COLOR_IDS.length;
  let inkIdx = (i * 5 + 3) % COLOR_IDS.length;
  if (inkIdx === wordIdx) {
    inkIdx = (inkIdx + 1) % COLOR_IDS.length;
  }

  let tier: 'سهل' | 'متوسط' | 'صعب' = 'سهل';
  let mode: StroopRuleMode = 'ink';
  let limitMs = 3400;

  if (i >= 35 && i < 70) {
    tier = 'متوسط';
    mode = i % 2 === 0 ? 'word' : 'ink';
    limitMs = 2900;
  } else if (i >= 70) {
    tier = 'صعب';
    const mod = i % 3;
    mode = mod === 0 ? 'avoid' : mod === 1 ? 'word' : 'ink';
    limitMs = 2400;
  }

  return {
    id: `st-${String(i + 1).padStart(3, '0')}`,
    tier,
    wordId: COLOR_IDS[wordIdx],
    inkId: COLOR_IDS[inkIdx],
    mode,
    limitMs,
  };
});
