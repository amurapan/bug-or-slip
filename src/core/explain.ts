import { QUESTION_POOL } from './diagnose.js';
import { solveRule, traceSolve } from './rules.js';
import type { BehaviorEntry, ColumnStep, ProblemAnswer, Rule } from './types.js';

const FEATURE_DESCRIPTIONS: Record<string, string> = {
  'small=flip': 'When the top digit is smaller than the bottom digit, subtracts top from bottom instead of borrowing.',
  'small=zero': 'When the top digit is smaller than the bottom digit, writes 0 instead of borrowing.',
  'small=copyTop': 'When the top digit is smaller than the bottom digit, copies the top digit instead of borrowing.',
  'small=copyBottom': 'When the top digit is smaller than the bottom digit, copies the bottom digit instead of borrowing.',
  'zero=copyBottom': 'When subtracting from 0 (with no borrow owed), copies the bottom digit instead of borrowing.',
  'zero=zero': 'When subtracting from 0 (with no borrow owed), writes 0 instead of borrowing.',
  'after=0': 'Borrows 10 for the current column, but forgets to reduce the next column to the left.',
  'after=2': 'Borrows 10 for the current column, but subtracts 2 from the next column instead of 1.',
  'owedZero=nineStop': 'When a borrow reaches a 0, turns it into 9 and stops without borrowing from the left.',
  'owedZero=ignore': 'When a borrow reaches a 0, ignores the owed borrow.',
  'blank=zero': 'When there is no bottom digit in a column, writes 0.',
  'blank=ignoreOwed': 'When there is no bottom digit in a column, ignores any owed borrow and copies the top digit.',
};

const SHORT_LABELS: Record<string, string> = {
  'small=flip': 'Smaller-from-larger ("flip")',
  'small=zero': 'Zero when top is smaller',
  'small=copyTop': 'Copy top when top is smaller',
  'small=copyBottom': 'Copy bottom when top is smaller',
  'zero=copyBottom': '0 minus digit = bottom digit',
  'zero=zero': '0 minus digit = 0',
  'after=0': 'Borrows 10, does not reduce left',
  'after=2': 'Borrows 10, reduces left by 2',
  'owedZero=nineStop': '0 becomes 9 without borrowing left',
  'owedZero=ignore': 'Ignores borrow owed to 0',
  'blank=zero': 'Writes 0 for blank bottom column',
  'blank=ignoreOwed': 'Ignores owed borrow on blank column',
};

export function getRuleFeatureIds(r: Rule): string[] {
  const ids: string[] = [];
  if (r.small !== 'borrow') ids.push(`small=${r.small}`);
  if (r.zero !== 'asSmall') ids.push(`zero=${r.zero}`);
  if (r.after !== 1) ids.push(`after=${r.after}`);
  if (r.owedZero !== 'correct') ids.push(`owedZero=${r.owedZero}`);
  if (r.blank !== 'correct') ids.push(`blank=${r.blank}`);
  return ids;
}

export function describeRuleShort(r: Rule): string {
  const ids = getRuleFeatureIds(r);
  if (ids.length === 0) return 'Standard subtraction (no bug)';
  return ids.map((id) => SHORT_LABELS[id] ?? id).join(' + ');
}

export function describeRulePlain(r: Rule): string[] {
  const ids = getRuleFeatureIds(r);
  if (ids.length === 0) {
    return ['Follows standard column subtraction in every column.'];
  }
  return ids.map((id) => FEATURE_DESCRIPTIONS[id] ?? id);
}

export interface AnswerComparisonRow {
  a: number;
  b: number;
  childAnswer: number;
  ruleAnswer: number;
  correctAnswer: number;
  columns: ColumnStep[];
}

export function buildComparisonTable(
  r: Rule,
  problems: ProblemAnswer[]
): AnswerComparisonRow[] {
  return problems.map((p) => ({
    a: p.a,
    b: p.b,
    childAnswer: p.answer,
    ruleAnswer: solveRule(r, p.a, p.b),
    correctAnswer: p.a - p.b,
    columns: traceSolve(r, p.a, p.b),
  }));
}

export function getPracticeProblems(
  r: Rule,
  usedProblems: ProblemAnswer[],
  count = 3
): Array<{ a: number; b: number; ruleAnswer: number; correctAnswer: number }> {
  const used = new Set(usedProblems.map((p) => `${p.a}-${p.b}`));
  const result: Array<{ a: number; b: number; ruleAnswer: number; correctAnswer: number }> = [];
  const sortedPool = [...QUESTION_POOL].sort((p1, p2) => p1[0] - p2[0] || p1[1] - p2[1]);

  for (const [a, b] of sortedPool) {
    if (used.has(`${a}-${b}`)) continue;
    const ruleAnswer = solveRule(r, a, b);
    const correctAnswer = a - b;
    if (ruleAnswer !== correctAnswer) {
      result.push({ a, b, ruleAnswer, correctAnswer });
      if (result.length >= count) return result;
    }
  }
  return result;
}

export function formatTeacherNote(
  entry: BehaviorEntry,
  problems: ProblemAnswer[],
  practice: Array<{ a: number; b: number; ruleAnswer: number; correctAnswer: number }>
): string {
  const lines: string[] = [];
  lines.push(`Bug or Slip — Diagnosis Note`);
  lines.push(`Rule: ${describeRuleShort(entry.rule)} [${entry.id}]`);
  lines.push('');
  lines.push('What the rule does:');
  for (const d of describeRulePlain(entry.rule)) {
    lines.push(`- ${d}`);
  }
  lines.push('');
  lines.push('Checked work:');
  for (const p of problems) {
    lines.push(`- ${p.a} − ${p.b} = ${p.answer} (correct: ${p.a - p.b})`);
  }
  if (practice.length > 0) {
    lines.push('');
    lines.push('Practice problems targeting this step:');
    for (const pr of practice) {
      lines.push(`- ${pr.a} − ${pr.b} (rule predicts ${pr.ruleAnswer}, correct is ${pr.correctAnswer})`);
    }
  }
  return lines.join('\n');
}
