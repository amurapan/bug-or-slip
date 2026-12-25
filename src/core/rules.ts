import type {
  AfterRule,
  BlankRule,
  ColumnStep,
  OwedZeroRule,
  Rule,
  SmallRule,
  ZeroRule,
} from './types.js';

export const SMALL_VALUES: readonly SmallRule[] = [
  'borrow',
  'flip',
  'zero',
  'copyTop',
  'copyBottom',
];
export const ZERO_VALUES: readonly ZeroRule[] = ['asSmall', 'copyBottom', 'zero'];
export const AFTER_VALUES: readonly AfterRule[] = [1, 0, 2];
export const OWED_ZERO_VALUES: readonly OwedZeroRule[] = ['correct', 'nineStop', 'ignore'];
export const BLANK_VALUES: readonly BlankRule[] = ['correct', 'zero', 'ignoreOwed'];

export const DEFAULT_RULE: Rule = {
  small: 'borrow',
  zero: 'asSmall',
  after: 1,
  owedZero: 'correct',
  blank: 'correct',
};

export function generateAllRules(): Rule[] {
  const rules: Rule[] = [];
  for (const small of SMALL_VALUES) {
    for (const zero of ZERO_VALUES) {
      for (const after of AFTER_VALUES) {
        for (const owedZero of OWED_ZERO_VALUES) {
          for (const blank of BLANK_VALUES) {
            rules.push({ small, zero, after, owedZero, blank });
          }
        }
      }
    }
  }
  return rules;
}

export function countDeviations(r: Rule): number {
  let d = 0;
  if (r.small !== DEFAULT_RULE.small) d++;
  if (r.zero !== DEFAULT_RULE.zero) d++;
  if (r.after !== DEFAULT_RULE.after) d++;
  if (r.owedZero !== DEFAULT_RULE.owedZero) d++;
  if (r.blank !== DEFAULT_RULE.blank) d++;
  return d;
}

export function ruleId(r: Rule): string {
  const parts: string[] = [];
  if (r.small !== DEFAULT_RULE.small) parts.push(`small=${r.small}`);
  if (r.zero !== DEFAULT_RULE.zero) parts.push(`zero=${r.zero}`);
  if (r.after !== DEFAULT_RULE.after) parts.push(`after=${r.after}`);
  if (r.owedZero !== DEFAULT_RULE.owedZero) parts.push(`owedZero=${r.owedZero}`);
  if (r.blank !== DEFAULT_RULE.blank) parts.push(`blank=${r.blank}`);
  return parts.length === 0 ? 'correct' : parts.join('+');
}

export function isCorrectRule(r: Rule): boolean {
  return countDeviations(r) === 0;
}

/**
 * Single column step from right to left.
 * Matches reference/engine.mjs exactly.
 */
export function stepColumn(
  r: Rule,
  t: number,
  b: number | null,
  o: number
): [number, number] {
  if (b === null) {
    if (r.blank === 'zero') return [0, 0];
    if (r.blank === 'ignoreOwed') return [t, 0];
  }
  const y = b ?? 0;
  let owed = o;
  if (t === 0 && owed > 0) {
    if (r.owedZero === 'nineStop') return [Math.max(0, 9 - y), 0];
    if (r.owedZero === 'ignore') owed = 0;
  }
  if (t === 0 && y > 0 && owed === 0 && r.zero !== 'asSmall') {
    return [r.zero === 'zero' ? 0 : y, 0];
  }
  const x = t - owed;
  if (x >= y) return [x - y, 0];
  if (b === null && x < 0 && r.small !== 'borrow') return [0, 0];
  switch (r.small) {
    case 'borrow':
      return [Math.max(0, x + 10 - y), r.after];
    case 'flip':
      return [y - x > 9 ? 9 : y - x, 0];
    case 'zero':
      return [0, 0];
    case 'copyTop':
      return [Math.max(0, x), 0];
    default:
      return [y, 0];
  }
}

