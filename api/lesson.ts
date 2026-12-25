import { BEHAVIORS } from '../src/core/behaviors.js';
import { describeRulePlain } from '../src/core/explain.js';
import { getFallbackLesson, validateLessonResponse } from '../src/core/lesson.js';
import {
  type ApiRequest,
  type ApiResponse,
  callGroqChat,
  getClientIp,
  isRateLimited,
  readJsonBody,
  sendJson,
} from './_shared.js';

const LESSON_SYSTEM_PROMPT = `You write a short, encouraging micro-lesson for a child who has a specific subtraction misconception.

Strict rules you MUST follow:
1. Respond with ONLY a JSON object with exactly 3 string keys: "praise", "idea", "ask".
2. NO digits (0-9) and NO number words (zero, one, two, three, four, five, six, seven, eight, nine, ten, etc.) anywhere in any field.
3. NO judgmental words (never use lazy, stupid, careless, bad at, dumb, sloppy).
4. Each field must be at most 40 words.
5. NO HTML tags, NO markdown, NO extra keys.
6. "praise": note what the child is doing consistently. "idea": one clear idea to fix the step. "ask": one gentle question for the child.`;

const cache = new Map<string, { praise: string; idea: string; ask: string }>();

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    sendJson(res, 429, { error: 'Rate limit exceeded' });
    return;
  }

  const body = await readJsonBody(req);
  if (!body || typeof body.ruleId !== 'string') {
    sendJson(res, 400, { error: 'Missing ruleId' });
    return;
  }

  const entry = BEHAVIORS.find((b) => b.id === body.ruleId);
  if (!entry) {
    sendJson(res, 400, { error: 'Unknown ruleId' });
    return;
  }

  const fallback = getFallbackLesson(entry.rule);
  const cached = cache.get(entry.id);
  if (cached) {
    sendJson(res, 200, { lesson: cached, source: 'Written by AI, screened by code' });
    return;
  }

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    sendJson(res, 200, { lesson: fallback, source: 'Standard text' });
    return;
  }

  const desc = describeRulePlain(entry.rule).join(' ');
  const groq = await callGroqChat(
    LESSON_SYSTEM_PROMPT,
    `Misconception ID: ${entry.id}\nDescription: ${desc}`,
    apiKey
  );

  if (!groq.ok) {
    sendJson(res, 200, { lesson: fallback, source: 'Standard text' });
    return;
  }

  const lesson = validateLessonResponse(groq.content);
  if (!lesson) {
    sendJson(res, 200, { lesson: fallback, source: 'Standard text' });
    return;
  }

  if (cache.size < 100) cache.set(entry.id, lesson);
  sendJson(res, 200, { lesson, source: 'Written by AI, screened by code' });
}
