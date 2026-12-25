import { useState } from 'react';
import { ArrowRight, HelpCircle, Lock } from 'lucide-react';
import type { DiagnosisResult } from '../core/types';
import { describeRuleShort } from '../core/explain';
import { BEHAVIORS } from '../core/behaviors';

interface EvidenceZoneProps {
  diagnosis: DiagnosisResult;
  onSubmitNextAnswer: (a: number, b: number, answer: number) => void;
  showAllRulesToggle?: boolean;
}

export function EvidenceZone({ diagnosis, onSubmitNextAnswer }: EvidenceZoneProps) {
  const [replyInput, setReplyInput] = useState('');
  const [inputErr, setInputErr] = useState<string | null>(null);
  const [showEliminated, setShowEliminated] = useState(false);

  const activeProblem =
    diagnosis.status === 'NEED_MORE' && diagnosis.nextQuestion
      ? { a: diagnosis.nextQuestion.a, b: diagnosis.nextQuestion.b }
      : diagnosis.status === 'CANDIDATE' && diagnosis.lockedPrediction
        ? { a: diagnosis.lockedPrediction.a, b: diagnosis.lockedPrediction.b }
        : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProblem) return;
    const ans = Number(replyInput.trim());
    if (!Number.isInteger(ans) || ans < 0 || ans > 999 || replyInput.trim() === '') {
      setInputErr('Enter a whole number between 0 and 999.');
      return;
    }
    setInputErr(null);
    onSubmitNextAnswer(activeProblem.a, activeProblem.b, ans);
    setReplyInput('');
  };

  const candidateIds = new Set(diagnosis.candidates.map((c) => c.id));
  const eliminatedCount = diagnosis.totalBehaviors - diagnosis.candidates.length;

  return (
    <section
      aria-labelledby="evidence-heading"
      className="notebook-card rounded-lg p-5 flex flex-col gap-5 border-stone-400"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
        <div>
          <h2 id="evidence-heading" className="text-lg font-bold tracking-tight text-stone-900">
            2. The evidence
          </h2>
          <p className="text-xs text-stone-600">
            Exact elimination across {diagnosis.totalBehaviors} distinct rule behaviors
          </p>
        </div>

        <div
          aria-label="Rule elimination funnel"
          className="flex items-center gap-1 font-mono text-sm font-bold text-stone-900 bg-stone-100 px-3 py-1 rounded border border-stone-300"
        >
          {diagnosis.historyCounts.map((cnt, i) => (
            <span key={i} className="inline-flex items-center gap-1">
              {i > 0 && <ArrowRight className="w-3.5 h-3.5 text-stone-500" aria-hidden="true" />}
              <span className={i === diagnosis.historyCounts.length - 1 ? 'text-blue-700' : ''}>
                {cnt}
              </span>
            </span>
          ))}
        </div>
      </div>

      {/* Next Question or Locked Prediction */}
      {diagnosis.status === 'NEED_MORE' && diagnosis.nextQuestion && (
        <div className="rounded-md border-2 border-blue-700/30 bg-blue-50/50 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-800">
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
              Most informative next question
            </span>
            <span className="font-mono text-xs text-blue-800">
              {diagnosis.candidates.length} rules left
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="font-mono text-2xl font-bold text-stone-900 tabular-nums">
              {diagnosis.nextQuestion.a} − {diagnosis.nextQuestion.b} = ?
            </div>
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <label htmlFor="next-q-ans" className="sr-only">
                Child&apos;s answer for {diagnosis.nextQuestion.a} minus {diagnosis.nextQuestion.b}
              </label>
              <input
                id="next-q-ans"
                type="number"
                min={0}
                max={999}
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                placeholder="Answer"
                className="w-24 rounded border border-stone-400 bg-white px-2.5 py-1.5 font-mono text-lg text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700"
              />
              <button
                type="submit"
                className="rounded bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                Check
              </button>
            </form>
          </div>
          {inputErr && (
            <p role="alert" className="text-xs text-red-700 font-medium">
              {inputErr}
            </p>
          )}

          <div className="text-xs text-stone-700 border-t border-blue-200/70 pt-2.5">
            <div className="font-semibold mb-1.5">What surviving rules predict for this problem:</div>
            <div className="flex flex-wrap gap-2">
              {diagnosis.nextQuestion.outcomes.slice(0, 6).map((out) => (
                <button
                  key={out.answer}
                  type="button"
                  onClick={() => setReplyInput(String(out.answer))}
                  className="inline-flex items-center gap-1.5 rounded border border-blue-200 bg-white px-2.5 py-1 font-mono text-xs text-stone-900 hover:border-blue-600 focus-visible:outline-2 focus-visible:outline-blue-700"
                  title={`Click to fill ${out.answer}`}
                >
                  <span className="font-bold text-blue-700">{out.answer}</span>
                  <span className="font-sans text-stone-600">
                    ({out.count} {out.count === 1 ? 'rule' : 'rules'})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {diagnosis.status === 'CANDIDATE' && diagnosis.lockedPrediction && (
        <div className="rounded-md border-2 border-blue-700 bg-blue-50/70 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-800">
              <Lock className="w-4 h-4" aria-hidden="true" />
              Locked prediction before testing
            </span>
            <span className="font-mono text-xs font-semibold text-blue-800">
              1 candidate left
            </span>
          </div>

          <p className="text-xs text-stone-700">
            To confirm this rule, ask the child the problem below. Our prediction is locked at{' '}
            <span className="font-mono font-bold text-blue-700">
              {diagnosis.lockedPrediction.predicted}
            </span>{' '}
            (correct answer is{' '}
            <span className="font-mono">{diagnosis.lockedPrediction.correct}</span>).
          </p>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="font-mono text-2xl font-bold text-stone-900 tabular-nums">
              {diagnosis.lockedPrediction.a} − {diagnosis.lockedPrediction.b} = ?
            </div>
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <label htmlFor="verify-ans" className="sr-only">
                Child&apos;s answer for verification problem {diagnosis.lockedPrediction.a} minus{' '}
                {diagnosis.lockedPrediction.b}
              </label>
              <input
                id="verify-ans"
                type="number"
                min={0}
                max={999}
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                placeholder="Answer"
                className="w-24 rounded border border-stone-400 bg-white px-2.5 py-1.5 font-mono text-lg text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700"
              />
              <button
                type="submit"
                className="rounded bg-blue-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                Verify
              </button>
            </form>
          </div>
          {inputErr && (
            <p role="alert" className="text-xs text-red-700 font-medium">
              {inputErr}
            </p>
          )}
        </div>
      )}

      {/* Candidate list */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-700">
            Surviving rules ({diagnosis.candidates.length})
          </h3>
          {eliminatedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowEliminated((v) => !v)}
              className="text-xs text-stone-600 underline hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-blue-700 rounded"
            >
              {showEliminated ? 'Hide' : 'Show'} {eliminatedCount} crossed-out rules
            </button>
          )}
        </div>

        {diagnosis.candidates.length === 0 ? (
          <div className="rounded border border-red-200 bg-red-50/70 p-3 text-sm text-red-900">
            0 rules remain. Every rule in our {diagnosis.totalBehaviors}-behavior library disagrees
            with at least one answer.
          </div>
        ) : (
          <ul className="divide-y divide-stone-200 border border-stone-200 rounded bg-white max-h-64 overflow-y-auto">
            {diagnosis.candidates.slice(0, 18).map((c) => (
              <li key={c.id} className="px-3 py-2 text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-stone-900">{describeRuleShort(c.rule)}</span>
                  <span className="ml-2 font-mono text-[11px] text-stone-500">[{c.id}]</span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-stone-600">
                  {c.deviations} {c.deviations === 1 ? 'bug' : 'bugs'}
                </span>
              </li>
            ))}
            {diagnosis.candidates.length > 18 && (
              <li className="px-3 py-2 text-xs text-stone-600 bg-stone-50">
                + {diagnosis.candidates.length - 18} more surviving behaviors…
              </li>
            )}
          </ul>
        )}

        {showEliminated && (
          <ul className="divide-y divide-stone-100 border border-stone-200 rounded bg-stone-50 max-h-48 overflow-y-auto">
            {BEHAVIORS.filter((b) => !candidateIds.has(b.id))
              .slice(0, 30)
              .map((b) => (
                <li
                  key={b.id}
                  className="px-3 py-1.5 text-xs flex items-center justify-between gap-2 rule-crossed text-stone-600"
                >
                  <span>{describeRuleShort(b.rule)}</span>
                  <span className="font-mono text-[11px]">[{b.id}]</span>
                </li>
              ))}
          </ul>
        )}
      </div>
    </section>
  );
}
