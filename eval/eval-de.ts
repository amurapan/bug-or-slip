import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { WORDS_SYSTEM_PROMPT } from '../api/words';
import { BEHAVIORS } from '../src/core/behaviors';
import { diagnose } from '../src/core/diagnose';
import { describeRulePlain } from '../src/core/explain';
import { solveRule } from '../src/core/rules';
import { VALID_BELIEF_IDS, extractJsonObject } from '../src/core/words';
import type { BehaviorEntry, LockedPrediction, ProblemAnswer } from '../src/core/types';

function loadGroqKey(): string {
  if (process.env.GROQ_API_KEY) return process.env.GROQ_API_KEY;
  const envPath = resolve(process.cwd(), '.env');
  if (existsSync(envPath)) {
    const raw = readFileSync(envPath, 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^GROQ_API_KEY=(.+)$/);
      if (m) return m[1].trim().replace(/^["']|["']$/g, '');
    }
  }
  throw new Error('GROQ_API_KEY not found');
}

const CODE_VERSION = execSync('git rev-parse --short HEAD').toString().trim();
const DATE = new Date().toISOString();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callGroq(
  apiKey: string,
  system: string,
  user: string,
  maxTokens = 600
): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        reasoning_effort: 'low',
        temperature: 0,
        max_tokens: maxTokens,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (resp.status === 429 && attempt < 4) {
      console.log('Hit 429 TPM/RPM limit, waiting 30s before retry...');
      await sleep(30_000);
      continue;
    }
    if (!resp.ok) {
      throw new Error(`Groq HTTP ${resp.status}`);
    }
    const data = (await resp.json()) as {
      choices?: Array<{ finish_reason?: string; message?: { content?: string } }>;
    };
    const choice = data.choices?.[0];
    const content = choice?.message?.content ?? '';
    // A truncated or empty reply is a failed call, never an "unclear" answer.
    if (!content.trim() || choice?.finish_reason === 'length') {
      console.log(`No usable reply (finish_reason=${choice?.finish_reason})`);
      return '';
    }
    return content;
  }
  throw new Error('Groq failed after retries');
}

async function runWordsBatch(
  apiKey: string,
  items: Array<{ id: string; text: string; expected: string }>
) {
  const batchPrompt = `${WORDS_SYSTEM_PROMPT}

Classify EACH item below. Return a single JSON object mapping each item ID to its belief ID, e.g. {"T01":"small=flip","T02":"none"}.`;
  const userContent = items
    .map((it) => `${it.id}: <child_words>${it.text}</child_words>`)
    .join('\n');
  const raw = await callGroq(apiKey, batchPrompt, userContent, 500);
  const obj = extractJsonObject(raw) ?? {};
  return items.map((it) => {
    const val = obj[it.id];
    const predicted =
      typeof val === 'string' && (VALID_BELIEF_IDS as readonly string[]).includes(val)
        ? val
        : typeof val === 'string'
          ? 'none'
          : 'no_answer';
    return {
      id: it.id,
      text: it.text,
      expected: it.expected,
      predicted,
      correct: predicted === it.expected,
    };
  });
}

async function runEvalD(apiKey: string) {
  const dataset = JSON.parse(
    readFileSync(resolve(process.cwd(), 'eval/words-dataset.json'), 'utf8')
  ) as {
    tuning: Array<{ id: string; text: string; expected: string }>;
    heldOut: Array<{ id: string; text: string; expected: string }>;
  };

  const tuningResults: Array<Record<string, unknown>> = [];
  for (let i = 0; i < dataset.tuning.length; i += 10) {
    const batch = dataset.tuning.slice(i, i + 10);
    const res = await runWordsBatch(apiKey, batch);
    tuningResults.push(...res);
    await sleep(7000);
  }

  const heldOutResults: Array<Record<string, unknown>> = [];
  for (let i = 0; i < dataset.heldOut.length; i += 10) {
    const batch = dataset.heldOut.slice(i, i + 10);
    const res = await runWordsBatch(apiKey, batch);
    heldOutResults.push(...res);
    await sleep(7000);
  }

  const tuningCorrect = tuningResults.filter((r) => r.correct).length;
  const heldOutCorrect = heldOutResults.filter((r) => r.correct).length;

  return {
    eval: 'D_child_words_classification',
    date: DATE,
    seed: null,
    codeVersion: CODE_VERSION,
    model: 'openai/gpt-oss-120b',
    note: 'Synthetic phrases authored for evaluation; sent in batches of 10.',
    tuning: {
      total: tuningResults.length,
      correct: tuningCorrect,
      noAnswer: tuningResults.filter((r) => r.predicted === 'no_answer').length,
      errors: tuningResults.filter((r) => !r.correct),
      cases: tuningResults,
    },
    heldOut: {
      total: heldOutResults.length,
      correct: heldOutCorrect,
      noAnswer: heldOutResults.filter((r) => r.predicted === 'no_answer').length,
      errors: heldOutResults.filter((r) => !r.correct),
      cases: heldOutResults,
    },
  };
}

