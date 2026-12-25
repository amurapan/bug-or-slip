import { getRuleFeatureIds } from './explain.js';
import type { BehaviorEntry, BeliefId, WordsComparison } from './types.js';

export const VALID_BELIEF_IDS: readonly BeliefId[] = [
  'small=flip',
  'small=zero',
  'small=copyTop',
  'small=copyBottom',
  'zero=copyBottom',
  'zero=zero',
  'after=0',
  'after=2',
  'owedZero=nineStop',
  'owedZero=ignore',
  'blank=zero',
  'blank=ignoreOwed',
  'correct',
  'none',
] as const;

export const BELIEF_LABELS: Record<BeliefId, string> = {
  'small=flip': 'Always subtract smaller digit from larger digit',
  'small=zero': 'Write 0 when top digit is smaller',
  'small=copyTop': 'Copy top digit when top digit is smaller',
  'small=copyBottom': 'Copy bottom digit when top digit is smaller',
  'zero=copyBottom': 'Zero minus a digit equals that digit',
  'zero=zero': 'Zero minus a digit equals zero',
  'after=0': 'Borrow 10 without reducing the next column',
  'after=2': 'Borrow 10 and reduce the next column by 2',
  'owedZero=nineStop': 'Turn 0 into 9 without borrowing from the left',
  'owedZero=ignore': 'Ignore borrow owed to a 0',
  'blank=zero': 'Write 0 when there is no bottom digit',
  'blank=ignoreOwed': 'Ignore owed borrow when there is no bottom digit',
  correct: 'Describes standard borrowing',
  none: 'No clear subtraction procedure stated',
};

export function extractJsonObject(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  const slice = trimmed.slice(start, end + 1);
  try {
    const parsed: unknown = JSON.parse(slice);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseBeliefResponse(rawText: string): BeliefId | null {
  const obj = extractJsonObject(rawText);
  if (!obj) return null;
  const keys = Object.keys(obj);
  if (keys.length !== 1 || keys[0] !== 'belief') return null;
  const val = obj.belief;
  if (typeof val !== 'string') return null;
  if ((VALID_BELIEF_IDS as readonly string[]).includes(val)) {
    return val as BeliefId;
  }
  return null;
}

/**
 * Words NEVER filter or change the candidate set.
 * Code only compares the classified belief against the mathematical diagnosis.
 */
export function compareWordsToWork(
  belief: BeliefId | null,
  matchedRule: BehaviorEntry | null,
  candidates: BehaviorEntry[],
  wrongCount: number
): WordsComparison {
  if (!belief || belief === 'none') {
    return 'Not enough to compare';
  }
  if (matchedRule) {
    const features = getRuleFeatureIds(matchedRule.rule);
    if (belief === 'correct') {
      return wrongCount === 0 ? 'Words match the work' : 'Words and work disagree';
    }
    return features.includes(belief) ? 'Words match the work' : 'Words and work disagree';
  }
  if (wrongCount === 0) {
    return belief === 'correct' ? 'Words match the work' : 'Words and work disagree';
  }
  if (candidates.length === 0) {
    return 'Not enough to compare';
  }
  // Multiple candidates remain: check if ANY surviving candidate has this belief (or none do)
  if (belief === 'correct') {
    return 'Words and work disagree';
  }
  const anyMatches = candidates.some((c) => getRuleFeatureIds(c.rule).includes(belief));
  return anyMatches ? 'Not enough to compare' : 'Words and work disagree';
}
