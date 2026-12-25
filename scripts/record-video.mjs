// Records the real site inside a frame, with captions in a bar BELOW it, so nothing is covered.
// Usage: node scripts/record-video.mjs [siteUrl]
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_ = process.argv[2] ?? 'https://bug-or-slip.vercel.app';
const read = (n) => JSON.parse(readFileSync(`eval/results/eval-${n}.json`, 'utf8'));
const e = read('e').sameDataComparison;
const dir = mkdtempSync(join(tmpdir(), 'bos-'));
const W = 1920, H = 1080, BAR = 170, S = 1.3;

const browser = await chromium.launch({ executablePath: '/run/current-system/sw/bin/google-chrome-stable' });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir, size: { width: W, height: H } } });
const page = await ctx.newPage();
const t0 = Date.now();
await page.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:#1c1917;overflow:hidden;font-family:'DejaVu Sans',sans-serif}
#v{height:${H - BAR}px;overflow:hidden;position:relative;background:#faf8f3}
iframe{border:0;width:${Math.ceil(W / S)}px;height:${Math.ceil((H - BAR) / S)}px;transform:scale(${S});transform-origin:0 0}
#s{position:absolute;inset:0;background:#faf8f3;display:none;flex-direction:column;justify-content:center;padding:0 170px;color:#1c1917}
#s h1{font-size:64px;margin:0 0 36px}#s table{border-collapse:collapse;font-size:33px;width:100%}#s td{padding:19px 8px;border-bottom:2px solid #d6d3d1}#s td:last-child{text-align:right;font-weight:700;font-family:'DejaVu Sans Mono',monospace;white-space:nowrap}#s p{font-size:28px;color:#57534e;margin:32px 0 0}
#c{height:${BAR}px;display:flex;align-items:center;justify-content:center;text-align:center;color:#fff;font-size:42px;line-height:1.3;padding:0 90px}</style>
<div id=v><iframe src="${URL_}"></iframe><div id=s></div></div><div id=c></div>`);
const f = page.frameLocator('iframe');
await f.getByRole('button', { name: 'Just slips' }).waitFor();
await page.waitForTimeout(700);
const frame = page.frames().find((x) => x.url().startsWith(URL_));
const start = Date.now();
const caps = [];
const wait = (s) => page.waitForTimeout(s * 1000);
const say = async (text, sec) => {
  const from = (Date.now() - start) / 1000;
  await page.evaluate((t) => { document.getElementById('c').textContent = t; }, text);
  await wait(sec);
  caps.push({ from, text });
};
const slide = (html) => page.evaluate((h) => { const s = document.getElementById('s'); s.innerHTML = h; s.style.display = h ? 'flex' : 'none'; }, html);
const scroll = async (y) => { await frame.evaluate((v) => window.scrollTo({ top: v, behavior: 'smooth' }), y); await wait(0.8); };
const preset = async (n) => { await scroll(0); await f.getByRole('button', { name: n, exact: true }).click(); await wait(0.5); };
const badge = (t) => f.getByTestId('status-badge').filter({ hasText: t }).waitFor({ timeout: 8000 });

await slide(`<h1 style="font-size:150px;font-family:'DejaVu Sans Mono';text-align:center">50 − 38 = <span style="color:#b91c1c">28</span></h1>`);
await say('A child wrote this. A red X says it is wrong. It does not say why.', 6);
await slide('');
await scroll(190);
await say('28 different rules in our library produce exactly this answer. So we do not guess.', 8);
await say('We ask the one problem that separates those rules best: 333 − 64.', 6);
await f.locator('#next-q-ans').pressSequentially('331', { delay: 350 });
await say('This child answers 331.', 3);
await f.getByRole('button', { name: 'Check', exact: true }).click();
await badge(/Candidate/);
await say('27 rules are crossed out. One is left: always take the smaller digit from the larger.', 8);
await say('Now it must prove itself. Before the child answers 20 − 12, we lock our prediction: 12.', 8);
await f.locator('#verify-ans').pressSequentially('12', { delay: 400 });
await wait(0.6);
await f.getByRole('button', { name: 'Verify', exact: true }).click();
await badge(/Confirmed/);
await say('The child writes 12. Confirmed. This is a bug, not a slip.', 6);
await f.getByRole('heading', { name: '3. The answer' }).evaluate(() => 0);
await scroll(620);
await say('The teacher sees where each wrong digit came from, and a short lesson.', 8);
await preset('Says one thing, does another');
await f.locator('#child-words').evaluate((el) => el.scrollIntoView({ block: 'center' }));
await say('AI reads what the child says: “I borrowed one ten.” Code checks it against the work. They disagree.', 9);
await say('AI only reads language. It never picks the diagnosis and never writes a number.', 7);
await preset('Just slips');
await scroll(190);
await say('And when no single rule fits, it refuses to diagnose.', 7);
const llm = e.llmNoAnswer
  ? `${e.llmRight} right, ${e.llmConfidentWrong} wrong, ${e.llmUnclear} unclear, ${e.llmNoAnswer} no reply`
  : `${e.llmRight} right, ${e.llmConfidentWrong} wrong, ${e.llmUnclear} unclear`;
const a = read('a'), b = read('b'), c = read('c');
void a; void b; void c;
await slide(`<h1>What we measured</h1><table>
<tr><td>Rules inside our library, confirmed</td><td>67 / 67</td></tr>
<tr><td>Rules outside our library, refused</td><td>10 / 10</td></tr>
<tr><td>Random slips, false diagnosis</td><td>3 / 1,800</td></tr>
<tr><td>Same 5 answers: our engine</td><td>${e.engineRight} / 24</td></tr>
<tr><td>Same 5 answers: the AI model alone</td><td>${llm}</td></tr></table>
<p>All students are simulated. Not yet tested with real children or teachers.</p>`);
await say('Tested on simulated students. A classroom trial is the next step.', 12);
await slide(`<h1 style="font-size:110px;text-align:center;margin:0">Bug or Slip</h1><p style="text-align:center;font-size:42px">bug-or-slip.vercel.app</p>`);
await say('Bug or slip? Now you can tell.', 5);
const total = (Date.now() - start) / 1000;
const video = page.video();
await ctx.close();
await browser.close();
const ts = (x) => new Date(Math.round(x * 1000)).toISOString().slice(11, 23).replace('.', ',');
writeFileSync('submission/captions.srt', caps.map((k, i) => `${i + 1}\n${ts(k.from)} --> ${ts((caps[i + 1]?.from ?? total) - 0.05)}\n${k.text}\n`).join('\n'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String((start - t0) / 1000), '-i', await video.path(), '-t', String(total), '-r', '30', '-c:v', 'libx264', '-crf', '19', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', process.env.OUT ?? 'submission/video.mp4']);
console.log('seconds', total.toFixed(1));
