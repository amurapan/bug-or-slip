import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BEHAVIORS } from '../src/core/behaviors';
import { diagnose } from '../src/core/diagnose';
import { solveRule } from '../src/core/rules';
import type { BehaviorEntry, LockedPrediction, ProblemAnswer } from '../src/core/types';

const CODE_VERSION = execSync('git rev-parse --short HEAD').toString().trim();
const DATE = new Date().toISOString();
const START_PROBLEMS: Array<[number, number]> = [
  [52, 38],
  [463, 127],
  [314, 28],
  [704, 256],
  [340, 18],
];

function makeRng(seedInput: number) {
  let seed = seedInput;
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
}

function runSession(answerFn: (a: number, b: number) => number, maxSteps = 7) {
  const problems: ProblemAnswer[] = START_PROBLEMS.map(([a, b]) => ({
    a,
    b,
    answer: answerFn(a, b),
  }));
  let locked: LockedPrediction | null = null;
  let extraQuestions = 0;
  let initialCandidates = 0;

  for (let step = 0; step <= maxSteps; step++) {
    const res = diagnose(BEHAVIORS, problems, locked);
    if (step === 0) initialCandidates = res.candidates.length;

    if (
      res.status === 'ALL_CORRECT' ||
      res.status === 'NO_SINGLE_RULE' ||
      res.status === 'CONFIRMED'
    ) {
      return {
        status: res.status,
        matchedRuleId: res.matchedRule?.id ?? null,
        extraQuestions,
        initialCandidates,
        totalProblems: problems.length,
      };
    }

    if (res.status === 'CANDIDATE' && res.lockedPrediction) {
      locked = res.lockedPrediction;
      const ans = answerFn(locked.a, locked.b);
      problems.push({ a: locked.a, b: locked.b, answer: ans });
      extraQuestions++;
      continue;
    }

    if (res.status === 'NEED_MORE' && res.nextQuestion) {
      const nq = res.nextQuestion;
      problems.push({ a: nq.a, b: nq.b, answer: answerFn(nq.a, nq.b) });
      extraQuestions++;
      continue;
    }

    break;
  }

  return {
    status: 'MAX_STEPS',
    matchedRuleId: null,
    extraQuestions,
    initialCandidates,
    totalProblems: problems.length,
  };
}

function runEvalA() {
  const targets = BEHAVIORS.filter((b) => b.deviations >= 1 && b.deviations <= 3);
  const cases = targets.map((target: BehaviorEntry) => {
    const out = runSession((a, b) => solveRule(target.rule, a, b));
    const correct = out.status === 'CONFIRMED' && out.matchedRuleId === target.id;
    return {
      targetId: target.id,
      deviations: target.deviations,
      correct,
      ...out,
    };
  });

  const errors = cases.filter((c) => !c.correct);
  const byDev = [1, 2, 3].map((d) => {
    const sub = cases.filter((c) => c.deviations === d);
    return {
      deviations: d,
      total: sub.length,
      confirmedRight: sub.filter((c) => c.correct).length,
      wrong: sub.filter((c) => !c.correct).length,
      meanExtraQuestions: Number(
        (sub.reduce((s, c) => s + c.extraQuestions, 0) / sub.length).toFixed(2)
      ),
      maxExtraQuestions: Math.max(...sub.map((c) => c.extraQuestions)),
      meanInitialCandidates: Number(
        (sub.reduce((s, c) => s + c.initialCandidates, 0) / sub.length).toFixed(2)
      ),
    };
  });

  return {
    eval: 'A_known_in_library_rules',
    date: DATE,
    seed: null,
    codeVersion: CODE_VERSION,
    limitation: 'Tests only rules inside our 5-feature library (1 to 3 deviations).',
    totalCases: cases.length,
    confirmedRight: cases.filter((c) => c.correct).length,
    maxExtraQuestions: Math.max(...cases.map((c) => c.extraQuestions)),
    byDeviation: byDev,
    errors,
  };
}

