import { useState } from 'react';
import { Plus, Trash2, MessageSquare } from 'lucide-react';
import type { BeliefId, ProblemAnswer, WordsComparison } from '../core/types';
import { BELIEF_LABELS } from '../core/words';

interface WorkZoneProps {
  problems: ProblemAnswer[];
  onAddProblem: (p: ProblemAnswer) => void;
  onRemoveProblem: (index: number) => void;
  words: string;
  onWordsChange: (val: string) => void;
  onAnalyzeWords: () => void;
  wordsLoading: boolean;
  belief: BeliefId | null;
  wordsSourceLabel: string | null;
  wordsComparison: WordsComparison;
  validationErrors: string[];
}

export function WorkZone({
  problems,
  onAddProblem,
  onRemoveProblem,
  words,
  onWordsChange,
  onAnalyzeWords,
  wordsLoading,
  belief,
  wordsSourceLabel,
  wordsComparison,
  validationErrors,
}: WorkZoneProps) {
  const [topInput, setTopInput] = useState('52');
  const [bottomInput, setBottomInput] = useState('38');
  const [answerInput, setAnswerInput] = useState('26');
  const [formError, setFormError] = useState<string | null>(null);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const a = Number(topInput.trim());
    const b = Number(bottomInput.trim());
    const answer = Number(answerInput.trim());

    if (!Number.isInteger(a) || !Number.isInteger(b) || !Number.isInteger(answer)) {
      setFormError('Enter whole integers only.');
      return;
    }
    if (a < 0 || a > 999 || b < 0 || b > a) {
      setFormError('Requires 0 ≤ bottom ≤ top ≤ 999.');
      return;
    }
    if (answer < 0 || answer > 999) {
      setFormError('Child answer must be between 0 and 999.');
      return;
    }
    if (problems.some((p) => p.a === a && p.b === b)) {
      setFormError(`${a} − ${b} is already in the list.`);
      return;
    }
    if (problems.length >= 12) {
      setFormError('Maximum of 12 problems reached.');
      return;
    }
    setFormError(null);
    onAddProblem({ a, b, answer });
    setTopInput('');
    setBottomInput('');
    setAnswerInput('');
  };

  return (
    <section aria-labelledby="work-heading" className="notebook-card rounded-lg p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between border-b border-stone-200 pb-3">
        <div>
          <h2 id="work-heading" className="text-lg font-bold tracking-tight text-stone-900">
            1. The work
          </h2>
          <p className="text-xs text-stone-600">
            Column subtraction problems and the child&apos;s answers (1–12)
          </p>
        </div>
        <span className="font-mono text-xs px-2 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-200">
          {problems.length}/12
        </span>
      </div>

      {validationErrors.length > 0 && (
        <div
          role="alert"
          className="rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800"
        >
          {validationErrors.map((err, i) => (
            <div key={i}>{err}</div>
          ))}
        </div>
      )}

      {problems.length === 0 ? (
        <div className="rounded border border-dashed border-stone-300 p-6 text-center text-sm text-stone-600">
          No problems yet. Add a subtraction problem below or pick an example above.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3">
          {problems.map((p, idx) => {
            const isCorrect = p.answer === p.a - p.b;
            return (
              <div
                key={`${p.a}-${p.b}`}
                className="relative rounded border border-stone-200 bg-stone-50/70 p-3 flex flex-col items-end font-mono tabular-nums"
              >
                <button
                  type="button"
                  onClick={() => onRemoveProblem(idx)}
                  aria-label={`Remove ${p.a} minus ${p.b}`}
                  className="absolute top-1.5 left-1.5 p-1 text-stone-400 hover:text-red-700 rounded focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <div className="text-xl leading-tight text-stone-900 tracking-wider">{p.a}</div>
                <div className="text-xl leading-tight text-stone-900 tracking-wider border-b-2 border-stone-800 pl-4 pb-0.5">
                  − {p.b}
                </div>
                <div
                  className={`text-xl font-bold leading-tight pt-1 tracking-wider ${
                    isCorrect ? 'text-stone-800' : 'text-red-700'
                  }`}
                >
                  {p.answer}
                </div>
                <div className="w-full flex justify-between items-center mt-1.5 pt-1 border-t border-stone-200 font-sans text-[11px]">
                  <span className={isCorrect ? 'text-stone-600' : 'text-red-700 font-medium'}>
                    {isCorrect ? 'Correct' : `Correct: ${p.a - p.b}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleAdd} className="border-t border-stone-200 pt-4 flex flex-col gap-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-stone-700">
          Add problem
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label htmlFor="top-num" className="block text-xs text-stone-700 mb-1">
              Top (0–999)
            </label>
            <input
              id="top-num"
              type="number"
              min={0}
              max={999}
              value={topInput}
              onChange={(e) => setTopInput(e.target.value)}
              placeholder="52"
              className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700"
            />
          </div>
          <div>
            <label htmlFor="bottom-num" className="block text-xs text-stone-700 mb-1">
              Bottom (≤ top)
            </label>
            <input
              id="bottom-num"
              type="number"
              min={0}
              max={999}
              value={bottomInput}
              onChange={(e) => setBottomInput(e.target.value)}
              placeholder="38"
              className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700"
            />
          </div>
          <div>
            <label htmlFor="child-ans" className="block text-xs text-stone-700 mb-1">
              Child&apos;s answer
            </label>
            <input
              id="child-ans"
              type="number"
              min={0}
              max={999}
              value={answerInput}
              onChange={(e) => setAnswerInput(e.target.value)}
              placeholder="26"
              className="w-full rounded border border-stone-300 bg-white px-2.5 py-1.5 font-mono text-base text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700"
            />
          </div>
        </div>
        {formError && (
          <p role="alert" className="text-xs text-red-700 font-medium">
            {formError}
          </p>
        )}
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded bg-stone-900 px-3 py-2 text-sm font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add problem
        </button>
      </form>

      <div className="border-t border-stone-200 pt-4 flex flex-col gap-2.5">
        <label htmlFor="child-words" className="flex items-center gap-1.5 text-sm font-semibold text-stone-900">
          <MessageSquare className="w-4 h-4 text-stone-600" aria-hidden="true" />
          What did the child say?
        </label>
        <p className="text-xs text-stone-600">
          Optional. Words are checked against the math, never used to filter rules.
        </p>
        <textarea
          id="child-words"
          rows={2}
          maxLength={300}
          value={words}
          onChange={(e) => onWordsChange(e.target.value)}
          placeholder='e.g. "I always subtract the smaller digit from the bigger digit"'
          className="w-full rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-stone-500 font-mono">{words.length}/300</span>
          <button
            type="button"
            disabled={words.trim().length === 0 || wordsLoading}
            onClick={onAnalyzeWords}
            className="rounded border border-stone-300 bg-stone-100 px-3 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-200 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {wordsLoading ? 'Checking words…' : 'Compare words to work'}
          </button>
        </div>

        {(belief || wordsSourceLabel) && (
          <div className="rounded border border-stone-200 bg-stone-50 p-3 text-xs flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-stone-800">
                Comparison: {wordsComparison}
              </span>
              {wordsSourceLabel && (
                <span className="text-[11px] text-stone-600 bg-white border border-stone-200 px-1.5 py-0.5 rounded">
                  {wordsSourceLabel}
                </span>
              )}
            </div>
            {belief && (
              <div className="text-stone-700">
                Classified belief: <span className="font-mono font-medium">{belief}</span> —{' '}
                {BELIEF_LABELS[belief]}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
