# Bug or Slip — Video Script (2:20)

- **0:00–0:15**: `50 − 38 = 28`. "Wrong. But why?"
- **0:15–0:50**: 28 distinct behaviors survive out of 76 (405 rules). Engine picks the highest-entropy follow-up question and crosses out eliminated rules.
- **0:50–1:10**: One candidate remains; prediction is locked before testing; child's answer matches -> `Confirmed` + column trace + screened micro-lesson.
- **1:10–1:30**: `Says one thing, does another`: Groq `gpt-oss-120b` classifies child's words into 1 of 14 IDs; code reports `Words and work disagree` without altering the candidate set.
- **1:30–1:45**: `Just slips`: mixed errors -> `NO_SINGLE_RULE` (honest refusal).
- **1:45–2:10**: Real evaluation results from `eval/results/` (67/67 in-library, 10/10 out-of-library rejected, 3/1800 false confirmed on random slips, 19/20 held-out words, 24/24 engine vs 0/24 LLM on same 5 starting answers).
- **2:10–2:20**: Title, `https://bug-or-slip.vercel.app`, "Bug or slip? Now you can tell."
