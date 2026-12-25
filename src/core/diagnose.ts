import { isCorrectRule, solveRule } from './rules.js';
import type {
  BehaviorEntry,
  DiagnosisResult,
  LockedPrediction,
  NextQuestion,
  ProblemAnswer,
} from './types.js';

export const NO_SINGLE_RULE_MESSAGE =
  'No single rule in our library explains all of these answers. This may be a slip, or a rule we do not know.';

export const ALL_CORRECT_MESSAGE =
  'All answers are correct. There is no evidence of a systematic error.';

export interface ValidationError {
  index?: number;
  message: string;
}

export function validateProblems(problems: ProblemAnswer[]): ValidationError[] {
  const errors: ValidationError[] = [];
  if (problems.length < 1 || problems.length > 12) {
    errors.push({ message: 'Enter between 1 and 12 problems.' });
    return errors;
  }
  const seen = new Set<string>();
  for (let i = 0; i < problems.length; i++) {
    const { a, b, answer } = problems[i];
    if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(answer)) {
      errors.push({ index: i, message: `Problem ${i + 1}: all numbers must be whole integers.` });
      continue;
    }
    if (a < 0 || a > 999 || b < 0 || b > a) {
      errors.push({
        index: i,
        message: `Problem ${i + 1}: requires 0 <= bottom <= top <= 999.`,
      });
    }
    if (answer < 0 || answer > 999) {
      errors.push({
        index: i,
        message: `Problem ${i + 1}: child's answer must be between 0 and 999.`,
      });
    }
    const key = `${a}-${b}`;
    if (seen.has(key)) {
      errors.push({
        index: i,
        message: `Problem ${i + 1}: duplicate problem ${a} − ${b}.`,
      });
    }
    seen.add(key);
  }
  return errors;
}

/**
 * Deterministic pool of subtraction problems covering 2-digit, 3-digit,
 * zeros on top, borrow-across-zero, and blank bottom columns.
 */
function buildQuestionPool(): Array<[number, number]> {
  const pool: Array<[number, number]> = [
    [52, 38],
    [50, 38],
    [42, 17],
    [61, 29],
    [70, 24],
    [83, 47],
    [91, 56],
    [40, 16],
    [64, 28],
    [73, 45],
    [102, 47],
    [203, 58],
    [304, 128],
    [400, 156],
    [502, 247],
    [605, 38],
    [704, 256],
    [340, 18],
    [463, 127],
    [520, 47],
    [801, 459],
    [910, 64],
  ];
  const seen = new Set(pool.map(([a, b]) => `${a}-${b}`));
  let seed = 7;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 450; i++) {
    const a = 20 + Math.floor(rnd() * 960);
    const b = 10 + Math.floor(rnd() * (a - 10));
    const k = `${a}-${b}`;
    if (!seen.has(k)) {
      seen.add(k);
      pool.push([a, b]);
    }
  }
  return pool;
}

export const QUESTION_POOL: Array<[number, number]> = buildQuestionPool();

export function filterBehaviors(
  behaviors: BehaviorEntry[],
  problems: ProblemAnswer[]
): BehaviorEntry[] {
  return behaviors.filter((entry) =>
    problems.every((p) => solveRule(entry.rule, p.a, p.b) === p.answer)
  );
}

export function computeEntropyForPair(
  candidates: BehaviorEntry[],
  a: number,
  b: number
): { entropy: number; outcomes: NextQuestion['outcomes'] } {
  const groups = new Map<number, string[]>();
  for (const c of candidates) {
    const v = solveRule(c.rule, a, b);
    const arr = groups.get(v);
    if (arr) arr.push(c.id);
    else groups.set(v, [c.id]);
  }
  let entropy = 0;
  const outcomes: NextQuestion['outcomes'] = [];
  for (const [answer, behaviorIds] of groups.entries()) {
    const p = behaviorIds.length / candidates.length;
    entropy -= p * Math.log2(p);
    outcomes.push({ answer, count: behaviorIds.length, behaviorIds });
  }
  outcomes.sort((x, y) => y.count - x.count || x.answer - y.answer);
  return { entropy, outcomes };
}

