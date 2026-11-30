// 브라우저 기반 검증 (로컬 전용, Playwright 필요)
//   node tests/e2e.mjs            → GitHub Pages와 같은 하위 경로(/rl_learning_widgets/)로 서빙하여 검사
//   CHROME=/path/to/chrome node tests/e2e.mjs
// 스크린샷은 tests/screenshots/ 에 저장된다. (gitignore 대상)
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

let chromium;
try { ({ chromium } = await import('playwright')); }
catch { ({ chromium } = await import('/opt/npm-tools/node_modules/playwright/index.mjs')); }

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PREFIX = '/rl_learning_widgets';
const SHOTS = join(ROOT, 'tests/screenshots');
await mkdir(SHOTS, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (!p.startsWith(PREFIX + '/')) { res.writeHead(404); return res.end('outside subpath'); }
  p = p.slice(PREFIX.length);
  if (p.endsWith('/')) p += 'index.html';
  const file = join(ROOT, p);
  if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(await readFile(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}${PREFIX}/`;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : existsSync('/usr/bin/google-chrome') ? { executablePath: '/usr/bin/google-chrome' } : {});
const results = [];
function check(name, ok, detail = '') { results.push({ name, ok: !!ok, detail }); }

async function open(path, { width = 1000, scheme = 'light' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(PREFIX + '/', '') });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('requestfailed', (r) => errors.push('requestfailed ' + r.url()));
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(BASE + path);
  await page.waitForLoadState('networkidle');
  return { page, ctx, errors };
}

const setRange = (page, id, v) => page.evaluate(([id, v]) => {
  const el = document.getElementById(id); el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true }));
}, [id, v]);
const setNumber = (page, id, v) => page.fill(`input[data-for="${id}"]`, String(v));
const text = (page, sel) => page.locator(sel).innerText();
const bodyHasBadValues = (page) => page.evaluate(() => /\bNaN\b|undefined|Infinity/.test(document.body.innerText));
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

const WIDGETS = ['bellman-max', 'bellman-expectation', 'discount-convergence', 'bootstrapping'].map((s) => `lectures/lecture-07/${s}.html`);

/* ---------- generic: all widgets × (standalone/embed) × (desktop/mobile) × (light/dark) ---------- */
for (const w of WIDGETS) {
  const slug = w.split('/').pop().replace('.html', '');
  for (const embed of [false, true]) for (const width of [1000, 375]) for (const scheme of ['light', 'dark']) {
    const tag = `${slug} ${embed ? 'embed' : 'standalone'} ${width}px ${scheme}`;
    const { page, ctx, errors } = await open(w + (embed ? '?embed=true' : ''), { width, scheme });
    check(`${tag}: console/network errors 없음`, errors.length === 0, errors.join(' | '));
    check(`${tag}: 가로 스크롤 없음`, await noHScroll(page));
    check(`${tag}: NaN/undefined 표시 없음`, !(await bodyHasBadValues(page)));
    if (embed) {
      const hidden = await page.evaluate(() => ['.site-header', '.site-footer', '.breadcrumb', '.standalone-only']
        .every((s) => Array.from(document.querySelectorAll(s)).every((e) => getComputedStyle(e).display === 'none')));
      check(`${tag}: header/footer/back link/설명 숨김`, hidden);
    } else {
      check(`${tag}: 메인 페이지 링크 표시`, await page.locator('.breadcrumb a').isVisible());
    }
    if (scheme === 'dark') {
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      check(`${tag}: dark 배경 적용`, bg === 'rgb(25, 25, 25)', bg);
    }
    await page.screenshot({ path: join(SHOTS, `${slug}-${embed ? 'embed' : 'std'}-${width}-${scheme}.png`), fullPage: true });
    await ctx.close();
  }
}

/* ---------- Widget 01 ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[0]);
  const stats = () => text(page, '#stats');
  let s = await stats();
  check('W01 초기값 Q(A)=8.20, Q(B)=5.80, greedy A', s.includes('8.20') && s.includes('5.80') && /Greedy action\s*A/.test(s), s);
  check('W01 수식과 결과 일치 (eq-qa = 8.20)', (await text(page, '#eq-qa')).endsWith('8.20'));
  await setRange(page, 'x', 0); await setRange(page, 'y', 10);
  s = await stats();
  check('W01 x=0,y=10 → Q(A)=1.00, Q(B)=13.00, greedy B', s.includes('1.00') && s.includes('13.00') && /Greedy action\s*B/.test(s), s);
  await setRange(page, 'x', 10); await setRange(page, 'y', 0);
  s = await stats();
  check('W01 x=10,y=0 → Q(A)=10.00, greedy A', s.includes('10.00') && /Greedy action\s*A/.test(s), s);
  await setNumber(page, 'x', 10); await setNumber(page, 'y', 6.666666666666667);
  s = await stats();
  check('W01 numeric input으로 Tie (x−y=10/3) 표시', /Tie/.test(s) && /Tie/.test(await text(page, '#status-badge')), s);
  await setNumber(page, 'x', 99);
  check('W01 범위 밖 numeric input은 invalid 표시 후 무시', (await page.getAttribute('input[data-for="x"]', 'aria-invalid')) === 'true' && (await stats()).includes('Tie'));
  await page.click('#reset');
  s = await stats();
  check('W01 Reset → 초기값 복원', s.includes('8.20') && (await page.inputValue('#x')) === '8' && (await page.inputValue('#y')) === '2', s);
  check('W01 상호작용 중 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 02 ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[1]);
  const stats = () => text(page, '#stats');
  check('W02 초기값 E=4.800, Q=5.320', (await stats()).includes('4.800') && (await stats()).includes('5.320'));
  const probs = () => page.evaluate(() => [0, 1, 2].map((i) => parseFloat(document.querySelector(`input[data-for="p${i}"]`).value)));
  await setRange(page, 'p0', 1);
  let p = await probs();
  check('W02 P1=1 → P2=P3=0, 합 1', p[0] === 1 && p[1] === 0 && p[2] === 0, JSON.stringify(p));
  check('W02 P1=1 → Q = 1 + 0.9×10 = 10.000', (await stats()).includes('10.000'));
  await setRange(page, 'p1', 0.3);
  p = await probs();
  check('W02 나머지가 0일 때 균등 분배 (0.70/0.30/0.00?)', Math.abs(p.reduce((a, b) => a + b) - 1) < 1e-9, JSON.stringify(p));
  for (const v of [0, 0.37, 0.99, 0.01]) {
    await setRange(page, 'p2', v);
    p = await probs();
    check(`W02 P3=${v} 설정 후 Σ=1`, Math.abs(p.reduce((a, b) => a + b) - 1) < 1e-9 && p.every((x) => x >= 0), JSON.stringify(p));
  }
  const tableTotal = await text(page, '#calc-table tr.is-total');
  const statE = (await stats()).match(/E\[V\(s′\)\]\s*([−\d.]+)/);
  check('W02 표의 E[V]와 결과 카드의 E[V] 일치', statE && tableTotal.includes(statE[1]), tableTotal + ' / ' + (statE && statE[1]));
  await setRange(page, 'gamma', 0); await setRange(page, 'r', -5);
  check('W02 γ=0, r=−5 → Q=−5.000', (await stats()).includes('−5.000'));
  await page.click('#uniform');
  p = await probs();
  check('W02 균등 분배 버튼', JSON.stringify(p) === '[0.33,0.33,0.34]', JSON.stringify(p));
  await page.click('#reset');
  check('W02 Reset → 초기값 복원', (await stats()).includes('5.320'));
  check('W02 상호작용 중 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 03 ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[2]);
  const stats = () => text(page, '#stats');
  check('W03 초기값: V∞=10.0000, k=50', (await stats()).includes('10.0000') && (await stats()).includes('50 / 50'));
  await setRange(page, 'gamma', 1);
  check('W03 γ=1, r=1 → 발산 표시, V∞ 정의 안 됨', (await text(page, '#status')).includes('발산') && (await stats()).includes('정의 안 됨'));
  check('W03 γ=1 → V_50 = 50.0000', (await stats()).includes('50.0000'));
  check('W03 γ=1 → NaN/Infinity 없음', !(await bodyHasBadValues(page)));
  await setRange(page, 'r', 0);
  check('W03 γ=1, r=0 → 변화 없음 표시', (await text(page, '#status')).includes('변화 없음'));
  await setRange(page, 'gamma', 0); await setRange(page, 'r', 2);
  check('W03 γ=0 → V∞ = r = 2.0000, 1 iter', (await stats()).includes('2.0000') && (await stats()).includes('1 iter'));
  await setRange(page, 'gamma', 0.99); await setRange(page, 'K', 200); await setRange(page, 'v0', -20); await setRange(page, 'r', -2);
  check('W03 극값 (γ=.99, K=200, V0=−20, r=−2) 정상', !(await bodyHasBadValues(page)) && (await stats()).includes('−200.0000'));
  await setRange(page, 'K', 20);
  await page.click('#play');
  await page.waitForTimeout(250);
  const mid = await stats();
  check('W03 Play 중 k < K', /\b(\d+) \/ 20/.test(mid) && parseInt(mid.match(/(\d+) \/ 20/)[1], 10) < 20, mid);
  await page.waitForTimeout(2500);
  check('W03 Play 완료 후 자동 정지 (k = K)', (await stats()).includes('20 / 20') && (await text(page, '#play')).includes('Play'));
  await page.click('#reset');
  check('W03 Reset → 초기값 복원', (await stats()).includes('50 / 50') && (await stats()).includes('10.0000'));
  check('W03 상호작용 중 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 04 ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[3]);
  const cells = () => page.evaluate(() => Array.from(document.querySelectorAll('#chain .cell__value')).map((e) => e.textContent));
  check('W04 초기값 모두 0, ◀ 비활성', (await cells()).every((v) => v === '0.000') && await page.isDisabled('#back'));
  for (let i = 0; i < 3; i++) await page.click('#fwd');
  let c = await cells();
  check('W04 k=3 → s3,s4,s5 = 0.810, 0.900, 1.000, 나머지 0', JSON.stringify(c) === JSON.stringify(['0.000', '0.000', '0.000', '0.810', '0.900', '1.000', '0.000']), JSON.stringify(c));
  const changed = await page.evaluate(() => Array.from(document.querySelectorAll('#chain .cell')).map((e) => e.classList.contains('is-changed')));
  check('W04 k=3에서 변경 표시는 s3 하나', JSON.stringify(changed) === JSON.stringify([false, false, false, true, false, false, false]), JSON.stringify(changed));
  check('W04 계산식에 k=3, γ×V_2 사용', (await text(page, '#calc')).includes('0.90×0.900 = 0.810'));
  await page.click('#back');
  check('W04 ◀ Step → k=2', (await cells())[4] === '0.900' && (await cells())[3] === '0.000');
  await setRange(page, 'iter', 8);
  c = await cells();
  check('W04 k=8 → 참값 γ^(d−1), fwd 비활성', c[0] === '0.590' && await page.isDisabled('#fwd') && (await text(page, '#stats')).includes('수렴'), JSON.stringify(c));
  await setRange(page, 'gamma', 0);
  c = await cells();
  check('W04 γ=0 → s5만 1', JSON.stringify(c) === JSON.stringify(['0.000', '0.000', '0.000', '0.000', '0.000', '1.000', '0.000']), JSON.stringify(c));
  await page.selectOption('#n', '10');
  check('W04 N=10 → 11칸, iteration 최대 12, k=0으로 초기화', (await cells()).length === 11 && (await page.getAttribute('#iter', 'max')) === '12' && (await page.inputValue('#iter')) === '0');
  await setRange(page, 'gamma', 0.9);
  await setRange(page, 'iter', 12);
  check('W04 N=10, k=12 (max) 반영', (await page.inputValue('#iter')) === '12' && (await cells())[0] === '0.387', JSON.stringify(await cells()));
  check('W04 N=10 mobile 이력 표 포함 NaN 없음', !(await bodyHasBadValues(page)));
  await page.click('#play');
  check('W04 끝에서 Play → k=0부터 재시작', (await page.inputValue('#iter')) === '0');
  await page.waitForTimeout(1600);
  const kNow = parseInt(await page.inputValue('#iter'), 10);
  check('W04 Play 진행', kNow >= 2, String(kNow));
  await page.click('#reset');
  check('W04 Reset → N=6, k=0, γ=0.9', (await cells()).length === 7 && (await page.inputValue('#iter')) === '0' && (await page.inputValue('#gamma')) === '0.9' && (await text(page, '#play')).includes('Play'));
  check('W04 상호작용 중 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- W04 mobile with N=10 (history table width) ---------- */
{
  const { page, ctx } = await open(WIDGETS[3], { width: 375 });
  await page.selectOption('#n', '10'); await setRange(page, 'iter', 12);
  check('W04 375px, N=10, k=12: 가로 스크롤 없음', await noHScroll(page));
  const tableFits = await page.evaluate(() => { const w = document.querySelector('.table-wrap'); return w.scrollWidth <= w.clientWidth + 1; });
  check('W04 375px, N=10: 이력 표가 내부 스크롤 없이 맞음', tableFits);
  await page.screenshot({ path: join(SHOTS, 'bootstrapping-n10-375.png'), fullPage: true });
  await ctx.close();
}

/* ---------- Dashboard ---------- */
for (const width of [1000, 375]) {
  const { page, ctx, errors } = await open('', { width });
  await page.waitForSelector('.card');
  check(`Dashboard ${width}px: 위젯 4개 표시`, (await page.locator('.card').count()) === 4);
  check(`Dashboard ${width}px: 에러 없음`, errors.length === 0, errors.join(' | '));
  check(`Dashboard ${width}px: 가로 스크롤 없음`, await noHScroll(page));
  if (width === 1000) {
    await page.fill('#q', 'argmax');
    check('Dashboard 검색 "argmax" → 1개', (await page.locator('.card').count()) === 1);
    await page.fill('#q', '전파');
    check('Dashboard 한국어 검색 "전파" → 1개', (await page.locator('.card').count()) === 1);
    await page.fill('#q', 'bellman q-function');
    check('Dashboard 다중 검색어 AND', (await page.locator('.card').count()) === 2);
    await page.fill('#q', 'zzzz');
    check('Dashboard 검색 결과 없음 메시지', (await text(page, '#list')).includes('검색 결과가 없습니다'));
    await page.fill('#q', '');
    const embedBtn = page.locator('[data-widget-id="l07-bellman-max"] button', { hasText: 'Embed' });
    await embedBtn.click();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    check('Dashboard Embed URL 복사 = 하위 경로 + ?embed=true', clip === BASE + 'lectures/lecture-07/bellman-max.html?embed=true', clip);
    const urlBtn = page.locator('[data-widget-id="l07-bootstrapping"] button', { hasText: 'URL 복사' }).first();
    await urlBtn.click();
    const clip2 = await page.evaluate(() => navigator.clipboard.readText());
    check('Dashboard 위젯 URL 복사', clip2 === BASE + 'lectures/lecture-07/bootstrapping.html', clip2);
    await page.locator('[data-widget-id="l07-discount-convergence"] a.btn').click();
    await page.waitForLoadState('networkidle');
    check('Dashboard "열기" → 위젯 페이지 이동', page.url() === BASE + 'lectures/lecture-07/discount-convergence.html');
    await page.click('.breadcrumb a');
    await page.waitForSelector('.card');
    check('위젯 → "위젯 목록" 링크로 대시보드 복귀', page.url().startsWith(BASE));
  }
  await page.screenshot({ path: join(SHOTS, `dashboard-${width}.png`), fullPage: true });
  await ctx.close();
}

/* ---------- theme override ---------- */
{
  const { page, ctx } = await open(WIDGETS[0] + '?embed=true&theme=dark', { scheme: 'light' });
  check('?theme=dark 가 OS light 설정보다 우선', (await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(25, 25, 25)');
  await ctx.close();
}

await browser.close();
server.close();

const failed = results.filter((r) => !r.ok);
results.forEach((r) => console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${!r.ok && r.detail ? '  → ' + r.detail : ''}`));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
