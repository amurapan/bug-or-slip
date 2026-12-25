import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Bot } from 'lucide-react';
import { BEHAVIORS } from './core/behaviors';
import { diagnose, validateProblems } from './core/diagnose';
import { getFallbackLesson } from './core/lesson';
import { solveRule } from './core/rules';
import type {
  BehaviorEntry,
  BeliefId,
  LessonContent,
  LockedPrediction,
  ProblemAnswer,
} from './core/types';
import { compareWordsToWork } from './core/words';
import { PRESETS, type PresetExample } from './data/presets';
import { AnswerZone } from './components/AnswerZone';
import { EvidenceZone } from './components/EvidenceZone';
import { FoolItBar } from './components/FoolItBar';
import { WorkZone } from './components/WorkZone';

export function App() {
  const [problems, setProblems] = useState<ProblemAnswer[]>(PRESETS[0].problems);
  const [lockedPrediction, setLockedPrediction] = useState<LockedPrediction | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(PRESETS[0].id);

  // Child's words state (never changes candidate set)
  const [words, setWords] = useState(PRESETS[0].words);
  const [belief, setBelief] = useState<BeliefId | null>(null);
  const [wordsSourceLabel, setWordsSourceLabel] = useState<string | null>(null);
  const [wordsLoading, setWordsLoading] = useState(false);

  // Micro-lesson state (only fetched on CONFIRMED)
  const [lesson, setLesson] = useState<LessonContent | null>(null);
  const [lessonSource, setLessonSource] = useState<string | null>(null);
  const [lessonLoading, setLessonLoading] = useState(false);

  // Try to fool it mode
  const [foolItActive, setFoolItActive] = useState(false);
  const [secretRule, setSecretRule] = useState<BehaviorEntry | null>(null);

  const validationErrors = useMemo(
    () => (problems.length > 0 ? validateProblems(problems).map((e) => e.message) : []),
    [problems]
  );

  const diagnosis = useMemo(() => {
    if (problems.length === 0 || validationErrors.length > 0) {
      return diagnose(BEHAVIORS, [{ a: 50, b: 38, answer: 12 }], null);
    }
    return diagnose(BEHAVIORS, problems, lockedPrediction);
  }, [problems, validationErrors, lockedPrediction]);

  // Keep lockedPrediction synced when entering CANDIDATE
  useEffect(() => {
    if (diagnosis.status === 'CANDIDATE' && diagnosis.lockedPrediction) {
      if (
        !lockedPrediction ||
        lockedPrediction.a !== diagnosis.lockedPrediction.a ||
        lockedPrediction.b !== diagnosis.lockedPrediction.b
      ) {
        setLockedPrediction(diagnosis.lockedPrediction);
      }
    }
  }, [diagnosis.status, diagnosis.lockedPrediction, lockedPrediction]);

  // Fetch micro-lesson when CONFIRMED
  useEffect(() => {
    if (diagnosis.status !== 'CONFIRMED' || !diagnosis.matchedRule) {
      setLesson(null);
      setLessonSource(null);
      return;
    }
    const matched = diagnosis.matchedRule;
    let cancelled = false;
    setLessonLoading(true);

    fetch('/api/lesson', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ruleId: matched.id }),
    })
      .then(async (resp) => {
        if (!resp.ok) throw new Error('API error');
        return (await resp.json()) as { lesson: LessonContent; source: string };
      })
      .then((data) => {
        if (cancelled) return;
        setLesson(data.lesson);
        setLessonSource(data.source);
      })
      .catch(() => {
        if (cancelled) return;
        setLesson(getFallbackLesson(matched.rule));
        setLessonSource('Standard text');
      })
      .finally(() => {
        if (!cancelled) setLessonLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [diagnosis.status, diagnosis.matchedRule]);

  const loadPreset = (preset: PresetExample) => {
    setFoolItActive(false);
    setSecretRule(null);
    setActivePresetId(preset.id);
    setLockedPrediction(null);
    setProblems(preset.problems);
    setWords(preset.words);
    if (preset.savedBelief) {
      setBelief(preset.savedBelief.belief);
      setWordsSourceLabel(`${preset.savedBelief.label} (${preset.savedBelief.date})`);
    } else {
      setBelief(null);
      setWordsSourceLabel(null);
    }
  };

  const handleAddProblem = (p: ProblemAnswer) => {
    setActivePresetId(null);
    setProblems((prev) => [...prev, p]);
  };

  const handleRemoveProblem = (idx: number) => {
    setActivePresetId(null);
    setLockedPrediction(null);
    setProblems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmitNextAnswer = (a: number, b: number, answer: number) => {
    setActivePresetId(null);
    setProblems((prev) => {
      if (prev.some((p) => p.a === a && p.b === b)) return prev;
      return [...prev, { a, b, answer }];
    });
  };

  const handleAnalyzeWords = async () => {
    const trimmed = words.trim();
    if (!trimmed) return;
    setWordsLoading(true);
    try {
      const resp = await fetch('/api/words', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ words: trimmed }),
      });
      if (!resp.ok) throw new Error('API error');
      const data = (await resp.json()) as { belief: BeliefId; source: string };
      setBelief(data.belief);
      setWordsSourceLabel(data.source === 'ai' || data.source === 'cache' ? 'AI (screened)' : 'Standard fallback');
    } catch {
      setBelief('none');
      setWordsSourceLabel('LLM unavailable (continued without AI)');
    } finally {
      setWordsLoading(false);
    }
  };

  const handleStartSimulator = (rule: BehaviorEntry) => {
    setActivePresetId(null);
    setFoolItActive(true);
    setSecretRule(rule);
    setLockedPrediction(null);
    setWords('');
    setBelief(null);
    setWordsSourceLabel(null);
    // Start with a single problem answered by the hidden rule
    setProblems([{ a: 50, b: 38, answer: solveRule(rule.rule, 50, 38) }]);
  };

  const handleStepSimulator = () => {
    if (!secretRule) return;
    const next =
      diagnosis.status === 'NEED_MORE' && diagnosis.nextQuestion
        ? { a: diagnosis.nextQuestion.a, b: diagnosis.nextQuestion.b }
        : diagnosis.status === 'CANDIDATE' && diagnosis.lockedPrediction
          ? { a: diagnosis.lockedPrediction.a, b: diagnosis.lockedPrediction.b }
          : null;
    if (!next) return;
    const ans = solveRule(secretRule.rule, next.a, next.b);
    handleSubmitNextAnswer(next.a, next.b, ans);
  };

  const handleStartSelfAnswer = () => {
    setActivePresetId(null);
    setFoolItActive(true);
    setSecretRule(null);
    setLockedPrediction(null);
    setWords('');
    setBelief(null);
    setWordsSourceLabel(null);
    setProblems([]);
  };

  const handleExitFoolIt = () => {
    loadPreset(PRESETS[0]);
  };

  const wordsComparison = compareWordsToWork(
    belief,
    diagnosis.matchedRule,
    diagnosis.candidates,
    diagnosis.wrongCount
  );

  const canStepSim =
    secretRule !== null &&
    (diagnosis.status === 'NEED_MORE' || diagnosis.status === 'CANDIDATE');

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-stone-300 bg-white/90 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-5 h-5 text-red-700" aria-hidden="true" />
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900">
                Bug or Slip
              </h1>
              <span className="text-sm text-stone-600 hidden sm:inline">
                — Find the rule behind a child&apos;s wrong answers.
              </span>
            </div>
            <span className="font-mono text-xs text-stone-600">
              3-digit column subtraction · 0–999
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Preset examples">
            <span className="text-xs font-semibold text-stone-600 mr-1">Examples:</span>
            {PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id && !foolItActive;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => loadPreset(preset)}
                  className={`rounded px-2.5 py-1 text-xs font-medium border transition-colors focus-visible:outline-2 focus-visible:outline-blue-700 ${
                    isSelected
                      ? 'bg-stone-900 text-white border-stone-900'
                      : 'bg-white text-stone-800 border-stone-300 hover:bg-stone-100'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 py-5 flex-1 flex flex-col gap-5">
        <FoolItBar
          active={foolItActive}
          secretRule={secretRule}
          onStartSimulator={handleStartSimulator}
          onStartSelfAnswer={handleStartSelfAnswer}
          onExit={handleExitFoolIt}
        />

        {secretRule && canStepSim && (
          <div className="rounded-lg border border-stone-300 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-stone-700">
              <Bot className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span>
                Student simulator is using a hidden rule (not shared with the diagnostic engine).
              </span>
            </div>
            <button
              type="button"
              onClick={handleStepSimulator}
              className="rounded bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              Let simulated child answer
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4">
            <WorkZone
              problems={problems}
              onAddProblem={handleAddProblem}
              onRemoveProblem={handleRemoveProblem}
              words={words}
              onWordsChange={(val) => {
                setWords(val);
                setWordsSourceLabel(null);
              }}
              onAnalyzeWords={handleAnalyzeWords}
              wordsLoading={wordsLoading}
              belief={belief}
              wordsSourceLabel={wordsSourceLabel}
              wordsComparison={wordsComparison}
              validationErrors={validationErrors}
            />
          </div>

          <div className="lg:col-span-4">
            {problems.length === 0 ? (
              <section className="notebook-card rounded-lg p-6 text-center text-sm text-stone-600">
                Add at least one subtraction problem in <strong>1. The work</strong> to see which
                rules survive.
              </section>
            ) : (
              <EvidenceZone
                diagnosis={diagnosis}
                onSubmitNextAnswer={handleSubmitNextAnswer}
              />
            )}
          </div>

          <div className="lg:col-span-4">
            {problems.length === 0 ? (
              <section className="notebook-card rounded-lg p-6 text-center text-sm text-stone-600">
                Diagnosis and column-by-column breakdown will appear here.
              </section>
            ) : (
              <AnswerZone
                diagnosis={diagnosis}
                problems={problems}
                lesson={lesson}
                lessonSource={lessonSource}
                lessonLoading={lessonLoading}
                secretRule={secretRule}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-stone-300 bg-white/80 mt-8">
        <div className="max-w-7xl mx-auto px-4 py-3 text-xs text-stone-600 flex flex-wrap justify-between gap-2">
          <span>
            Bug or Slip · Search is complete only inside our {BEHAVIORS.length}-behavior subtraction
            library (0–999).
          </span>
          <span>No student names stored. Words are never used as mathematical proof.</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