function runEvalB() {
  const seeds = [7, 42, 2026];
  const probabilities = [0.3, 0.6];
  const perCell = 300;
  const slipOffsets = [-10, -1, 1, 10, 2, -2, 100];

  const runs: Array<Record<string, unknown>> = [];
  let totalCases = 0;
  let totalFalseConfirmed = 0;

  for (const seed of seeds) {
    const rng = makeRng(seed);
    for (const p of probabilities) {
      const counts: Record<string, number> = {};
      const falseDiagnoses: Array<Record<string, unknown>> = [];

      for (let i = 0; i < perCell; i++) {
        const out = runSession((a, b) => {
          let v = a - b;
          if (rng() < p) {
            const delta = slipOffsets[Math.floor(rng() * slipOffsets.length)];
            v = Math.min(999, Math.max(0, Math.abs(v + delta)));
          }
          return v;
        });
        counts[out.status] = (counts[out.status] ?? 0) + 1;
        if (out.status === 'CONFIRMED') {
          totalFalseConfirmed++;
          falseDiagnoses.push({ index: i, ...out });
        }
        totalCases++;
      }

      runs.push({
        seed,
        slipProbability: p,
        cases: perCell,
        outcomes: counts,
        falseConfirmed: falseDiagnoses.length,
        errors: falseDiagnoses,
      });
    }
  }

  return {
    eval: 'B_random_slips',
    date: DATE,
    seeds,
    codeVersion: CODE_VERSION,
    totalCases,
    totalFalseConfirmed,
    runs,
  };
}

// Written BEFORE running against the engine: 10 out-of-library subtraction bugs
const OUT_OF_LIBRARY_RULES: Array<{
  id: string;
  description: string;
  fn: (a: number, b: number) => number;
}> = [
  {
    id: 'add_instead_of_subtract',
    description: 'Adds digits mod 10 column by column instead of subtracting.',
    fn: (a, b) => {
      let A = a, B = b, m = 1, s = 0;
      while (A > 0) {
        const t = A % 10;
        const y = B % 10;
        s += ((t + y) % 10) * m;
        m *= 10;
        A = Math.floor(A / 10);
        B = Math.floor(B / 10);
      }
      return s;
    },
  },
  {
    id: 'always_off_by_one_plus',
    description: 'Subtracts correctly, then adds 1 to the final answer.',
    fn: (a, b) => Math.min(999, a - b + 1),
  },
  {
    id: 'always_borrow_even_when_larger',
    description: 'Always borrows 10 and reduces next column by 1 even when top >= bottom.',
    fn: (a, b) => {
      let A = a, B = b, o = 0, m = 1, s = 0;
      while (A > 0) {
        const t = A % 10;
        const y = B % 10;
        const d = (t - o + 10 - y) % 10;
        s += d * m;
        o = 1;
        m *= 10;
        A = Math.floor(A / 10);
        B = Math.floor(B / 10);
      }
      return s;
    },
  },
  {
    id: 'borrow_from_two_columns_left',
    description: 'When top < bottom, adds 10 and reduces column i+2 instead of i+1.',
    fn: (a, b) => {
      const digitsA = [a % 10, Math.floor(a / 10) % 10, Math.floor(a / 100) % 10];
      const digitsB = [b % 10, Math.floor(b / 10) % 10, Math.floor(b / 100) % 10];
      const out = [0, 0, 0];
      for (let i = 0; i < 3; i++) {
        if (digitsA[i] < digitsB[i]) {
          out[i] = digitsA[i] + 10 - digitsB[i];
          if (i + 2 < 3 && digitsA[i + 2] > 0) digitsA[i + 2] -= 1;
        } else {
          out[i] = digitsA[i] - digitsB[i];
        }
      }
      return out[0] + out[1] * 10 + out[2] * 100;
    },
  },
  {
    id: 'zero_top_always_nine',
    description: 'Whenever top digit is 0, writes 9 regardless of bottom digit.',
    fn: (a, b) => {
      let A = a, B = b, m = 1, s = 0;
      while (A > 0) {
        const t = A % 10;
        const y = B % 10;
        const d = t === 0 ? 9 : Math.max(0, t - y);
        s += d * m;
        m *= 10;
        A = Math.floor(A / 10);
        B = Math.floor(B / 10);
      }
      return s;
    },
  },
  {
    id: 'flip_and_still_borrow',
    description: 'When top < bottom, flips |t - y| AND still subtracts 1 from the next column.',
    fn: (a, b) => {
      let A = a, B = b, o = 0, m = 1, s = 0;
      while (A > 0) {
        const t = A % 10;
        const y = B % 10;
        const x = t - o;
        if (x < y) {
          s += Math.min(9, y - x) * m;
          o = 1;
        } else {
          s += (x - y) * m;
          o = 0;
        }
        m *= 10;
        A = Math.floor(A / 10);
        B = Math.floor(B / 10);
      }
      return s;
    },
  },
  {
    id: 'round_diff_to_ten',
    description: 'Computes a - b and rounds down to nearest multiple of 10.',
    fn: (a, b) => Math.floor((a - b) / 10) * 10,
  },
  {
    id: 'borrow_sets_next_to_zero',
    description: 'When top < bottom, adds 10 and sets the next top digit to 0.',
    fn: (a, b) => {
      const digitsA = [a % 10, Math.floor(a / 10) % 10, Math.floor(a / 100) % 10];
      const digitsB = [b % 10, Math.floor(b / 10) % 10, Math.floor(b / 100) % 10];
      const len = a >= 100 ? 3 : a >= 10 ? 2 : 1;
      const out = [0, 0, 0];
      for (let i = 0; i < len; i++) {
        if (digitsA[i] < digitsB[i]) {
          out[i] = digitsA[i] + 10 - digitsB[i];
          if (i + 1 < len) digitsA[i + 1] = 0;
        } else {
          out[i] = digitsA[i] - digitsB[i];
        }
      }
      return out[0] + out[1] * 10 + out[2] * 100;
    },
  },
  {
    id: 'ones_always_flipped_tens_borrowed',
    description: 'Flips in the ones column, but borrows normally in tens/hundreds.',
    fn: (a, b) => {
      let A = a, B = b, o = 0, m = 1, s = 0, col = 0;
      while (A > 0) {
        const t = A % 10;
        const y = B % 10;
        const x = t - o;
        if (x < y) {
          if (col === 0) {
            s += (y - x) * m;
            o = 0;
          } else {
            s += (x + 10 - y) * m;
            o = 1;
          }
        } else {
          s += (x - y) * m;
          o = 0;
        }
        col++;
        m *= 10;
        A = Math.floor(A / 10);
        B = Math.floor(B / 10);
      }
      return s;
    },
  },
  {
    id: 'carry_borrow_right_not_left',
    description: 'When top < bottom in a column, reduces the ones digit by 1 instead of the tens.',
    fn: (a, b) => {
      const diff = a - b;
      return diff >= 10 ? diff - 1 : diff;
    },
  },
];