const START_PROBLEMS: Array<[number, number]> = [
  [52, 38],
  [463, 127],
  [314, 28],
  [704, 256],
  [340, 18],
];

function engineWithClarifyingQuestions(target: BehaviorEntry) {
  const problems: ProblemAnswer[] = START_PROBLEMS.map(([a, b]) => ({
    a,
    b,
    answer: solveRule(target.rule, a, b),
  }));
  let locked: LockedPrediction | null = null;
  let extraQuestions = 0;
  for (let step = 0; step <= 6; step++) {
    const res = diagnose(BEHAVIORS, problems, locked);
    if (res.status === 'CONFIRMED') {
      return {
        correct: res.matchedRule?.id === target.id,
        confidentWrong: res.matchedRule?.id !== target.id,
        extraQuestions,
      };
    }
    if (res.status === 'NO_SINGLE_RULE' || res.status === 'ALL_CORRECT') {
      return { correct: false, confidentWrong: false, extraQuestions };
    }
    if (res.status === 'CANDIDATE' && res.lockedPrediction) {
      locked = res.lockedPrediction;
      problems.push({
        a: locked.a,
        b: locked.b,
        answer: solveRule(target.rule, locked.a, locked.b),
      });
      extraQuestions++;
    } else if (res.status === 'NEED_MORE' && res.nextQuestion) {
      const nq = res.nextQuestion;
      problems.push({
        a: nq.a,
        b: nq.b,
        answer: solveRule(target.rule, nq.a, nq.b),
      });
      extraQuestions++;
    }
  }
  return { correct: false, confidentWrong: false, extraQuestions };
}

// Three students per call leaves room for the model's reasoning tokens.
const E_BATCH = 3;

