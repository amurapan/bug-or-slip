# Bug or Slip

**Find the rule behind a child's wrong answers.**

![Bug or Slip main interface](submission/screenshots/01-home-evidence.png)

- **Live App:** https://bug-or-slip.vercel.app
- **Demo Video:** *(YouTube link will be added after upload)* — local recording: [submission/video.mp4](submission/video.mp4) ([captions.srt](submission/captions.srt))
- **Track:** AI + Education (ForgeHacks December 2026)

---

## Try this in 30 seconds

1. Open https://bug-or-slip.vercel.app (no login required).
2. Click **"One answer, several reasons"** (`50 − 38 = 28`). Notice how 28 distinct rules explain that single wrong answer.
3. Answer the suggested high-entropy follow-up question in **2. The evidence** (or click **"Two bugs at once"** and verify the locked blue prediction).
4. Click **"Says one thing, does another"** to see the child's words (`"i borrowed one ten..."`) compared against their math (`Words and work disagree`).
5. Click **"Just slips"** to see the engine refuse to guess (`NO_SINGLE_RULE`).
6. Open **"Try to fool it"**, pick a hidden rule, and watch the engine isolate and confirm it without ever seeing the secret.

---

## The Problem

A red X tells a teacher or parent that `50 − 38 = 28` is wrong, but not **why**. A child might be making a random slip (careless arithmetic), or they might be consistently executing a wrong rule (a "buggy" subtraction procedure). Those two cases need completely different help: a slip needs attention, while a systematic bug needs targeted re-teaching of one specific step.

---

## How It Works

```mermaid
flowchart LR
  A["Child's work (1-12 problems)"] --> B["Exact filter over 76 behaviors"]
  B -->|0 left| C["NO_SINGLE_RULE (likely slip or unknown bug)"]
  B -->|2+ left| D["Pick max-entropy next question"]
  D --> A
  B -->|1 left| E["Lock prediction on new problem"]
  E -->|Matches & >=2 errors| F["CONFIRMED + micro-lesson"]
  E -->|Refuted| B
  W["Child's words (optional)"] --> G["Groq gpt-oss-120b -> 1 of 14 IDs"]
  G --> H["Code compares words vs math"]
```

1. **Precomputed behavior space:** All `405` combinations of 5 column-subtraction features (`small`, `zero`, `after`, `owedZero`, `blank`) are clustered at build time across all `499,455` pairs (`10 ≤ a ≤ 999`, `1 ≤ b ≤ a`) into **76** distinct behaviors.
2. **Exact elimination:** Any behavior that disagrees with even one answer is crossed out.
3. **Information-theoretic questioning:** When multiple behaviors survive, the engine selects the unused problem with maximum Shannon entropy across surviving predictions.
4. **Locked-prediction confirmation:** When one candidate remains, the engine locks a prediction on a new problem where the rule makes an error. `CONFIRMED` requires at least 2 explained errors and a matching prediction.

---

## What AI Does and What It Is Not Allowed to Do

| Component | Owner | Guarantee |
|---|---|---|
| Rule search, filtering, entropy question selection, all arithmetic, status | **Deterministic TypeScript (`src/core/`)** | Exact within the 76-behavior library |
| Classifying child's explanation (`POST /api/words`) | **LLM (`openai/gpt-oss-120b` via Groq)** | Output restricted to 14 fixed belief IDs; words **never** filter rules |
| Micro-lesson after `CONFIRMED` (`POST /api/lesson`) | **LLM + strict code screener** | Rejects digits, number words, HTML, judgmental words, >45 words; falls back to `Standard text` |

---

## Why We Took Rule Search Away From the LLM

