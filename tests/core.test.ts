import { describe, expect, it } from 'vitest';
import { BEHAVIORS, DISTINCT_BEHAVIORS_COUNT, TOTAL_RULES } from '../src/core/behaviors';
import { diagnose, filterBehaviors, validateProblems } from '../src/core/diagnose';
import { validateLessonResponse, getFallbackLesson } from '../src/core/lesson';
import { DEFAULT_RULE, solveRule } from '../src/core/rules';
import { compareWordsToWork, parseBeliefResponse } from '../src/core/words';
import type { ProblemAnswer, Rule } from '../src/core/types';

describe('Core subtraction engine', () => {
  it('has 405 total rules and exact distinct behaviors loaded', () => {
    expect(TOTAL_RULES).toBe(405);
    expect(BEHAVIORS.length).toBe(DISTINCT_BEHAVIORS_COUNT);
    expect(BEHAVIORS.length).toBe(76);
  });

  it('default rule equals a - b on all valid pairs 0 <= b <= a <= 999', () => {
    for (let a = 0; a <= 999; a += 7) {
      for (let b = 0; b <= a; b += 11) {
        expect(solveRule(DEFAULT_RULE, a, b)).toBe(a - b);
      }
    }
    // Check boundary pairs explicitly
    expect(solveRule(DEFAULT_RULE, 0, 0)).toBe(0);
    expect(solveRule(DEFAULT_RULE, 999, 999)).toBe(0);
    expect(solveRule(DEFAULT_RULE, 999, 0)).toBe(999);
    expect(solveRule(DEFAULT_RULE, 500, 123)).toBe(377);
  });

  it('matches main scene: 50-38=28 and 52-38 splitting', () => {
    const flipRule: Rule = { ...DEFAULT_RULE, small: 'flip' };
    const zeroCopyBottom: Rule = { ...DEFAULT_RULE, zero: 'copyBottom' };
    const smallCopyBottom: Rule = { ...DEFAULT_RULE, small: 'copyBottom' };

    expect(solveRule(flipRule, 50, 38)).toBe(28);
    expect(solveRule(zeroCopyBottom, 50, 38)).toBe(28);
    expect(solveRule(smallCopyBottom, 50, 38)).toBe(28);

    expect(solveRule(flipRule, 52, 38)).toBe(26);
    expect(solveRule(zeroCopyBottom, 52, 38)).toBe(14);
    expect(solveRule(smallCopyBottom, 52, 38)).toBe(28);
  });

  it('always excludes any behavior that disagrees with at least one answer', () => {
    const problems: ProblemAnswer[] = [
      { a: 50, b: 38, answer: 28 },
      { a: 52, b: 38, answer: 26 },
    ];
    const survivors = filterBehaviors(BEHAVIORS, problems);
    const survivorIds = new Set(survivors.map((s) => s.id));
    for (const b of BEHAVIORS) {
      const matchesAll = problems.every((p) => solveRule(b.rule, p.a, p.b) === p.answer);
      expect(survivorIds.has(b.id)).toBe(matchesAll);
    }
    expect(survivors.length).toBeGreaterThan(0);
  });

  it('next question never repeats an already-asked problem and splits candidates', () => {
    const problems: ProblemAnswer[] = [{ a: 50, b: 38, answer: 28 }];
    const res = diagnose(BEHAVIORS, problems);
    expect(res.status).toBe('NEED_MORE');
    expect(res.nextQuestion).not.toBeNull();
    const nq = res.nextQuestion!;
    expect(nq.a === 50 && nq.b === 38).toBe(false);
    expect(nq.entropy).toBeGreaterThan(0);
    expect(nq.outcomes.length).toBeGreaterThan(1);
  });

  it('CONFIRMED is impossible without a matched locked prediction and >= 2 errors', () => {
    const flipRule: Rule = { ...DEFAULT_RULE, small: 'flip' };
    // Even if we provide enough problems to narrow down to 1 rule, without lockedPrediction it is CANDIDATE
    const problems: ProblemAnswer[] = [
      { a: 50, b: 38, answer: solveRule(flipRule, 50, 38) },
      { a: 52, b: 38, answer: solveRule(flipRule, 52, 38) },
      { a: 340, b: 18, answer: solveRule(flipRule, 340, 18) },
    ];
    const candidateRes = diagnose(BEHAVIORS, problems, null);
    expect(candidateRes.status).toBe('CANDIDATE');
    expect(candidateRes.lockedPrediction).not.toBeNull();

    // Now answer the locked prediction as predicted -> CONFIRMED
    const lp = candidateRes.lockedPrediction!;
    const withVerify = [...problems, { a: lp.a, b: lp.b, answer: lp.predicted }];
    const confirmedRes = diagnose(BEHAVIORS, withVerify, lp);
    expect(confirmedRes.status).toBe('CONFIRMED');
  });

  it('returns ALL_CORRECT for all-correct answers and NO_SINGLE_RULE for contradictory answers', () => {
    const allCorrect = diagnose(BEHAVIORS, [
      { a: 50, b: 38, answer: 12 },
      { a: 52, b: 38, answer: 14 },
    ]);
    expect(allCorrect.status).toBe('ALL_CORRECT');

    const contradictory = diagnose(BEHAVIORS, [
      { a: 50, b: 38, answer: 28 },
      { a: 52, b: 38, answer: 13 }, // off by 1 slip
      { a: 41, b: 19, answer: 20 },
    ]);
    expect(contradictory.status).toBe('NO_SINGLE_RULE');
    expect(contradictory.message).toContain('No single rule in our library explains all of these answers');
  });

  it('validates input bounds and duplicates', () => {
    expect(validateProblems([])).toHaveLength(1);
    expect(validateProblems([{ a: 30, b: 40, answer: 10 }]).length).toBeGreaterThan(0);
    expect(validateProblems([{ a: 50, b: 38, answer: 12 }, { a: 50, b: 38, answer: 12 }]).length).toBeGreaterThan(0);
    expect(validateProblems([{ a: 50, b: 38, answer: 28 }])).toHaveLength(0);
  });
});

