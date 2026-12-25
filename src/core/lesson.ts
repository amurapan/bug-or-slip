import { extractJsonObject } from './words.js';
import type { LessonContent, Rule } from './types.js';
import { getRuleFeatureIds } from './explain.js';

const NUMBER_WORD_REGEX =
  /\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/i;

const JUDGMENTAL_WORDS_REGEX = /\b(lazy|stupid|careless|bad at|dumb|sloppy)\b/i;
const HTML_TAG_REGEX = /<[^>]+>/;

export function validateLessonResponse(rawText: string): LessonContent | null {
  const obj = extractJsonObject(rawText);
  if (!obj) return null;
  const keys = Object.keys(obj).sort();
  if (keys.length !== 3 || keys[0] !== 'ask' || keys[1] !== 'idea' || keys[2] !== 'praise') {
    return null;
  }
  for (const k of keys) {
    const val = obj[k];
    if (typeof val !== 'string') return null;
    const trimmed = val.trim();
    if (!trimmed) return null;
    if (/\d/.test(trimmed)) return null;
    if (NUMBER_WORD_REGEX.test(trimmed)) return null;
    if (JUDGMENTAL_WORDS_REGEX.test(trimmed)) return null;
    if (HTML_TAG_REGEX.test(trimmed)) return null;
    const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
    if (wordCount > 45) return null;
  }
  return {
    praise: (obj.praise as string).trim(),
    idea: (obj.idea as string).trim(),
    ask: (obj.ask as string).trim(),
  };
}

const FALLBACK_LESSONS: Record<string, LessonContent> = {
  'small=flip': {
    praise: 'You worked carefully column by column and noticed which digit in each column was bigger.',
    idea: 'In subtraction, order matters: we always take the bottom amount away from the top amount, borrowing from the next column when needed.',
    ask: 'If you have a small pile on top and need to take away more, where can you trade to get extra ones?',
  },
  'small=zero': {
    praise: 'You kept every column lined up neatly from right to left.',
    idea: 'When the top digit is smaller, trading from the left column gives you enough to subtract instead of stopping at nothing.',
    ask: 'What happens to the top amount when you trade from the column to its left?',
  },
  'small=copyTop': {
    praise: 'You checked each column in order and kept track of the top digits.',
    idea: 'When the bottom amount is larger than the top, we cannot just keep the top digit—we need to trade from the next place value.',
    ask: 'How can we make the top digit bigger before taking the bottom digit away?',
  },
  'small=copyBottom': {
    praise: 'You followed a steady step-by-step habit across every column.',
    idea: 'Copying the bottom digit skips the subtraction; trading from the left lets us actually take the bottom amount away.',
    ask: 'Can we test what happens when we trade from the column on the left first?',
  },
  'zero=copyBottom': {
    praise: 'You handled each place value one column at a time.',
    idea: 'Starting with nothing on top means we must trade from the left before taking anything away, rather than keeping the bottom digit.',
    ask: 'If a box starts empty, can you take items out without borrowing from the next box first?',
  },
  'zero=zero': {
    praise: 'You worked neatly from right to left across the columns.',
    idea: 'Having nothing on top does not mean the answer stays empty—we trade from the next column to the left so we can subtract.',
    ask: 'Where can we borrow from when the top spot in a column is empty?',
  },
  'after=0': {
    praise: 'You remembered to trade so the smaller top digit had enough to subtract.',
    idea: 'Whenever we borrow for a column, the column that lent to us has less left over.',
    ask: 'After lending to the column on the right, what should happen to the column that gave it?',
  },
  'after=2': {
    praise: 'You remembered both to borrow and to adjust the neighboring column.',
    idea: 'Trading sends a single group to the right, so the lending column only goes down by a single step.',
    ask: 'When you move a single bundle to the right column, how many bundles did the left column give away?',
  },
  'owedZero=nineStop': {
    praise: 'You noticed that a zero changes when a column to the right borrows from it.',
    idea: 'A zero has nothing of its own to lend, so it has to borrow from its left neighbor first before passing help along.',
    ask: 'If the middle column has nothing to lend, who does it need to borrow from first?',
  },
  'owedZero=ignore': {
    praise: 'You knew how to borrow when the top digit was smaller.',
    idea: 'Even when the neighbor on the left is empty, that borrow still counts and must be passed further left.',
    ask: 'What should happen when you try to borrow from a column that has nothing in it?',
  },
  'blank=zero': {
    praise: 'You checked every column all the way to the left.',
    idea: 'When there is nothing below a top digit, nothing is being taken away, so the top digit stays (minus any borrow).',
    ask: 'If nothing is taken away from a column, what is left?',
  },
  'blank=ignoreOwed': {
    praise: 'You kept the remaining top digits intact when no bottom digit was present.',
    idea: 'Even without a bottom digit, if the right column borrowed from this column, we still need to reduce it.',
    ask: 'Did the column on the right borrow from this top digit earlier?',
  },
};

export function getFallbackLesson(rule: Rule): LessonContent {
  const features = getRuleFeatureIds(rule);
  if (features.length > 0 && FALLBACK_LESSONS[features[0]]) {
    return FALLBACK_LESSONS[features[0]];
  }
  return {
    praise: 'You worked carefully through each column from right to left.',
    idea: 'Let us check each column together to see when we need to trade from the neighbor on the left.',
    ask: 'In this column, is the top amount enough, or do we need to borrow first?',
  };
}
