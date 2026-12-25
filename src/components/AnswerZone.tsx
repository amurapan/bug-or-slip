import { useState } from 'react';
import { Check, Copy, AlertTriangle, CheckCircle2, HelpCircle, ShieldCheck } from 'lucide-react';
import type {
  BehaviorEntry,
  DiagnosisResult,
  LessonContent,
  ProblemAnswer,
} from '../core/types';
import {
  buildComparisonTable,
  describeRulePlain,
  describeRuleShort,
  formatTeacherNote,
  getPracticeProblems,
} from '../core/explain';

interface AnswerZoneProps {
  diagnosis: DiagnosisResult;
  problems: ProblemAnswer[];
  lesson: LessonContent | null;
  lessonSource: string | null;
  lessonLoading: boolean;
  secretRule: BehaviorEntry | null;
}

const STATUS_META: Record<
  DiagnosisResult['status'],
  { label: string; badgeClass: string; Icon: typeof CheckCircle2 }
> = {
  ALL_CORRECT: {
    label: 'All correct',
    badgeClass: 'bg-stone-100 text-stone-900 border-stone-400',
    Icon: CheckCircle2,
  },
  NEED_MORE: {
    label: 'Need more evidence',
    badgeClass: 'bg-blue-50 text-blue-900 border-blue-300',
    Icon: HelpCircle,
  },
  CANDIDATE: {
    label: 'Candidate (unverified)',
    badgeClass: 'bg-blue-100 text-blue-900 border-blue-500',
    Icon: HelpCircle,
  },
  CONFIRMED: {
    label: 'Confirmed',
    badgeClass: 'bg-stone-900 text-white border-stone-900',
    Icon: ShieldCheck,
  },
  NO_SINGLE_RULE: {
    label: 'No single rule',
    badgeClass: 'bg-red-50 text-red-900 border-red-400',
    Icon: AlertTriangle,
  },
};