Initially, we tested asking `openai/gpt-oss-120b` directly to infer the subtraction bug from examples. It produced inconsistent rules, misidentified multi-bug rules, and struggled to isolate the exact procedure. (Our first benchmark run was also spoiled by a token limit where reasoning consumed `max_tokens: 500` and returned empty replies; we fixed the budget, tracked `no_answer` separately from `unclear`, and re-ran.) In our 24-student comparison (`eval/results/eval-e.json`) using the exact same 5 starting answers and rule catalog, the LLM got **3 / 24** right, **5 / 24** confidently wrong, **16 / 24** `unclear`, and **0** no-reply, while our deterministic engine identified **24 / 24** right on the exact same 5 answers.

So we drew a hard boundary: **code owns every number and every diagnosis; the LLM only translates between natural language and fixed IDs.**

---

## Evaluations

All results are saved in `eval/results/` with timestamps, seeds, and code versions:

| Eval | Scope | Result | Honest Limitation |
|---|---|---|---|
| **A. Known rules** (`eval-a.json`) | All 67 behaviors (1–3 deviations), 5 starting problems | **67 / 67** confirmed right, **0** wrong, max **1** extra question | Tests only rules inside our 5-feature library |
| **B. Random slips** (`eval-b.json`) | 1,800 simulated students (3 seeds × p={0.3, 0.6}) | **3 / 1,800 (0.17%)** false `CONFIRMED` | All 3 occurred at p=0.3 when two consecutive random `+100` slips matched `owedZero=nineStop` or `blank=ignoreOwed` |
| **C. Out-of-library rules** (`eval-c.json`) | 10 custom rules written before running the engine | **10 / 10** rejected (`NO_SINGLE_RULE`), **0 / 10** false `CONFIRMED` | Small hand-written suite (10 rules) |
| **D. Child's words** (`eval-d.json`) | 20 tuning + 20 held-out phrases (batches of 10) | **19 / 20** tuning, **19 / 20** held-out | Synthetic AI-authored phrases, not real children |
| **E. Same-data LLM vs Engine** (`eval-e.json`) | 24 students from A, same 5 starting answers | LLM: **3 / 24** right, **5 / 24** wrong, **16 / 24** `unclear`, **0** no reply; Engine: **24 / 24** right | Separate run with clarifying questions: Engine **24 / 24** (`max 1` extra) |

---

## Run Locally & Test

```bash
npm install
npm run build        # builds behaviors.json + TypeScript + Vite bundle
npm test             # runs unit tests (Vitest)
npm run test:e2e     # runs Playwright Chromium E2E tests
```

To enable live Groq endpoints locally, copy `.env.example` to `.env` and add `GROQ_API_KEY`. Without a key (or on Groq 429/5xx), the diagnostic engine continues working and falls back to `Standard text` lessons.

*Note on API rate limiting:* `/api/words` and `/api/lesson` use an in-memory per-IP rate limiter and cache. Because serverless function memory is ephemeral across cold starts, this is a best-effort guard, not a durable security boundary.

---

## Prior Work

- **BUGGY** (Brown & Burton, 1978, [DOI: 10.1207/s15516709cog0202_4](https://doi.org/10.1207/s15516709cog0202_4)): pioneered procedural bug diagnosis in subtraction.
- **MalruleLib** ([arXiv:2601.03217](https://arxiv.org/abs/2601.03217)): library of mathematical malrules for automated diagnosis.
- **Eedi** ([Microsoft feature](https://news.microsoft.com/source/features/ai/eedi-online-math-quiz/)): diagnostic math quizzes at scale.

Bug or Slip focuses on a transparent, interactive workflow where a diagnosis can be challenged live, verified by a locked prediction, compared against a child's words, and honestly refused when no single rule fits.

---

## Limitations

- Covers 3-digit column subtraction (`0 ≤ b ≤ a ≤ 999`) only.
- Search is complete **only** within our 405-rule (76-behavior) library.
- All evaluation phrases and simulated students are synthetic; the tool has not been tested in a classroom.

---

## Disclosure & License

Code, tests, and evaluation scripts were created during ForgeHacks December 2026 with assistance from AI coding agents. Released under the [MIT License](LICENSE).
