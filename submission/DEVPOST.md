# Devpost Submission — Bug or Slip

## Title
Bug or Slip

## Tagline (199 chars max)
Find the rule behind a child's wrong subtraction answers, then prove it with a prediction.

## Track
AI + Education

## Links
- **Live App:** https://bug-or-slip.vercel.app
- **GitHub Repository:** https://github.com/amurapan/bug-or-slip
- **Demo Video:** *(YouTube link will be added after upload; local file: `submission/video.mp4`)*

## Inspiration
When a child writes `50 − 38 = 28`, a red X only says the answer is wrong—not why. A careless slip and a consistent wrong habit ("I always take the smaller digit from the bigger one") look identical on a single problem, yet they need completely different help. We wanted a simple browser tool that lets any teacher or parent see what rule a child is following, test it on one more problem, and know for sure whether it is a repeatable bug or just a slip.

## What it does
Bug or Slip takes 1–12 three-digit column subtraction problems (`0–999`), filters an exact library of **76 distinct behaviors** (clustered from 405 combinations of 5 column rules), and:
1. Picks the **highest-entropy next question** when multiple rules still fit.
2. Locks a **prediction before testing** when one candidate remains, reaching **Confirmed** only after at least two explained errors and a matching prediction.
3. Refuses to guess (**No single rule**) when answers are inconsistent slips or outside the library.
4. Optionally classifies what the child said (`What did the child say?`) into 14 fixed belief IDs using Groq (`openai/gpt-oss-120b`), comparing words against math without ever letting words alter the mathematical candidate set.
5. Generates a screened 3-part micro-lesson (praise, one idea, one question) with zero digits or judgmental language, falling back to verified standard text if screening fails.

## How we built it
- **Deterministic Core (`src/core/`):** TypeScript engine with build-time exact equivalence clustering over all `499,455` pairs (`10 ≤ a ≤ 999`, `1 ≤ b ≤ a`), Shannon-entropy question selection, column-by-column trace, and zero network/React imports.
- **Bounded LLM Layer (`api/words.ts`, `api/lesson.ts`):** Vercel serverless functions calling Groq `openai/gpt-oss-120b` (`reasoning_effort: "low"`), strict JSON extraction, schema/regex screening, and graceful fallback so diagnosis always works offline or under rate limits.
- **Notebook UI:** React + TypeScript + Tailwind CSS styled like grid notebook paper with monospace digits, teacher-pen red, prediction blue, 4 one-click presets, and a **Try to fool it** hidden-rule simulator.

## Challenges we ran into
Our biggest technical lesson was taking rule search **away** from the LLM. When we asked `openai/gpt-oss-120b` to infer subtraction rules directly from 5 examples in a 24-student benchmark, it got **3 / 24** right, **5 / 24** confidently wrong, **16 / 24** `unclear`, and **0** no-reply, whereas our exact engine solved **24 / 24** on the exact same 5 starting answers. (Our very first benchmark run was also spoiled by a token limit where reasoning consumed `max_tokens: 500` and left empty replies counted as `unclear`; we raised the token budget, separated `no_answer` from `unclear`, and re-ran cleanly.) Keeping the LLM strictly for natural-language classification and screened micro-lessons made the system both faster and mathematically honest.

## Accomplishments that we're proud of
- **67 / 67** in-library behaviors (1–3 deviations) confirmed in at most **1** extra question (`eval-a.json`).
- **10 / 10** out-of-library rules cleanly rejected as `NO_SINGLE_RULE` with **0** false `CONFIRMED` (`eval-c.json`).
- **3 / 1,800 (0.17%)** false `CONFIRMED` across 1,800 simulated random-slip students (`eval-b.json`), transparently documented.
- **19 / 20** on both tuning and held-out synthetic child-word phrases (`eval-d.json`).

## What we learned
Deterministic search + information theory beats prompting an LLM on small discrete hypothesis spaces, and honest refusal (`NO_SINGLE_RULE`) is just as important as getting a diagnosis right.

## What's next
Expanding beyond 3-digit subtraction to multi-digit addition/multiplication, and running classroom trials with elementary teachers to validate real-world phrasing.

## Built with
TypeScript, React, Vite, Tailwind CSS, Vitest, Playwright, Vercel Serverless Functions, Groq (`openai/gpt-oss-120b`).

## Disclosure & Limitations
- Code, tests, and evaluation scripts were built during ForgeHacks December 2026 with AI coding agents.
- Limited to column subtraction (`0–999`), synthetic evaluation data, and rules expressible inside our 405-rule library; not yet tested in classrooms.
