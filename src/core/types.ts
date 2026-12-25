export type SmallRule = 'borrow' | 'flip' | 'zero' | 'copyTop' | 'copyBottom';
export type ZeroRule = 'asSmall' | 'copyBottom' | 'zero';
export type AfterRule = 1 | 0 | 2;
export type OwedZeroRule = 'correct' | 'nineStop' | 'ignore';
export type BlankRule = 'correct' | 'zero' | 'ignoreOwed';

export interface Rule {
  small: SmallRule;
  zero: ZeroRule;
  after: AfterRule;
  owedZero: OwedZeroRule;
  blank: BlankRule;
}

export interface BehaviorEntry {
  id: string;
  rule: Rule;
  deviations: number;
  equivalentCount: number;
}

export interface ProblemAnswer {
  a: number;
  b: number;
  answer: number;
}

export interface LockedPrediction {
  a: number;
  b: number;
  predicted: number;
  correct: number;
}

export type DiagnosisStatus =
  | 'ALL_CORRECT'
  | 'NEED_MORE'
  | 'CANDIDATE'
  | 'CONFIRMED'
  | 'NO_SINGLE_RULE';

export interface NextQuestion {
  a: number;
  b: number;
  entropy: number;
  /** Map from predicted answer string to number of candidate behaviors producing it */
  outcomes: Array<{ answer: number; count: number; behaviorIds: string[] }>;
}

export interface ColumnStep {
  placeValue: number; // 1, 10, 100
  placeLabel: string; // 'Ones', 'Tens', 'Hundreds'
  topDigit: number;
  bottomDigit: number | null;
  incomingBorrow: number;
  effectiveTop: number;
  ruleDigit: number;
  outgoingBorrow: number;
  correctDigit: number;
  correctOutgoingBorrow: number;
  isError: boolean;
  reason: string;
}

export interface DiagnosisResult {
  status: DiagnosisStatus;
  totalBehaviors: number;
  candidates: BehaviorEntry[];
  historyCounts: number[];
  nextQuestion: NextQuestion | null;
  lockedPrediction: LockedPrediction | null;
  matchedRule: BehaviorEntry | null;
  wrongCount: number;
  message: string;
}

export type BeliefId =
  | 'small=flip'
  | 'small=zero'
  | 'small=copyTop'
  | 'small=copyBottom'
  | 'zero=copyBottom'
  | 'zero=zero'
  | 'after=0'
  | 'after=2'
  | 'owedZero=nineStop'
  | 'owedZero=ignore'
  | 'blank=zero'
  | 'blank=ignoreOwed'
  | 'correct'
  | 'none';

export type WordsComparison =
  | 'Words match the work'
  | 'Words and work disagree'
  | 'Not enough to compare';

export interface LessonContent {
  praise: string;
  idea: string;
  ask: string;
}