export function AnswerZone({
  diagnosis,
  problems,
  lesson,
  lessonSource,
  lessonLoading,
  secretRule,
}: AnswerZoneProps) {
  const [copied, setCopied] = useState(false);

  const meta = STATUS_META[diagnosis.status];
  const StatusIcon = meta.Icon;
  const ruleEntry = diagnosis.matchedRule;
  const comparisonRows = ruleEntry ? buildComparisonTable(ruleEntry.rule, problems) : [];
  const practice = ruleEntry ? getPracticeProblems(ruleEntry.rule, problems, 3) : [];

  const handleCopy = async () => {
    if (!ruleEntry) return;
    const text = formatTeacherNote(ruleEntry, problems, practice);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  return (
    <section aria-labelledby="answer-heading" className="notebook-card rounded-lg p-5 flex flex-col gap-5">
      <div className="flex items-center justify-between gap-2 border-b border-stone-200 pb-3">
        <div>
          <h2 id="answer-heading" className="text-lg font-bold tracking-tight text-stone-900">
            3. The answer
          </h2>
          <p className="text-xs text-stone-600">Diagnosis, column trace, and next steps</p>
        </div>
        <span
          data-testid="status-badge"
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-bold ${meta.badgeClass}`}
        >
          <StatusIcon className="w-3.5 h-3.5" aria-hidden="true" />
          {meta.label}
        </span>
      </div>

      <p className="text-sm text-stone-800">{diagnosis.message}</p>

      {secretRule && (diagnosis.status === 'CONFIRMED' || diagnosis.status === 'NO_SINGLE_RULE' || diagnosis.status === 'ALL_CORRECT') && (
        <div className="rounded border border-stone-300 bg-stone-50 p-3 text-xs flex flex-col gap-1">
          <div>
            <span className="font-semibold text-stone-700">Secret rule: </span>
            <span className="font-mono font-bold text-stone-900">{secretRule.id}</span>
            <span className="text-stone-600"> ({describeRuleShort(secretRule.rule)})</span>
          </div>
          <div>
            <span className="font-semibold text-stone-700">Found rule: </span>
            <span className="font-mono font-bold text-blue-700">
              {ruleEntry ? ruleEntry.id : diagnosis.status}
            </span>
          </div>
        </div>
      )}

      {ruleEntry && (
        <>
          <div className="rounded border border-stone-200 bg-stone-50/70 p-3.5 flex flex-col gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-600">
              Rule in plain words
            </div>
            <div className="text-sm font-bold text-stone-900">
              {describeRuleShort(ruleEntry.rule)}{' '}
              <span className="font-mono text-xs font-normal text-stone-600">
                [{ruleEntry.id}]
              </span>
            </div>
            <ul className="list-disc pl-4 text-xs text-stone-700 space-y-1">
              {describeRulePlain(ruleEntry.rule).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          {/* Comparison table */}
          <div className="flex flex-col gap-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-stone-700">
              Answer check
            </div>
            <div className="overflow-x-auto border border-stone-200 rounded">
              <table className="w-full text-xs text-left">
                <thead className="bg-stone-100 text-stone-700">
                  <tr>
                    <th className="px-2.5 py-1.5 font-semibold">Problem</th>
                    <th className="px-2.5 py-1.5 font-semibold">Child</th>
                    <th className="px-2.5 py-1.5 font-semibold">Rule</th>
                    <th className="px-2.5 py-1.5 font-semibold">Correct</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200 font-mono tabular-nums bg-white">
                  {comparisonRows.map((row) => (
                    <tr key={`${row.a}-${row.b}`}>
                      <td className="px-2.5 py-1.5 text-stone-900">
                        {row.a} − {row.b}
                      </td>
                      <td className="px-2.5 py-1.5 font-bold text-stone-900">{row.childAnswer}</td>
                      <td className="px-2.5 py-1.5 text-blue-700 font-bold">{row.ruleAnswer}</td>
                      <td className="px-2.5 py-1.5 text-stone-600">{row.correctAnswer}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Column-by-column breakdown of first error */}
          {(() => {
            const firstErrRow = comparisonRows.find((r) => r.ruleAnswer !== r.correctAnswer);
            if (!firstErrRow) return null;
            return (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Column-by-column trace ({firstErrRow.a} − {firstErrRow.b})
                </div>
                <div className="space-y-1.5">
                  {firstErrRow.columns.map((col) => (
                    <div
                      key={col.placeValue}
                      className={`rounded border px-3 py-2 text-xs ${
                        col.isError
                          ? 'border-red-300 bg-red-50/70 text-stone-900'
                          : 'border-stone-200 bg-white text-stone-700'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{col.placeLabel} column</span>
                        <span className="font-mono">
                          Rule: {col.ruleDigit} {col.isError ? `(correct: ${col.correctDigit})` : ''}
                        </span>
                      </div>
                      <div className="text-stone-700 mt-0.5">{col.reason}</div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Micro-lesson (only on CONFIRMED) */}
          {diagnosis.status === 'CONFIRMED' && (
            <div className="rounded border border-stone-300 bg-stone-50 p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                  Micro-lesson for the child
                </span>
                {lessonSource && (
                  <span className="text-[11px] bg-white border border-stone-200 px-1.5 py-0.5 rounded text-stone-600">
                    {lessonSource}
                  </span>
                )}
              </div>
              {lessonLoading ? (
                <p className="text-xs text-stone-600">Drafting short explanation…</p>
              ) : lesson ? (
                <div className="space-y-2 text-xs text-stone-800">
                  <p>
                    <span className="font-semibold text-stone-900">What they did well: </span>
                    {lesson.praise}
                  </p>
                  <p>
                    <span className="font-semibold text-stone-900">One idea to try: </span>
                    {lesson.idea}
                  </p>
                  <p>
                    <span className="font-semibold text-stone-900">Ask the child: </span>
                    {lesson.ask}
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {/* 3 Practice problems */}
          {practice.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-stone-700">
                3 practice problems targeting this bug
              </div>
              <div className="grid grid-cols-3 gap-2">
                {practice.map((pr) => (
                  <div
                    key={`${pr.a}-${pr.b}`}
                    className="rounded border border-stone-200 bg-white p-2 text-center font-mono text-xs"
                  >
                    <div className="font-bold text-stone-900">
                      {pr.a} − {pr.b}
                    </div>
                    <div className="text-[11px] text-stone-600 mt-0.5">
                      Bug: <span className="text-red-700">{pr.ruleAnswer}</span> | True:{' '}
                      {pr.correctAnswer}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-stone-900" aria-hidden="true" />
                Copied note for the teacher
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy note for the teacher
              </>
            )}
          </button>
        </>
      )}
    </section>
  );
}