export function selectNextQuestion(
  candidates: BehaviorEntry[],
  usedKeys: Set<string>,
  pool: Array<[number, number]> = QUESTION_POOL
): NextQuestion | null {
  if (candidates.length <= 1) return null;

  let best: NextQuestion | null = null;
  let bestScore = -1;

  for (const [a, b] of pool) {
    if (usedKeys.has(`${a}-${b}`)) continue;
    const { entropy, outcomes } = computeEntropyForPair(candidates, a, b);
    // Prefer higher entropy; on tie (within 1e-9), prefer smaller numbers
    if (
      entropy > bestScore + 1e-9 ||
      (Math.abs(entropy - bestScore) <= 1e-9 &&
        best !== null &&
        (a < best.a || (a === best.a && b < best.b)))
    ) {
      bestScore = entropy;
      best = { a, b, entropy, outcomes };
    }
  }

  // Fallback exhaustive search if pool didn't separate distinct behaviors
  if (!best || best.entropy <= 1e-9) {
    for (let a = 10; a <= 999; a++) {
      for (let b = 1; b <= a; b++) {
        if (usedKeys.has(`${a}-${b}`)) continue;
        const { entropy, outcomes } = computeEntropyForPair(candidates, a, b);
        if (entropy > 1e-9) {
          return { a, b, entropy, outcomes };
        }
      }
    }
  }

  return best;
}

export function selectVerificationQuestion(
  behavior: BehaviorEntry,
  usedKeys: Set<string>,
  pool: Array<[number, number]> = QUESTION_POOL
): LockedPrediction | null {
  // Prefer smaller numbers where the rule makes an error
  const sortedPool = [...pool].sort((p1, p2) => p1[0] - p2[0] || p1[1] - p2[1]);
  for (const [a, b] of sortedPool) {
    if (usedKeys.has(`${a}-${b}`)) continue;
    const predicted = solveRule(behavior.rule, a, b);
    const correct = a - b;
    if (predicted !== correct) {
      return { a, b, predicted, correct };
    }
  }
  for (let a = 10; a <= 999; a++) {
    for (let b = 1; b <= a; b++) {
      if (usedKeys.has(`${a}-${b}`)) continue;
      const predicted = solveRule(behavior.rule, a, b);
      const correct = a - b;
      if (predicted !== correct) {
        return { a, b, predicted, correct };
      }
    }
  }
  return null;
}

export function diagnose(
  behaviors: BehaviorEntry[],
  problems: ProblemAnswer[],
  lockedPrediction?: LockedPrediction | null
): DiagnosisResult {
  const wrongCount = problems.filter((p) => p.answer !== p.a - p.b).length;
  const historyCounts: number[] = [behaviors.length];
  let running = behaviors;
  for (const p of problems) {
    running = running.filter((entry) => solveRule(entry.rule, p.a, p.b) === p.answer);
    historyCounts.push(running.length);
  }

  const usedKeys = new Set(problems.map((p) => `${p.a}-${p.b}`));

  if (wrongCount === 0) {
    return {
      status: 'ALL_CORRECT',
      totalBehaviors: behaviors.length,
      candidates: running,
      historyCounts,
      nextQuestion: null,
      lockedPrediction: null,
      matchedRule: null,
      wrongCount: 0,
      message: ALL_CORRECT_MESSAGE,
    };
  }

  if (running.length === 0) {
    return {
      status: 'NO_SINGLE_RULE',
      totalBehaviors: behaviors.length,
      candidates: [],
      historyCounts,
      nextQuestion: null,
      lockedPrediction: null,
      matchedRule: null,
      wrongCount,
      message: NO_SINGLE_RULE_MESSAGE,
    };
  }

  if (running.length === 1) {
    const matched = running[0];
    if (isCorrectRule(matched.rule)) {
      return {
        status: 'ALL_CORRECT',
        totalBehaviors: behaviors.length,
        candidates: running,
        historyCounts,
        nextQuestion: null,
        lockedPrediction: null,
        matchedRule: null,
        wrongCount,
        message: ALL_CORRECT_MESSAGE,
      };
    }

    const predictionMatched =
      lockedPrediction != null &&
      problems.some(
        (p) =>
          p.a === lockedPrediction.a &&
          p.b === lockedPrediction.b &&
          p.answer === lockedPrediction.predicted
      );

    if (predictionMatched && wrongCount >= 2) {
      return {
        status: 'CONFIRMED',
        totalBehaviors: behaviors.length,
        candidates: running,
        historyCounts,
        nextQuestion: null,
        lockedPrediction,
        matchedRule: matched,
        wrongCount,
        message: 'Confirmed: the child followed the predicted rule on a new problem.',
      };
    }

    const verification = selectVerificationQuestion(matched, usedKeys);
    return {
      status: 'CANDIDATE',
      totalBehaviors: behaviors.length,
      candidates: running,
      historyCounts,
      nextQuestion: null,
      lockedPrediction: verification,
      matchedRule: matched,
      wrongCount,
      message:
        'One candidate rule remains. Test this locked prediction to confirm or refute it.',
    };
  }

  const nextQ = selectNextQuestion(running, usedKeys);
  return {
    status: 'NEED_MORE',
    totalBehaviors: behaviors.length,
    candidates: running,
    historyCounts,
    nextQuestion: nextQ,
    lockedPrediction: null,
    matchedRule: null,
    wrongCount,
    message: `${running.length} rules still explain every answer so far.`,
  };
}