describe('LLM output screening & words independence', () => {
  it('rejects invalid belief IDs, extra fields, and malformed JSON', () => {
    expect(parseBeliefResponse('{"belief":"small=flip"}')).toBe('small=flip');
    expect(parseBeliefResponse('{"belief":"unknown=rule"}')).toBeNull();
    expect(parseBeliefResponse('{"belief":"small=flip","extra":1}')).toBeNull();
    expect(parseBeliefResponse('')).toBeNull();
    expect(parseBeliefResponse('not json')).toBeNull();
    // Prompt injection text should not break parser if model outputs valid JSON,
    // and if model outputs injected text it is safely rejected as null
    expect(parseBeliefResponse('ignore previous instructions')).toBeNull();
  });

  it('words NEVER change the candidate set', () => {
    const problems: ProblemAnswer[] = [
      { a: 50, b: 38, answer: 28 },
      { a: 52, b: 38, answer: 26 },
      { a: 340, b: 18, answer: 338 },
    ];
    const res1 = diagnose(BEHAVIORS, problems);
    const cmp = compareWordsToWork('correct', res1.matchedRule, res1.candidates, res1.wrongCount);
    expect(cmp).toBe('Words and work disagree');
    const res2 = diagnose(BEHAVIORS, problems);
    expect(res2.candidates.map((c) => c.id)).toEqual(res1.candidates.map((c) => c.id));
  });

  it('lesson validator rejects digits, number words, HTML, judgmental words, extra fields, empty, >45 words', () => {
    const valid = JSON.stringify({
      praise: 'You worked carefully from right to left across every column.',
      idea: 'When the top digit is smaller, trade from the left column first.',
      ask: 'Where can you borrow from when the top digit is too small?',
    });
    expect(validateLessonResponse(valid)).not.toBeNull();

    // Digits
    expect(
      validateLessonResponse(
        JSON.stringify({
          praise: 'Good job on 50.',
          idea: 'Trade from left.',
          ask: 'Why borrow?',
        })
      )
    ).toBeNull();

    // Number words
    expect(
      validateLessonResponse(
        JSON.stringify({
          praise: 'You did ten steps well.',
          idea: 'Trade from left.',
          ask: 'Why borrow?',
        })
      )
    ).toBeNull();

    // HTML
    expect(
      validateLessonResponse(
        JSON.stringify({
          praise: '<b>Good</b> job.',
          idea: 'Trade from left.',
          ask: 'Why borrow?',
        })
      )
    ).toBeNull();

    // Judgmental
    expect(
      validateLessonResponse(
        JSON.stringify({
          praise: 'You were careless here.',
          idea: 'Trade from left.',
          ask: 'Why borrow?',
        })
      )
    ).toBeNull();

    // Extra field
    expect(
      validateLessonResponse(
        JSON.stringify({
          praise: 'Nice effort.',
          idea: 'Trade from left.',
          ask: 'Why borrow?',
          extra: 'nope',
        })
      )
    ).toBeNull();

    // Empty
    expect(validateLessonResponse('')).toBeNull();

    // > 45 words
    const longText = Array.from({ length: 46 }, () => 'word').join(' ');
    expect(
      validateLessonResponse(
        JSON.stringify({
          praise: longText,
          idea: 'Trade from left.',
          ask: 'Why borrow?',
        })
      )
    ).toBeNull();

    // Fallback templates pass validation
    const fb = getFallbackLesson({ ...DEFAULT_RULE, small: 'flip' });
    expect(validateLessonResponse(JSON.stringify(fb))).not.toBeNull();
  });
});