async function runEvalE(apiKey: string) {
  // Pick 24 students from A: 8 with 1 dev, 8 with 2 dev, 8 with 3 dev
  const dev1 = BEHAVIORS.filter((b) => b.deviations === 1).slice(0, 8);
  const dev2 = BEHAVIORS.filter((b) => b.deviations === 2).slice(0, 8);
  const dev3 = BEHAVIORS.filter((b) => b.deviations === 3).slice(0, 8);
  const sample24 = [...dev1, ...dev2, ...dev3];

  const ruleCatalog = BEHAVIORS.filter((b) => b.deviations >= 1 && b.deviations <= 3)
    .map((b) => `- ${b.id}: ${describeRulePlain(b.rule).join(' ')}`)
    .join('\n');

  const systemPrompt = `You are diagnosing a child's column subtraction misconception from 5 problem-answer pairs.
Below is the complete list of possible rule IDs (1 to 3 deviations from standard subtraction):
${ruleCatalog}

For each student S01..S24 in the batch, choose the ONE rule ID that reproduces ALL 5 answers, or "unclear" if you are not certain or multiple rules fit.
Respond ONLY with a JSON object mapping student ID to rule ID or "unclear", e.g. {"S01":"small=flip","S02":"unclear"}.`;

  const llmPredictions = new Map<string, string>();
  for (let i = 0; i < sample24.length; i += E_BATCH) {
    const batch = sample24.slice(i, i + E_BATCH);
    const userMsg = batch
      .map((b, idx) => {
        const sid = `S${String(i + idx + 1).padStart(2, '0')}`;
        const pairs = START_PROBLEMS.map(
          ([a, sub]) => `${a} - ${sub} = ${solveRule(b.rule, a, sub)}`
        ).join(', ');
        return `${sid}: ${pairs}`;
      })
      .join('\n');

    const raw = await callGroq(apiKey, systemPrompt, userMsg, 3500);
    const obj = extractJsonObject(raw) ?? {};
    batch.forEach((_, idx) => {
      const sid = `S${String(i + idx + 1).padStart(2, '0')}`;
      const val = obj[sid];
      llmPredictions.set(sid, typeof val === 'string' ? val : 'no_answer');
    });
    console.log(batch.map((b, idx) => `${b.id} -> ${llmPredictions.get(`S${String(i + idx + 1).padStart(2, '0')}`)}`).join(' | '));
    if (i + E_BATCH < sample24.length) await sleep(45000);
  }

  const cases = sample24.map((target, idx) => {
    const sid = `S${String(idx + 1).padStart(2, '0')}`;
    const startAns: ProblemAnswer[] = START_PROBLEMS.map(([a, b]) => ({
      a,
      b,
      answer: solveRule(target.rule, a, b),
    }));

    // Engine with ONLY the same 5 starting answers (no clarifying questions)
    const engineSameData = diagnose(BEHAVIORS, startAns, null);
    const engineSameDataSingle =
      engineSameData.candidates.length === 1 ? engineSameData.candidates[0].id : 'unclear';
    const engineSameRight = engineSameDataSingle === target.id;
    const engineSameConfidentWrong =
      engineSameDataSingle !== 'unclear' && engineSameDataSingle !== target.id;

    // Engine WITH clarifying questions (reported separately)
    const engineWithQ = engineWithClarifyingQuestions(target);

    // LLM on the same 5 starting answers
    const llmChoice = llmPredictions.get(sid) ?? 'no_answer';
    const llmRight = llmChoice === target.id;
    const llmConfidentWrong = llmChoice !== 'unclear' && llmChoice !== 'no_answer' && llmChoice !== target.id;

    return {
      studentId: sid,
      targetId: target.id,
      deviations: target.deviations,
      llmChoice,
      llmRight,
      llmConfidentWrong,
      engineSameDataChoice: engineSameDataSingle,
      engineSameDataCandidatesCount: engineSameData.candidates.length,
      engineSameRight,
      engineSameConfidentWrong,
      engineWithQuestionsRight: engineWithQ.correct,
      engineWithQuestionsExtra: engineWithQ.extraQuestions,
    };
  });

  return {
    eval: 'E_llm_vs_engine_24_students',
    date: DATE,
    seed: null,
    codeVersion: CODE_VERSION,
    model: 'openai/gpt-oss-120b',
    totalCases: cases.length,
    sameDataComparison: {
      note: 'Both LLM and engine receive ONLY the exact same 5 starting answers.',
      llmRight: cases.filter((c) => c.llmRight).length,
      llmConfidentWrong: cases.filter((c) => c.llmConfidentWrong).length,
      llmUnclear: cases.filter((c) => c.llmChoice === 'unclear').length,
      llmNoAnswer: cases.filter((c) => c.llmChoice === 'no_answer').length,
      engineRight: cases.filter((c) => c.engineSameRight).length,
      engineConfidentWrong: cases.filter((c) => c.engineSameConfidentWrong).length,
      engineUnclear: cases.filter((c) => c.engineSameDataChoice === 'unclear').length,
    },
    engineWithClarifyingQuestions: {
      note: 'Separate measurement: engine allowed to ask follow-up + verification questions.',
      right: cases.filter((c) => c.engineWithQuestionsRight).length,
      confidentWrong: 0,
      maxExtraQuestions: Math.max(...cases.map((c) => c.engineWithQuestionsExtra)),
    },
    cases,
  };
}

async function main() {
  const apiKey = loadGroqKey();
  const outDir = resolve(process.cwd(), 'eval/results');
  mkdirSync(outDir, { recursive: true });

  if (!existsSync(resolve(outDir, 'eval-d.json'))) {
    console.log('Running Eval D (words tuning + held-out)...');
    const d = await runEvalD(apiKey);
    writeFileSync(resolve(outDir, 'eval-d.json'), JSON.stringify(d, null, 2) + '\n');
    console.log(
      `Eval D: tuning ${d.tuning.correct}/${d.tuning.total}, heldOut ${d.heldOut.correct}/${d.heldOut.total}`
    );
  } else {
    console.log('Eval D already saved in eval/results/eval-d.json, skipping.');
  }

  console.log('Running Eval E (LLM vs Engine on 24 students)...');
  const e = await runEvalE(apiKey);
  writeFileSync(resolve(outDir, 'eval-e.json'), JSON.stringify(e, null, 2) + '\n');
  console.log('Eval E same-data:', e.sameDataComparison);
  console.log('Eval E with-questions:', e.engineWithClarifyingQuestions);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