function runEvalC() {
  const cases = OUT_OF_LIBRARY_RULES.map((rule) => {
    const out = runSession(rule.fn);
    return {
      id: rule.id,
      description: rule.description,
      expectedStatus: 'NO_SINGLE_RULE',
      actualStatus: out.status,
      isCorrectRejection: out.status === 'NO_SINGLE_RULE',
      isFalseConfirmed: out.status === 'CONFIRMED',
      matchedRuleId: out.matchedRuleId,
      extraQuestions: out.extraQuestions,
    };
  });

  const falseConfirmedCount = cases.filter((c) => c.isFalseConfirmed).length;
  return {
    eval: 'C_out_of_library_rules',
    date: DATE,
    seed: null,
    codeVersion: CODE_VERSION,
    totalCases: cases.length,
    rejectedCount: cases.filter((c) => c.isCorrectRejection).length,
    falseConfirmedCount,
    falseConfirmedRate: Number((falseConfirmedCount / cases.length).toFixed(3)),
    cases,
  };
}

function main() {
  const outDir = resolve(process.cwd(), 'eval/results');
  mkdirSync(outDir, { recursive: true });

  const a = runEvalA();
  writeFileSync(resolve(outDir, 'eval-a.json'), JSON.stringify(a, null, 2) + '\n');
  console.log('Eval A:', a.confirmedRight, '/', a.totalCases, 'maxExtra:', a.maxExtraQuestions);

  const b = runEvalB();
  writeFileSync(resolve(outDir, 'eval-b.json'), JSON.stringify(b, null, 2) + '\n');
  console.log('Eval B:', b.totalCases, 'cases, falseConfirmed:', b.totalFalseConfirmed);

  const c = runEvalC();
  writeFileSync(resolve(outDir, 'eval-c.json'), JSON.stringify(c, null, 2) + '\n');
  console.log(
    'Eval C:',
    c.rejectedCount,
    '/',
    c.totalCases,
    'rejected, falseConfirmed:',
    c.falseConfirmedCount
  );
}

main();
