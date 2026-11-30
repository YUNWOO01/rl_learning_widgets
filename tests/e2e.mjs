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

const WIDGETS = ['bellman-max', 'bellman-expectation', 'discount-convergence', 'bootstrapping',
  'max-argmax-function', 'max-argmax-actions', 'value-iteration', 'curse-of-dimensionality', 'function-approximation', 'bellman-target-regression'].map((s) => `lectures/lecture-07/${s}.html`);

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

/* ---------- Widget 05: max-argmax-function ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[4]);
  const pair = () => text(page, '#pair');
  let p = await pair();
  check('W05 초기 max = 5.00, argmax = x = 3.00, f(1) = 1.00', p.includes('5.00') && p.includes('x = 3.00') && /현재 출력 f\(x\)\s*1\.00/.test(p), p);
  await page.click('#to-argmax');
  check('W05 x를 argmax로 → f(x) = max 배지', (await text(page, '#eq-fx')).includes('x = argmax') && /현재 출력 f\(x\)\s*5\.00/.test(await pair()));
  await setRange(page, 'b', -5); await setRange(page, 'a', 7);
  p = await pair();
  check('W05 b=−5, a=7 → max −5.00, argmax 7.00', p.includes('−5.00') && p.includes('x = 7.00'), p);
  await setRange(page, 'x', -2);
  check('W05 x=−2 → f = −86.00 (그래프 밖이어도 NaN 없음)', (await pair()).includes('−86.00') && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('W05 Reset', (await pair()).includes('x = 3.00') && (await page.inputValue('#x')) === '1');
  check('W05 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 06: max-argmax-actions ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[5]);
  const res = () => text(page, '#results');
  let r = await res();
  check('W06 초기 max = 8.0, argmax = Right', /8\.0\s*반환: 숫자/.test(r) && /Right →/.test(r), r);
  await page.click('#tie');
  r = await res();
  check('W06 동률 → {Down, Right}, max 8.0', r.includes('{Down, Right}') && r.includes('Tie') && r.includes('8.0'), r);
  for (const id of ['up', 'down', 'left', 'right']) await setRange(page, 'q-' + id, 0);
  r = await res();
  check('W06 모두 0 → 4개 동률, max 0.0', r.includes('{Up, Down, Left, Right}') && r.includes('0.0'), r);
  for (const id of ['up', 'down', 'left', 'right']) await setRange(page, 'q-' + id, 10);
  check('W06 모두 10 → max 10.0', (await res()).includes('10.0'));
  await setRange(page, 'q-left', 9.5); await setRange(page, 'q-up', 9.5); await setRange(page, 'q-down', 9.5);
  check('W06 Right만 10 → argmax Right', /Right →/.test(await res()) && !(await res()).includes('Tie'));
  const bars = await page.evaluate(() => Array.from(document.querySelectorAll('#bars rect')).map((r) => r.getAttribute('class')));
  check('W06 막대 색: 최댓값만 green', JSON.stringify(bars) === JSON.stringify(['fill-blue', 'fill-blue', 'fill-blue', 'fill-green']), JSON.stringify(bars));
  await page.click('#reset');
  check('W06 Reset', /Right →/.test(await res()) && (await page.inputValue('#q-down')) === '5');
  check('W06 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 07: value-iteration ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[6]);
  const vals = () => page.evaluate(() => Array.from(document.querySelectorAll('#grid .gw__cell')).map((c) => (c.querySelector('.gw__value') || {}).textContent || 'G'));
  const arrows = (i) => page.evaluate((i) => Array.from(document.querySelectorAll('#grid .gw__cell')[i].querySelectorAll('.gw__arrow')).map((a) => a.textContent).join(''), i);
  check('W07 k=0 모두 0, (0,0) 4방향 동률', (await vals()).slice(0, 8).every((v) => v === '0.000') && (await arrows(0)) === '↑↓←→');
  check('W07 k=0 goal 위 state는 ↓', (await arrows(5)) === '↓');
  await page.click('#fwd');
  let v = await vals();
  check('W07 k=1 → goal 인접 2칸만 1.000 (synchronous)', JSON.stringify(v) === JSON.stringify(['0.000', '0.000', '0.000', '0.000', '0.000', '1.000', '0.000', '1.000', 'G']), JSON.stringify(v));
  for (let i = 0; i < 3; i++) await page.click('#fwd');
  v = await vals();
  check('W07 k=4 → (0,0)=0.729, (1,1)=0.900', v[0] === '0.729' && v[4] === '0.900', JSON.stringify(v));
  check('W07 k=4 (0,0) greedy = ↓→ 동률', (await arrows(0)) === '↓→');
  await page.click('#fwd');
  check('W07 k=5 수렴 표시 (변화량 0)', (await text(page, '#status')).includes('수렴') && (await text(page, '#stats')).includes('0.0000'));
  await page.locator('#grid .gw__cell').nth(4).click();
  const calc = await text(page, '#calc');
  check('W07 state (1,1) 클릭 → Q 표 (Down = 0 + 0.90×1.000 = 0.900, argmax {Down, Right})', calc.includes('0.900 ✓') && calc.includes('{Down, Right}') && calc.includes('0 + 0.90×1.000'), calc.slice(0, 200));
  await page.click('[data-mode="policy"]');
  check('W07 Policy 모드 → 값 숨김, 화살표 표시', (await page.locator('.gw__value').count()) === 0 && (await page.locator('.gw__arrow').count()) > 0);
  await page.click('[data-mode="value"]');
  check('W07 Value 모드 → 화살표 숨김', (await page.locator('.gw__arrow').count()) === 0 && (await page.locator('.gw__value').count()) === 8);
  await page.click('[data-mode="both"]');
  await setRange(page, 'gamma', 1);
  check('W07 γ=1, k=5 → 모든 state 1.000', (await vals()).slice(0, 8).every((x) => x === '1.000'));
  await setRange(page, 'gamma', 0);
  check('W07 γ=0 → goal 인접만 1', JSON.stringify((await vals()).slice(0, 8)) === JSON.stringify(['0.000', '0.000', '0.000', '0.000', '0.000', '1.000', '0.000', '1.000']));
  await page.selectOption('#size', '5');
  check('W07 5×5 → 25칸, k=0, max iter 11', (await page.locator('#grid .gw__cell').count()) === 25 && (await page.inputValue('#iter')) === '0' && (await page.getAttribute('#iter', 'max')) === '11');
  await setRange(page, 'gamma', 0.9); await setRange(page, 'iter', 11);
  check('W07 5×5 k=11 → (0,0)=0.478 (=0.9^7)', (await vals())[0] === '0.478');
  await page.click('#play');
  check('W07 끝에서 Play → k=0부터', (await page.inputValue('#iter')) === '0');
  await page.waitForTimeout(1900);
  check('W07 Play 진행', parseInt(await page.inputValue('#iter'), 10) >= 2);
  await page.click('#reset');
  check('W07 Reset → 3×3, k=0, γ=0.9', (await page.locator('#grid .gw__cell').count()) === 9 && (await page.inputValue('#iter')) === '0' && (await page.inputValue('#gamma')) === '0.9' && (await text(page, '#play')).includes('Play'));
  check('W07 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 08: curse-of-dimensionality ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[7]);
  const eq = () => text(page, '#eq-s');
  check('W08 초기 d=3, m=10 → |S| = 1,000', (await eq()).includes('1,000'));
  await setRange(page, 'd', 16); await page.selectOption('#m', '256'); await page.selectOption('#dtype', '8');
  let e = await eq(); let mem = await text(page, '#eq-m');
  check('W08 d=16, m=256 → 3.40 × 10^38, float64 2.72 × 10^39 bytes', e.includes('3.40 × 10') && e.includes('38') && mem.includes('2.72 × 10') && mem.includes('39'), e + ' / ' + mem);
  check('W08 정확한 값(BigInt) 표시', (await text(page, '#stats')).includes('340,282,366,920,938,463,463,374,607,431,768,211,456'));
  await setRange(page, 'd', 1); await page.selectOption('#m', '10'); await page.selectOption('#dtype', '4');
  check('W08 d=1, m=10, float32 → 40 B, 16GB에 들어감', (await text(page, '#eq-m')).includes('40.0 B') && (await text(page, '#stats')).includes('들어감'), await text(page, '#eq-m'));
  await page.click('[data-preset="grid"]');
  check('W08 preset GridWorld 4×4 → 16 states', (await eq()).includes('= 16') && (await text(page, '#preset-badge')).includes('GridWorld'));
  await page.click('[data-preset="robot7"]');
  check('W08 preset 관절 7×100 → 10^14', (await eq()).includes('100,000,000,000,000'), await eq());
  await page.click('[data-preset="robot16"]');
  check('W08 preset 16-D → 1.00 × 10^32', (await eq()).includes('1.00 × 10') && (await eq()).includes('32'));
  await page.click('[data-preset="rgb"]');
  e = await eq();
  check('W08 preset RGB → 6.25 × 10^288,988, NaN/Infinity 없음', e.includes('6.25 × 10') && e.includes('288,988') && !(await bodyHasBadValues(page)), e);
  check('W08 RGB → 원자 수 비교 문구', (await text(page, '#context')).includes('10'));
  check('W08 RGB → 그래프 범위 밖 안내', (await text(page, '#chart-note')).includes('범위'));
  await page.click('[data-scale="linear"]');
  check('W08 Linear scale 전환', (await page.getAttribute('[data-scale="linear"]', 'aria-pressed')) === 'true' && !(await bodyHasBadValues(page)));
  await setRange(page, 'd', 5);
  check('W08 preset 중 slider 조작 → preset 해제', (await text(page, '#preset-badge')) === '' && (await eq()).includes('256'));
  await page.click('#reset');
  check('W08 Reset', (await eq()).includes('1,000') && (await page.getAttribute('[data-scale="log"]', 'aria-pressed')) === 'true');
  check('W08 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 09: function-approximation ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[8]);
  const cmp = () => text(page, '#compare');
  check('W09 초기 V̂(s)=−2s+10, s=1.5 → 미학습 / 7.000, interpolation', (await text(page, '#eq-fit')).includes('−2.000') && (await cmp()).includes('미학습') && (await cmp()).includes('7.000') && (await cmp()).includes('Interpolation'));
  check('W09 초기 MSE 0', (await text(page, '#eq-loss')).includes('0.0000'));
  await setRange(page, 's', 2);
  check('W09 s=2 → tabular 6.00, 학습 데이터 state', (await cmp()).includes('6.00') && (await cmp()).includes('학습 데이터 state'));
  await setRange(page, 's', 8);
  check('W09 s=8 → extrapolation, V̂ = −6.000', (await cmp()).includes('Extrapolation') && (await cmp()).includes('−6.000'));
  await setRange(page, 'v2', 12);
  check('W09 V(2)=12 → 재학습 b=11.2, MSE 5.76', (await text(page, '#eq-fit')).includes('11.200') && (await text(page, '#eq-loss')).includes('5.7600'), await text(page, '#eq-fit'));
  for (let i = 0; i < 5; i++) await setRange(page, 'v' + i, 0);
  check('W09 모든 값 0 → w=0, NaN 없음', (await text(page, '#eq-fit')).includes('0.000') && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('W09 Reset', (await cmp()).includes('7.000') && (await page.inputValue('#v2')) === '6');
  check('W09 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 10: bellman-target-regression ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[9]);
  const stats = () => text(page, '#stats');
  check('W10 초기 θ=2.0000, L=10.1250, grad=−4.5000, step 0', (await stats()).includes('2.0000') && (await stats()).includes('10.1250') && (await stats()).includes('−4.5000'));
  await page.click('#step1');
  check('W10 1 step → θ1 = 3.35 (수식 2.000 − 0.30 × (−4.500) = 3.350)', (await stats()).includes('3.3500') && (await text(page, '#eq-step')).includes('= 3.350'), await text(page, '#eq-step'));
  await page.click('#step1');
  check('W10 2 step → θ2 = 4.295', (await stats()).includes('4.2950'));
  await setRange(page, 'y', 8);
  check('W10 target 변경 → 기록 초기화, 새 학습 안내', (await stats()).includes('2.0000') && /^0/.test((await stats()).split('\n')[1] || '0') && (await text(page, '#run-note')).includes('새'));
  await setRange(page, 'alpha', 1);
  await page.click('#step1');
  check('W10 α=1 → 1 step에 수렴', (await text(page, '#status')).includes('수렴') && await page.isDisabled('#step1'));
  await setRange(page, 'alpha', 2.2);
  check('W10 α=2.2 → 수렴하지 않음 경고', (await text(page, '#status')).includes('수렴하지 않음'));
  await page.click('#play');
  await page.waitForTimeout(1300);
  check('W10 α=2.2 Play → 발산해도 NaN/Infinity 없음', !(await bodyHasBadValues(page)));
  await page.click('#play');
  await setRange(page, 'alpha', 0.3);
  await page.click('#play');
  await page.waitForTimeout(800);
  check('W10 Play 진행 중 step 증가', !(await stats()).startsWith('gradient step 수\n0'));
  await page.click('#reset');
  check('W10 Reset → 초기값, 정지', (await stats()).includes('10.1250') && (await text(page, '#play')).includes('Play') && (await page.inputValue('#y')) === '6.5');
  check('W10 에러 없음', errors.length === 0, errors.join(' | '));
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
  check(`Dashboard ${width}px: 위젯 10개 표시`, (await page.locator('.card').count()) === 10);
  check(`Dashboard ${width}px: 에러 없음`, errors.length === 0, errors.join(' | '));
  check(`Dashboard ${width}px: 가로 스크롤 없음`, await noHScroll(page));
  if (width === 1000) {
    await page.fill('#q', 'gridworld');
    check('Dashboard 검색 "gridworld" → 1개', (await page.locator('.card').count()) === 1);
    await page.fill('#q', '회귀');
    check('Dashboard 한국어 검색 "회귀" → 1개', (await page.locator('.card').count()) === 1);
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