export function solveRule(r: Rule, a: number, b: number): number {
  let o = 0;
  let m = 1;
  let s = 0;
  let A = a;
  let B = b;
  while (A > 0) {
    const t = A % 10;
    const y = B > 0 ? B % 10 : null;
    const [d, n] = stepColumn(r, t, y, o);
    s += d * m;
    o = n;
    m *= 10;
    A = (A - t) / 10;
    B = Math.floor(B / 10);
  }
  return s;
}

const PLACE_LABELS: Record<number, string> = {
  1: 'Ones',
  10: 'Tens',
  100: 'Hundreds',
};

export function traceSolve(r: Rule, a: number, b: number): ColumnStep[] {
  const steps: ColumnStep[] = [];
  let o = 0;
  let co = 0;
  let m = 1;
  let A = a;
  let B = b;
  if (A === 0) {
    return [
      {
        placeValue: 1,
        placeLabel: 'Ones',
        topDigit: 0,
        bottomDigit: 0,
        incomingBorrow: 0,
        effectiveTop: 0,
        ruleDigit: 0,
        outgoingBorrow: 0,
        correctDigit: 0,
        correctOutgoingBorrow: 0,
        isError: false,
        reason: '0 − 0 = 0',
      },
    ];
  }
  while (A > 0) {
    const t = A % 10;
    const y = B > 0 ? B % 10 : null;
    const [d, n] = stepColumn(r, t, y, o);
    const [cd, cn] = stepColumn(DEFAULT_RULE, t, y, co);
    const isError = d !== cd || n !== cn;
    const reason = describeColumnReason(r, t, y, o, d, cd, isError);
    steps.push({
      placeValue: m,
      placeLabel: PLACE_LABELS[m] ?? `${m}s`,
      topDigit: t,
      bottomDigit: y,
      incomingBorrow: o,
      effectiveTop: t - o,
      ruleDigit: d,
      outgoingBorrow: n,
      correctDigit: cd,
      correctOutgoingBorrow: cn,
      isError,
      reason,
    });
    o = n;
    co = cn;
    m *= 10;
    A = (A - t) / 10;
    B = Math.floor(B / 10);
  }
  return steps;
}

function describeColumnReason(
  r: Rule,
  t: number,
  b: number | null,
  o: number,
  d: number,
  cd: number,
  isError: boolean
): string {
  if (!isError) {
    if (b === null) return `No bottom digit; writes ${d}.`;
    return `${t}${o > 0 ? ` − ${o} (owed)` : ''} − ${b} = ${d}.`;
  }
  if (b === null) {
    if (r.blank === 'zero') return `No bottom digit: writes 0 instead of ${cd}.`;
    if (r.blank === 'ignoreOwed') return `No bottom digit: ignores owed ${o} and copies ${t}.`;
  }
  const y = b ?? 0;
  if (t === 0 && o > 0) {
    if (r.owedZero === 'nineStop') return `0 with borrow owed: uses 9 − ${y} = ${d} without borrowing left.`;
    if (r.owedZero === 'ignore') return `0 with borrow owed: ignores the owed borrow.`;
  }
  if (t === 0 && y > 0 && o === 0 && r.zero !== 'asSmall') {
    if (r.zero === 'zero') return `0 − ${y}: writes 0 instead of borrowing.`;
    if (r.zero === 'copyBottom') return `0 − ${y}: copies bottom digit ${y} instead of borrowing.`;
  }
  const x = t - o;
  if (x < y) {
    switch (r.small) {
      case 'flip':
        return `${x} < ${y}: flips to ${y} − ${x} = ${d} instead of borrowing.`;
      case 'zero':
        return `${x} < ${y}: writes 0 instead of borrowing.`;
      case 'copyTop':
        return `${x} < ${y}: copies top digit ${Math.max(0, x)} instead of borrowing.`;
      case 'copyBottom':
        return `${x} < ${y}: copies bottom digit ${y} instead of borrowing.`;
      case 'borrow':
        if (r.after === 0) return `Borrows 10, but forgets to reduce the next column (after=0).`;
        if (r.after === 2) return `Borrows 10, but subtracts 2 from the next column (after=2).`;
    }
  }
  return `Produces ${d} instead of ${cd}.`;
}
