import type { BeliefId, LessonContent, ProblemAnswer } from '../core/types';

export interface PresetExample {
  id: string;
  label: string;
  summary: string;
  problems: ProblemAnswer[];
  words: string;
  savedBelief?: {
    belief: BeliefId;
    date: string;
    label: 'Saved AI response';
  };
  savedLesson?: {
    lesson: LessonContent;
    date: string;
    label: 'Saved AI response';
  };
}

export const PRESETS: PresetExample[] = [
  {
    id: 'one-answer',
    label: 'One answer, several reasons',
    summary: '50 − 38 = 28 fits 28 rules; next question 333 − 64 splits them.',
    problems: [{ a: 50, b: 38, answer: 28 }],
    words: '',
  },
  {
    id: 'words-disagree',
    label: 'Says one thing, does another',
    summary: 'Child describes borrowing, but answers follow smaller-from-larger (flip).',
    problems: [
      { a: 50, b: 38, answer: 28 },
      { a: 52, b: 38, answer: 26 },
      { a: 340, b: 18, answer: 338 },
    ],
    words: 'i borrowed one ten from the tens place so the ones had enough',
    savedBelief: {
      belief: 'correct',
      date: '2026-12-26',
      label: 'Saved AI response',
    },
  },
  {
    id: 'just-slips',
    label: 'Just slips',
    summary: 'Mixed answers that no single rule in the library can explain.',
    problems: [
      { a: 50, b: 38, answer: 12 },
      { a: 52, b: 38, answer: 13 },
      { a: 41, b: 19, answer: 20 },
      { a: 73, b: 45, answer: 28 },
    ],
    words: 'i just did it in my head really fast',
    savedBelief: {
      belief: 'none',
      date: '2026-12-26',
      label: 'Saved AI response',
    },
  },
  {
    id: 'two-bugs',
    label: 'Two bugs at once',
    summary: 'Flips when top < bottom AND writes 0 when bottom digit is blank.',
    problems: [
      { a: 50, b: 38, answer: 28 },
      { a: 52, b: 38, answer: 26 },
      { a: 340, b: 18, answer: 38 },
    ],
    words: 'i always start with the big number no matter if its on the bottom',
    savedBelief: {
      belief: 'small=flip',
      date: '2026-12-26',
      label: 'Saved AI response',
    },
  },
];
