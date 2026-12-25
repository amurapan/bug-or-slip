import { useState } from 'react';
import { Shuffle, EyeOff, RotateCcw } from 'lucide-react';
import { BEHAVIORS } from '../core/behaviors';
import { describeRuleShort } from '../core/explain';
import type { BehaviorEntry } from '../core/types';

interface FoolItBarProps {
  active: boolean;
  secretRule: BehaviorEntry | null;
  onStartSimulator: (rule: BehaviorEntry) => void;
  onStartSelfAnswer: () => void;
  onExit: () => void;
}

const BUGGY_BEHAVIORS = BEHAVIORS.filter((b) => b.deviations >= 1 && b.deviations <= 3);

export function FoolItBar({
  active,
  secretRule,
  onStartSimulator,
  onStartSelfAnswer,
  onExit,
}: FoolItBarProps) {
  const [selectedId, setSelectedId] = useState(BUGGY_BEHAVIORS[0]?.id ?? 'small=flip');

  const handlePickRandom = () => {
    const idx = Math.floor(Math.random() * BUGGY_BEHAVIORS.length);
    const chosen = BUGGY_BEHAVIORS[idx];
    setSelectedId(chosen.id);
    onStartSimulator(chosen);
  };

  const handleStartChosen = () => {
    const chosen = BUGGY_BEHAVIORS.find((b) => b.id === selectedId) ?? BUGGY_BEHAVIORS[0];
    onStartSimulator(chosen);
  };

  return (
    <div className="notebook-card rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 bg-stone-50/90">
      <div className="flex items-center gap-2">
        <EyeOff className="w-4 h-4 text-stone-700 shrink-0" aria-hidden="true" />
        <div>
          <span className="text-sm font-bold text-stone-900">Try to fool it</span>
          <span className="ml-2 text-xs text-stone-600">
            Pick a hidden bug for the student simulator, or answer questions yourself.
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="secret-rule-select" className="sr-only">
          Choose secret rule
        </label>
        <select
          id="secret-rule-select"
          value={selectedId}
          onChange={(e) => setSelectedId(e.target.value)}
          className="rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 max-w-[230px] focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          {BUGGY_BEHAVIORS.map((b) => (
            <option key={b.id} value={b.id}>
              {b.id} — {describeRuleShort(b.rule)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={handleStartChosen}
          className="rounded bg-stone-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-stone-800 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          Run hidden rule
        </button>

        <button
          type="button"
          onClick={handlePickRandom}
          className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
          Random
        </button>

        <button
          type="button"
          onClick={onStartSelfAnswer}
          className="rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-900 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          Answer myself
        </button>

        {active && (
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-blue-700"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {secretRule ? 'Exit simulator' : 'Reset'}
          </button>
        )}
      </div>
    </div>
  );
}
