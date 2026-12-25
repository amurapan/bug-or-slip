# Bug or Slip — Журнал состояния

## Текущий этап
Финальная проверка и завершение.

## Выполнено и проверено
- [x] **Движок (`src/core/`)**: перенесён с `reference/engine.mjs` на TypeScript, без импортов React/сети/LLM.
- [x] **Кластеризация поведений (`scripts/build-behaviors.ts`)**: точная проверка на всех 499 455 парах `10 ≤ a ≤ 999, 1 ≤ b ≤ a` -> 405 правил сведены к **76** различным поведениям (`1/12/29/26/8/0`).
- [x] **Unit-тесты (`tests/core.test.ts`)**: 11/11 пройдены (`npm test`).
- [x] **Измерения A–C (`eval/eval-abc.ts`)**:
  - A (`eval-a.json`): 67/67 правил (1–3 отклонения) подтверждены верно, 0 ошибок, max 1 доп. вопрос.
  - B (`eval-b.json`): 1800 симулированных учеников (3 seed × p=0.3/0.6) -> 3/1800 (0.17%) ложных `CONFIRMED` (при p=0.3 из-за двух подряд случайных сбоев `+100`).
  - C (`eval-c.json`): 10/10 правил вне библиотеки отвергнуты (`NO_SINGLE_RULE`), 0/10 ложных `CONFIRMED`.
- [x] **LLM API (`api/words.ts`, `api/lesson.ts`) и измерения D–E (`eval/eval-de.ts`)**:
  - D (`eval-d.json`): 19/20 tuning, 19/20 held-out (синтетические фразы, пакеты по 10).
  - E (`eval-e.json`): на тех же 5 стартовых ответах 24 учеников: `gpt-oss-120b` — 0/24 верно (24 `unclear`), движок — 24/24 верно (0 ложных). С уточняющими вопросами: 24/24 `CONFIRMED`, max 1 доп. вопрос.
- [x] **Интерфейс и E2E (`tests/e2e.spec.ts`)**: сборка `npm run build` и Playwright-тесты в Chromium пройдены, на 360px нет горизонтального скролла, ключа в `dist/` нет.
- [x] **Production (Vercel)**: выложено на `https://bug-or-slip.vercel.app`, проверены `GET /` (200), `POST /api/words` (200), `POST /api/lesson` (200), все 4 примера, `Try to fool it`, мобильная ширина 360px.
- [x] **Материалы (`README.md`, `submission/`)**: README, `DEVPOST.md`, `VIDEO_SCRIPT.md`, `captions.srt`, обложка `1500×1000`, 5 скриншотов и видео `submission/video.mp4` (140 с).

## Не проверено / Ограничения
- Не проверялось реальными учителями и школьниками (все данные синтетические).
- GitHub remote `git@github.com:amurapan/bug-or-slip.git` требует создания/доступа владельца (инструкция в `HUMAN_STEPS_RU.md`).
- Загрузка видео и отправка формы Devpost выполняются владельцем.
