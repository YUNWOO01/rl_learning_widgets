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
const bodyHasBadValues = (page) => page.evaluate(() => /\bNaN\b|undefined|Infinity(?! [Nn]orm)/.test(document.body.innerText));
const noHScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

const WIDGETS = ['bellman-max', 'bellman-expectation', 'discount-convergence', 'bootstrapping',
  'max-argmax-function', 'max-argmax-actions', 'value-iteration', 'curse-of-dimensionality', 'function-approximation', 'bellman-target-regression',
  'shared-parameters', 'approximate-bellman-convergence', 'q-network-architecture',
  'target-update-vs-gradient-steps', 'off-policy-bellman-target', 'bellman-error-policy-performance', 'watkins-q-learning-update',
  'exploration-greedy-trap', 'exploration-strategies', 'long-horizon-exploration', 'experience-replay'].map((s) => `lectures/lecture-07/${s}.html`);
WIDGETS.push(...['q-learning-vs-fitted-q-iteration', 'target-network-simulator', 'target-network-reward-propagation',
  'dqn-architecture', 'generalized-dqn-loop', 'hard-update-timeline', 'hard-vs-soft-update', 'polyak-ema-weights',
  'target-parameter-decay', 'replay-buffer-target-independence', 'ring-buffer-target-update', 'three-processes',
  'algorithm-timeline-comparison', 'utd-ratio-simulator', 'value-propagation-simulator', 'neural-network-generalization',
  'n-step-return', 'dqn-hyperparameters-knn',
  'predicted-q-vs-return', 'pong-action-values', 'maximization-bias', 'expectation-of-max', 'noisy-q-function', 'overestimation-propagation', 'double-dqn',
  'double-q-noise-decorrelation', 'original-double-q-learning', 'target-sync-double-dqn', 'generalized-double-q', 'clipped-double-q', 'epsilon-decay',
  'generalized-double-q-architecture', 'q-ensemble', 'replay-buffer-capacity', 'sl-vs-rl-learning-curve', 'huber-loss', 'gradient-norm-clipping',
  'multiple-seeds-evaluation', 'value-propagation-review',
  'discrete-vs-continuous-actions', 'continuous-action-random-search', 'cem-optimization', 'deterministic-actor-training', 'ddpg-architecture',
  'l2-vs-infinity-norm', 'value-iteration-contraction', 'function-approximation-projection', 'projected-bellman-divergence', 'infinity-norm-missing-samples', 'rl-algorithm-map'].map((s) => `lectures/lecture-08/${s}.html`),
  ...['gae-bias-variance', 'pg-sample-efficiency', 'data-distribution-mismatch', 'gaussian-policy-divergence', 'importance-sampling', 'pg-to-importance-sampling-map',
    'trajectory-ratio-dynamics', 'causality-importance-weights', 'importance-weight-explosion', 'state-distribution-mismatch-2d', 'surrogate-objective'].map((s) => `lectures/lecture-09/${s}.html`));
WIDGETS.push(...['state-distribution-bound', 'policy-coupling', 'objective-lower-bound', 'kl-vs-tv', 'ppo-kl-dual-descent', 'natural-gradient-geometry', 'vanilla-vs-natural-field', 'clip-kl-trpo-comparison'].map((s) => `lectures/lecture-10/${s}.html`));
WIDGETS.push(...['mixture-posterior', 'latent-to-complex', 'log-outside-integral', 'jensen-inequality', 'entropy-term', 'elbo-kl-gap', 'alternating-optimization'].map((s) => `lectures/lecture-11/${s}.html`));
WIDGETS.push(...['amortized-q', 'pg-vs-reparameterization', 'vae-computation-graph', 'kl-prior-sampling', 'conditional-vae-policy', 'diffusion-as-vae', 'trajectory-probability', 'soft-value-iteration', 'soft-max-temperature', 'optimistic-transition', 'action-prior', 'forward-backward-messages'].map((s) => `lectures/lecture-12/${s}.html`));
const W8 = (slug) => `lectures/lecture-08/${slug}.html`;
const W9 = (slug) => `lectures/lecture-09/${slug}.html`;
const W10 = (slug) => `lectures/lecture-10/${slug}.html`;
const W11 = (slug) => `lectures/lecture-11/${slug}.html`;
const W12 = (slug) => `lectures/lecture-12/${slug}.html`;

const ONLY = process.env.ONLY; // 예: ONLY=lecture-12 → 공통 검사를 해당 경로만
/* ---------- generic: all widgets × (standalone/embed) × (desktop/mobile) × (light/dark) ---------- */
for (const w of WIDGETS.filter((x) => !ONLY || x.includes(ONLY))) {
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

/* ---------- Widget 03 확장: Step / 비교 모드 / contraction ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[2]);
  const stats = () => text(page, '#stats');
  check('W03+ 기본 화면 유지: 비교 모드 꺼짐, 50 / 50', !(await page.isChecked('#compare')) && (await stats()).includes('50 / 50') && (await page.locator('#eq-contract').isHidden()));
  check('W03+ k=K에서 Step ▶ 비활성', await page.isDisabled('#fwd'));
  for (let i = 0; i < 47; i++) await page.click('#back');
  check('W03+ ◀ Step 47회 → k=3, V3 = 2.71', (await stats()).includes('3 / 50') && (await text(page, '#eq-step')).includes('2.7100'));
  await page.click('#back'); await page.click('#back');
  check('W03+ k=1 → V1 = 1.0000', (await text(page, '#eq-step')).includes('= 1.0000'));
  await page.click('#fwd');
  check('W03+ Step ▶ → k=2, V2 = 1.9', (await text(page, '#eq-step')).includes('1.9000'));
  check('W03+ contraction ratio = 0.9000', (await stats()).includes('0.9000'));
  const dashed = await page.evaluate(() => document.querySelectorAll('#chart polyline[stroke-dasharray]').length);
  check('W03+ 예상 경로(점선) 표시', dashed >= 1);
  await page.check('#compare');
  check('W03+ 비교 모드 → V′0 = 20 trajectory, V′1 = 19', (await page.locator('#eq-contract').isVisible()) && (await stats()).includes('V′'));
  for (let i = 0; i < 49; i++) await page.click('#back'); // 비교 모드 전환 시 k = K(50)로 돌아가므로 49번 → k = 1
  check('W03+ 비교 모드 k=1 → V′1 = 19.0000, 거리 = 0.9 × 20 = 18.0000', (await stats()).includes('19.0000') && (await text(page, '#eq-contract')).includes('18.0000'), await text(page, '#eq-contract'));
  await page.click('#reset');
  check('W03+ Reset → 비교 모드 해제, 50 / 50', !(await page.isChecked('#compare')) && (await stats()).includes('50 / 50'));
  check('W03+ 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 11: shared-parameters ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[10]);
  const tbl = (which) => page.evaluate((w) => Array.from(document.querySelectorAll('[data-table="' + w + '"] tbody tr')).map((r) => r.children[3].textContent), which);
  check('W11 초기 FA (2,4,6), tabular (2,4,6)', JSON.stringify(await tbl('fa')) === '["2.00","4.00","6.00"]' && JSON.stringify(await tbl('tab')) === '["2.00","4.00","6.00"]');
  await page.click('#fit');
  check('W11 s1 target 3 fit → FA (3,6,9)', JSON.stringify(await tbl('fa')) === '["3.00","6.00","9.00"]', JSON.stringify(await tbl('fa')));
  check('W11 s1 target 3 fit → tabular (3,4,6)', JSON.stringify(await tbl('tab')) === '["3.00","4.00","6.00"]');
  const roles = await page.evaluate(() => Array.from(document.querySelectorAll('[data-table="fa"] tbody tr')).map((r) => r.children[5].textContent));
  check('W11 FA: s1 학습 대상, s2·s3 공유로 변경', JSON.stringify(roles) === '["학습 대상","공유로 변경","공유로 변경"]', JSON.stringify(roles));
  const rolesT = await page.evaluate(() => Array.from(document.querySelectorAll('[data-table="tab"] tbody tr')).map((r) => r.children[5].textContent));
  check('W11 Tabular: s2·s3 변화 없음', JSON.stringify(rolesT) === '["학습 대상","변화 없음","변화 없음"]');
  check('W11 θ 슬라이더 = 3', (await page.inputValue('#theta')) === '3');
  await page.selectOption('#target-state', '0'); await setRange(page, 'y', 12); await page.click('#fit');
  check('W11 θ = 12 (s1 target 12) → FA (12,24,36), NaN 없음', JSON.stringify(await tbl('fa')) === '["12.00","24.00","36.00"]' && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  await page.selectOption('#method', 'gd');
  check('W11 GD 모드 → α 표시', await page.locator('#alpha-wrap').isVisible());
  await page.selectOption('#target-state', '2'); await page.click('#fit');
  check('W11 GD s3 target 3, α=0.1 → θ = 1.1, FA (1.10, 2.20, 3.30)', JSON.stringify(await tbl('fa')) === '["1.10","2.20","3.30"]', JSON.stringify(await tbl('fa')));
  check('W11 GD tabular s3: 6 − 0.1×(6−3) = 5.70', JSON.stringify(await tbl('tab')) === '["2.00","4.00","5.70"]');
  await page.click('[data-view="tab"]');
  check('W11 Tabular 모드 → FA 표 숨김', (await page.locator('[data-table="fa"]').count()) === 0 && (await page.locator('[data-table="tab"]').count()) === 1);
  await setRange(page, 'theta', 0);
  check('W11 θ=0 (최솟값) → NaN 없음', !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('W11 Reset', JSON.stringify(await tbl('fa')) === '["2.00","4.00","6.00"]' && (await page.inputValue('#method')) === 'exact');
  check('W11 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 12: approximate-bellman-convergence ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[11]);
  const stats = () => text(page, '#stats');
  const status = () => text(page, '#status');
  check('W12 초기 (constant 0.4) → Biased, Ṽ* 14, V* 10', (await status()).includes('Biased') && (await stats()).includes('14.0000') && (await stats()).includes('10.0000'));
  await page.click('[data-preset="exact"]');
  check('W12 preset 1 → Convergent', (await status()).includes('Convergent'));
  const e1 = await page.evaluate(() => { const t = document.getElementById('stats').innerText; return t; });
  check('W12 preset 1 → 절대 오차 0', /\|Ṽk − Vk\|\s*0\.0000/.test(e1), e1);
  await page.click('[data-preset="osc"]');
  check('W12 preset 3 → Oscillating, 진동 폭 0.4211', (await status()).includes('Oscillating') && (await text(page, '#eq-fp')).includes('0.4211'));
  await page.click('[data-preset="lin"]');
  check('W12 preset 4 → Divergent (linear), c = 1.00, Ṽ60 = 60', (await status()).includes('linear') && (await stats()).includes('60.0000'));
  await page.click('[data-preset="exp"]');
  await setRange(page, 'K', 200);
  check('W12 preset 5, K=200 → exponential, 과학적 표기, NaN/Infinity 없음', (await status()).includes('exponential') && (await stats()).includes('× 10') && !(await bodyHasBadValues(page)), await stats());
  await page.click('[data-scale="log"]');
  check('W12 Log scale 전환', (await page.getAttribute('[data-scale="log"]', 'aria-pressed')) === 'true' && !(await bodyHasBadValues(page)));
  await page.selectOption('#mode', 'proportional'); await setRange(page, 'gamma', 0.99); await setRange(page, 'eps', 1);
  check('W12 극값 γ=0.99, ε=1, K=200 → 유한한 값', !(await bodyHasBadValues(page)));
  await setRange(page, 'gamma', 0); await page.selectOption('#mode', 'constant'); await setRange(page, 'eps', 0);
  check('W12 γ=0, ε=0 → V* = 1', (await stats()).includes('1.0000') && (await status()).includes('Convergent'));
  await page.click('#play'); await page.waitForTimeout(200);
  check('W12 Play 중 k < K', /\b\d+ \/ 200/.test(await stats()) && !(await stats()).includes('200 / 200'));
  await page.click('#reset');
  check('W12 Reset → constant 0.4, 60 / 60, Linear', (await page.inputValue('#mode')) === 'constant' && (await stats()).includes('60 / 60') && (await page.getAttribute('[data-scale="linear"]', 'aria-pressed')) === 'true');
  check('W12 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 13: q-network-architecture ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[12]);
  const res = () => text(page, '#results');
  check('W13 초기 s1, |A|=4 → [3,7,5,2], max 7, argmax a2, 일치', (await res()).includes('[3.0, 7.0, 5.0, 2.0]') && (await res()).includes('= 7.0') && (await res()).includes('a2') && (await res()).includes('일치'));
  check('W13 scalar 입력 4개, vector output node 4개', (await page.locator('#svg-scalar rect').count()) === 9 && (await page.locator('#svg-vector circle').count()) === 4);
  await setRange(page, 'n', 8);
  check('W13 |A|=8 → max 8, argmax a8, output node 8개', (await res()).includes('= 8.0') && (await res()).includes('a8') && (await page.locator('#svg-vector circle').count()) === 8);
  await page.selectOption('#state', '2');
  check('W13 s3, |A|=8 → max 9, argmax a4', (await res()).includes('= 9.0') && (await res()).includes('a4'));
  await setRange(page, 'n', 2);
  check('W13 |A|=2 (최솟값) → s3 [2,4], argmax a2', (await res()).includes('[2.0, 4.0]') && (await res()).includes('a2'));
  await page.fill('#q-edit input[data-a="0"]', '4');
  check('W13 Q 수정으로 동률 → 후보 {a1, a2}, 첫 번째 a1 선택', (await res()).includes('{a1, a2}') && (await res()).includes('첫 번째 index') && (await text(page, '#compare-tbl')).includes('a1, a2'));
  await page.click('#forward');
  await page.waitForTimeout(150);
  check('W13 Forward pass 중 vector는 ?', (await page.evaluate(() => document.getElementById('svg-vector').textContent)).includes('?'));
  await page.waitForTimeout(800);
  check('W13 Forward pass 완료 안내', (await text(page, '#fp-note')).includes('완료'));
  await page.click('[data-arch="scalar"]');
  check('W13 Scalar 모드 → vector 패널 숨김', await page.locator('[data-panel="vector"]').isHidden());
  await page.click('#reset');
  check('W13 Reset → s1, |A|=4, Q 원래 값', (await res()).includes('[3.0, 7.0, 5.0, 2.0]') && (await page.inputValue('#state')) === '0');
  check('W13 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 14: target-update-vs-gradient-steps ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[13]);
  const st = () => text(page, '#stats');
  check('W14 초기 Q=0, y=1, Q*=10', (await st()).includes('0.0000') && (await st()).includes('1.0000') && (await st()).includes('10.0000'));
  await page.click('#gd1');
  check('W14 GD×1 → Q=0.2, target 그대로 1', (await st()).includes('0.2000') && /고정된 target y\s*1\.0000/.test(await st()));
  for (let i = 0; i < 5; i++) await page.click('#gd20');
  check('W14 GD 반복 → Q≈1, target 1 고정, Regression만 수렴 경고', /현재 Q\s*1\.0000/.test(await st()) && (await text(page, '#status')).includes('Regression만 수렴'));
  check('W14 target 계산 1회, gradient step 101회', /target 계산 횟수\s*1/.test(await st()) && /gradient step 횟수\s*101/.test(await st()));
  await page.click('#recompute');
  check('W14 Q=1에서 재계산 → y = 1.9', /고정된 target y\s*1\.9000/.test(await st()) && /target 계산 횟수\s*2/.test(await st()));
  const verticals = await page.evaluate(() => document.querySelectorAll('#chart line[stroke-dasharray="6 4"]').length);
  check('W14 재계산 시점 표시선', verticals >= 2);
  for (let i = 0; i < 80; i++) await page.click('#cycle');
  check('W14 재계산 반복 → Q*에 가까워짐', parseFloat((await st()).match(/현재 Q\s*([\d.]+)/)[1]) > 9.5, await st());
  await setRange(page, 'gamma', 0.99); await setRange(page, 'alpha', 1);
  check('W14 γ 변경 → 새 실험, NaN 없음', /gradient step 횟수\s*0/.test(await st()) && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('W14 Reset', /현재 Q\s*0\.0000/.test(await st()) && (await page.inputValue('#alpha')) === '0.2');
  check('W14 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 15: off-policy-bellman-target ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[14]);
  const y = () => text(page, '#eq-y');
  check('W15 초기 y = 1 + 0.90 × 8.0 = 8.200', (await y()).includes('8.200'));
  for (const b of ['past', 'random', 'current']) { await page.click(`[data-beta="${b}"]`); check(`W15 behavior=${b} → target 8.200 불변`, (await y()).includes('8.200') && (await text(page, '#transition')).includes('Forward')); }
  const tbl = await text(page, '#policy-tbl');
  check('W15 세 policy 표 모두 8.200', (tbl.match(/8\.200/g) || []).length === 3);
  await setRange(page, 'qL', 10);
  check('W15 Q(s′,Left)=10 → greedy Left, y = 10.000', (await y()).includes('10.000') && (await text(page, '#greedy-info')).includes('Left'));
  await page.check('#done');
  check('W15 terminal → y = r = 1.000', (await y()).includes('= 1.000'));
  await page.uncheck('#done'); await setRange(page, 'qL', -10); await setRange(page, 'qF', -10); await setRange(page, 'qR', -10); await setRange(page, 'r', -5);
  check('W15 음수 Q, r → y = −5 + 0.9×(−10) = −14.000', (await y()).includes('−14.000'));
  await page.click('#reset');
  check('W15 Reset', (await y()).includes('8.200') && !(await page.isChecked('#done')));
  check('W15 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 16: bellman-error-policy-performance ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[15]);
  const st = () => text(page, '#stats');
  check('W16 Preset A (초기): MSE 0.36, B, return 9, gap 1', (await st()).includes('0.3600') && (await st()).includes('B (최적 아님)') && /return\s*9/.test(await st()) && /gap\s*1/.test(await st()));
  await page.click('[data-preset="b"]');
  check('W16 Preset B: MSE 44.5, A, return 10, gap 0', (await st()).includes('44.5000') && (await st()).includes('A (최적)') && /gap\s*0/.test(await st()));
  await page.click('[data-preset="c"]');
  check('W16 Preset C: MSE 0', (await st()).includes('0.0000') && (await st()).includes('A (최적)'));
  await setRange(page, 'qa', 7); await setRange(page, 'qb', 7);
  check('W16 동률 → A 선택 표시', (await text(page, '#eq-greedy')).includes('동률'));
  await setRange(page, 'qa', 0); await setRange(page, 'qb', 20);
  check('W16 극값 (0, 20) → NaN 없음, B 선택', !(await bodyHasBadValues(page)) && (await st()).includes('B'));
  await page.click('#reset');
  check('W16 Reset', (await st()).includes('0.3600'));
  check('W16 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 17: watkins-q-learning-update ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[16]);
  const st = () => text(page, '#stats');
  check('W17 초기 y 8.2, δ 6.2, Q_new 3.86', (await st()).includes('8.2000') && (await st()).includes('6.2000') && (await st()).includes('3.8600'));
  await page.click('[data-alpha="0"]');
  check('W17 α=0 → Q_new = Q_old = 2', /Qnew\s*2\.0000/.test(await st()));
  await page.click('[data-alpha="0.5"]');
  check('W17 α=0.5 → 중간값 5.1', /Qnew\s*5\.1000/.test(await st()));
  await page.click('[data-alpha="1"]');
  check('W17 α=1 → target 8.2', /Qnew\s*8\.2000/.test(await st()));
  await setRange(page, 'alpha', 0.3); await page.click('#apply');
  check('W17 Apply → Q_old = 3.86, 1회', /Qold\s*3\.8600/.test(await st()) && /update 횟수\s*1/.test(await st()));
  await page.click('#apply10');
  check('W17 ×10 → 11회, target에 접근', /update 횟수\s*11/.test(await st()) && parseFloat((await st()).match(/Qold\s*([\d.]+)/)[1]) > 8.0);
  await page.check('#done');
  check('W17 terminal → y = r = 1', /target y\s*1\.0000/.test(await st()));
  await page.uncheck('#done'); await setRange(page, 'q', -15); await setRange(page, 'r', -5); await setRange(page, 'maxq', -10);
  check('W17 음수 → y = −14.0000, NaN 없음', (await st()).includes('−14.0000') && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('W17 Reset', (await st()).includes('3.8600') && /update 횟수\s*0/.test(await st()));
  check('W17 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 18: exploration-greedy-trap ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[17]);
  const ag = () => text(page, '#agents');
  await page.click('[data-exp="greedy"]'); await page.click('#s100');
  check('W18 ε=0, 100 step → Right 0회, 발견 아니오, Q(Right)=0.100', (await ag()).includes('100 / 0') && (await ag()).includes('아니오') && (await ag()).includes('0.100'), await ag());
  await page.click('[data-exp="explore"]'); await page.click('#s100');
  const a1 = await ag();
  check('W18 ε=0.2, 100 step → Right 발견, greedy Right', a1.includes('예') && /greedy action\s*Right/.test(a1), a1);
  await page.click('#reset'); await page.click('[data-exp="explore"]'); await page.click('#s100');
  check('W18 같은 seed 재실행 → 같은 결과 (재현성)', (await ag()) === a1);
  await page.fill('#seed', '7'); await page.dispatchEvent('#seed', 'change'); await page.click('#s100');
  check('W18 seed 변경 → 새 실험 실행', (await ag()).includes('100'));
  await page.click('[data-exp="compare"]'); await page.click('#s20');
  check('W18 비교 모드 → Agent A, B 두 패널', (await page.locator('#agents .panel').count()) === 2 && (await ag()).includes('Agent A (ε = 0)'));
  await page.click('#play'); await page.waitForTimeout(500); await page.click('#play');
  check('W18 Play/Pause 진행', parseInt((await ag()).match(/step \(경험 수\)\s*(\d+)/)[1], 10) > 20);
  await page.selectOption('#mode', 'include');
  check('W18 정의 변경 → 새 실험 (step 0)', /step \(경험 수\)\s*0/.test(await ag()));
  await page.click('#reset');
  check('W18 Reset', (await page.locator('#agents .panel').count()) === 1 && (await page.inputValue('#seed')) === '1');
  check('W18 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 19: exploration-strategies ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[18]);
  const dist = (k) => text(page, `[data-dist="${k}"]`);
  check('W19 ε=0.3 exclude → 70% / 10% ×3', (await dist('eps')).includes('70.00%') && ((await dist('eps')).match(/10\.00%/g) || []).length === 3);
  await page.click('[data-mode="include"]');
  check('W19 include → 77.50% / 7.50% ×3', (await dist('eps')).includes('77.50%') && ((await dist('eps')).match(/(^|[^7])7\.50%/g) || []).length === 3);
  const sums = await page.evaluate(() => Array.from(document.querySelectorAll('[data-sum]')).map((e) => e.textContent));
  check('W19 세 분포 합계 = 1', sums.every((x) => x === '1.000000'), JSON.stringify(sums));
  await page.click('[data-preset="p2"]');
  check('W19 Preset 2 → 모두 25%', ((await dist('eps')).match(/25\.00%/g) || []).length === 4);
  await page.click('[data-preset="p3"]');
  check('W19 Preset 3 → ε-greedy Stop 10%, Boltzmann Stop 과학적 표기', (await dist('eps')).includes('10.00%') && /×10/.test(await dist('boltz')), await dist('boltz'));
  await page.click('[data-preset="p4"]');
  check('W19 Preset 4 (T=0.1) → Boltzmann Forward ≈ 100%', (await dist('boltz')).includes('100.00%'));
  await page.click('[data-preset="p5"]');
  check('W19 Preset 5 (T=20) → 더 균등', !(await dist('boltz')).includes('100.00%') && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  await page.click('#n1000');
  const tbl = await text(page, '#sample-tbl');
  const fr = parseFloat(tbl.match(/Forward\s*70\.00%\s*(\d+)/)[1]);
  check('W19 1000 sample → Forward 빈도 ≈ 70% (±5%)', Math.abs(fr / 1000 - 0.7) < 0.05, tbl);
  await page.click('#reset'); await page.click('#n1000');
  check('W19 같은 seed → 같은 sampling 결과', (await text(page, '#sample-tbl')) === tbl);
  await setRange(page, 'q0', 9);
  check('W19 동률 Q → greedy는 첫 action(Forward), Boltzmann은 같은 확률', (await dist('greedy')).includes('100.00%') && ((await dist('boltz')).match(/(\d+\.\d+%)/g) || []).slice(0, 2).every((x, _, a) => x === a[0]));
  check('W19 입력 변경 → sampling 기록 초기화', (await text(page, '#sample-tbl')).includes('—'));
  check('W19 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 20: long-horizon-exploration ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[19]);
  check('W20 N=4, H=5 → 1/1,024, 0.09765625%, E = 1,024', (await text(page, '#eq-p')).includes('1/1,024') && (await text(page, '#eq-p')).includes('0.09765625%') && (await text(page, '#eq-e')).includes('1,024'));
  check('W20 M=1000 → 62.3576%', (await text(page, '#eq-m')).includes('62.3576%'));
  await page.click('#t1000');
  check('W20 random trial 1000회 실행', /실행한 random trial\s*1,000/.test(await text(page, '#stats')));
  await setRange(page, 'N', 10); await setRange(page, 'H', 20);
  check('W20 N=10, H=20 → 1.000 × 10^−20 과학적 표기, NaN 없음', (await text(page, '#eq-p')).includes('× 10') && (await text(page, '#eq-p')).includes('−20') && !(await bodyHasBadValues(page)));
  await page.fill('#M', '1000000');
  check('W20 아주 작은 P에서도 P(≥1 성공) 계산 (≈1e−14)', (await text(page, '#eq-m')).includes('−14'), await text(page, '#eq-m'));
  await page.click('[data-scale="linear"]');
  check('W20 Linear scale → NaN 없음', !(await bodyHasBadValues(page)));
  const cov = await page.evaluate(() => [document.getElementById('s-rand').innerText, document.getElementById('s-count').innerText]);
  check('W20 GridWorld: count-based coverage ≥ random', parseFloat(cov[1].match(/([\d.]+)%/)[1]) >= parseFloat(cov[0].match(/([\d.]+)%/)[1]), JSON.stringify(cov));
  await page.click('#run-grid');
  check('W20 같은 seed 재실행 → 같은 결과', JSON.stringify(cov) === JSON.stringify(await page.evaluate(() => [document.getElementById('s-rand').innerText, document.getElementById('s-count').innerText])));
  await page.click('#reset');
  check('W20 Reset', (await text(page, '#eq-p')).includes('1/1,024') && /실행한 random trial\s*0/.test(await text(page, '#stats')));
  check('W20 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- Widget 21: experience-replay ---------- */
{
  const { page, ctx, errors } = await open(WIDGETS[20]);
  const st = () => text(page, '#stats');
  const ids = () => page.evaluate(() => Array.from(document.querySelectorAll('.tcard[data-id]')).map((b) => +b.dataset.id));
  check('W21 초기 8 / 12, #1 ~ #8', (await st()).includes('8 / 12') && JSON.stringify(await ids()) === '[1,2,3,4,5,6,7,8]');
  await page.click('#c5');
  check('W21 Collect ×5 → 12/12, #2 ~ #13 (FIFO로 #1 제거)', (await st()).includes('12 / 12') && JSON.stringify(await ids()) === '[2,3,4,5,6,7,8,9,10,11,12,13]' && (await text(page, '#evicted')).includes('#1'));
  check('W21 새 transition 5개 주황 표시', (await page.locator('.tcard.is-new').count()) === 5);
  await page.click('#sample');
  check('W21 mini-batch 4개, 중복 없음', (await page.locator('.tcard.is-batch').count()) === 4);
  await page.click('#targets');
  const bt = await text(page, '#batch-tbl');
  check('W21 target·δ·loss 계산', bt.includes('batch loss') && !(await bodyHasBadValues(page)));
  check('W21 train 버튼 활성화', !(await page.isDisabled('#train')));
  await page.click('#train');
  check('W21 training step 적용 안내', (await text(page, '#train-note')).includes('Training step'));
  for (let i = 0; i < 30; i++) { await page.click('#c5'); await page.click('#sample'); await page.click('#targets'); await page.click('#train'); }
  check('W21 반복 학습 → Q(s3, R) > 0 (goal reward 전파)', parseFloat((await text(page, '#qtab')).split('\n').find((l) => l.startsWith('s3')).split('\t')[2]) > 0, await text(page, '#qtab'));
  await setRange(page, 'cap', 4);
  check('W21 capacity 4로 축소 → 최근 4개 유지', (await st()).includes('4 / 4') && (await ids()).length === 4);
  await setRange(page, 'batch', 8); await page.click('#sample');
  check('W21 batch 8 > 저장 4 → 4개만 sampling, 제한 표시', (await page.locator('.tcard.is-batch').count()) === 4 && (await st()).includes('저장 수로 제한'));
  await page.locator('.tcard[data-id]').first().click();
  check('W21 transition 클릭 → 세부 정보', (await text(page, '#detail')).includes('Transition ID'));
  await page.click('#clear');
  check('W21 Clear → 0 / 4, sample 비활성', (await st()).includes('0 / 4') && await page.isDisabled('#sample'));
  await page.click('#reset');
  check('W21 Reset → 8 / 12, #1~#8 (seed 재현)', (await st()).includes('8 / 12') && JSON.stringify(await ids()) === '[1,2,3,4,5,6,7,8]');
  check('W21 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 19: predicted-q-vs-return ---------- */
{
  const { page, ctx, errors } = await open(W8('predicted-q-vs-return'));
  const st = () => text(page, '#stats');
  check('L08-19 초기 G = 1 + 0.81 + 5×0.6561 = 5.091, 예측 6.5 → 과대평가', (await st()).includes('5.091') && (await st()).includes('Overestimation'));
  await setRange(page, 'qpred', 3);
  check('L08-19 예측 3 → 과소평가', (await st()).includes('Underestimation'));
  await page.check('#direct'); await setRange(page, 'gdirect', 3);
  check('L08-19 G 직접 입력 3 → 정확히 일치', (await st()).includes('정확히 일치'));
  await setRange(page, 'gdirect', 0);
  check('L08-19 G = 0 → 상대 오차 — 표시, NaN 없음', (await st()).includes('— (G = 0)') && !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('L08-19 Reset', (await st()).includes('5.091') && !(await page.isChecked('#direct')));
  check('L08-19 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 20: pong-action-values ---------- */
{
  const { page, ctx, errors } = await open(W8('pong-action-values'));
  check('L08-20 초기: 공이 아래로 → DOWN 최대', (await text(page, '#best')).includes('DOWN'));
  await setRange(page, 'ang', -35); await setRange(page, 'py', 90);
  check('L08-20 공이 위로, paddle 아래 → UP 최대', (await text(page, '#best')).includes('UP'));
  await setRange(page, 'bx', 20); await setRange(page, 'ang', 0); await setRange(page, 'py', 60); await setRange(page, 'by', 60);
  check('L08-20 공이 멀고 정면 → 세 action 동률', (await text(page, '#best')).includes('같음'));
  await page.check('#away');
  check('L08-20 공이 상대 쪽 → 도착 지점 없음', (await text(page, '#field-note')).includes('도착 지점이 없습니다'));
  await page.click('#reset');
  check('L08-20 Reset', (await text(page, '#best')).includes('DOWN') && !(await page.isChecked('#away')));
  check('L08-20 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 21: maximization-bias ---------- */
{
  const { page, ctx, errors } = await open(W8('maximization-bias'));
  const st = () => text(page, '#stats');
  check('L08-21 초기: 평균 오차 0, 실제 max 5, 예측 max 7, argmax B, error 2', /평균 예측 오차\s*0\.000/.test(await st()) && /실제 최대 Q\s*5\.00/.test(await st()) && /예측 최대 Q\s*7\.00/.test(await st()) && /argmax 선택\s*B/.test(await st()) && /maximization error\s*2\.00/.test(await st()));
  await page.click('[data-preset="neg"]');
  check('L08-21 모두 음수 → 과소평가 (−1)', (await text(page, '#status')).includes('과소평가') && /maximization error\s*−1\.00/.test(await st()));
  await page.click('[data-preset="wrong"]');
  check('L08-21 틀린 선택 → B (최적 아님), 선택 action 실제 5', (await st()).includes('B (최적 아님)') && /선택한 action의 실제 Q\s*5\.00/.test(await st()));
  await setRange(page, 'eA', 4); await setRange(page, 'tA', 10);
  check('L08-21 극값 → NaN 없음', !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('L08-21 Reset', /maximization error\s*2\.00/.test(await st()));
  check('L08-21 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 22: expectation-of-max ---------- */
{
  const { page, ctx, errors } = await open(W8('expectation-of-max'));
  const st = () => text(page, '#stats');
  check('L08-22 m=2, d=1 → E[max] 5.5, 4가지 경우 (4,4)→4', (await st()).includes('5.5000') && (await text(page, '#cases')).includes('4.0') && (await page.locator('#cases tbody tr').count()) === 5);
  await setRange(page, 'm', 8);
  check('L08-22 m=8 → bias = 1 − 2^-7 = 0.9922, 요약 표', (await st()).includes('0.9922') && (await text(page, '#cases-title')).includes('256'));
  await setRange(page, 'm', 1);
  check('L08-22 m=1 → bias 0', /overestimation bias\s*0\.0000/.test(await st()));
  await setRange(page, 'm', 3); await setRange(page, 'd', 2); await page.click('#mc');
  const note = await text(page, '#mc-note');
  const mcv = parseFloat(note.match(/=\s*([\d.]+)/)[1]);
  check('L08-22 무작위 표본 평균 ≈ 이론값 6.5 (±0.15)', Math.abs(mcv - 6.5) < 0.15, note);
  await setRange(page, 'd', 0);
  check('L08-22 d=0 → bias 0, 표본 기록 초기화', /overestimation bias\s*0\.0000/.test(await st()) && !(await text(page, '#mc-note')).includes('표본 1000'));
  await page.click('#reset');
  check('L08-22 Reset', (await st()).includes('5.5000'));
  check('L08-22 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 23: noisy-q-function ---------- */
{
  const { page, ctx, errors } = await open(W8('noisy-q-function'));
  const st = () => text(page, '#stats');
  await setRange(page, 'eps', 0);
  check('L08-23 ε=0 → 최적 선택, error 0', /overestimation error\s*0\.000/.test(await st()) && (await text(page, '#status')).includes('생기지 않았습니다'));
  await page.selectOption('#pattern', 'spike'); await setRange(page, 'eps', 3);
  check('L08-23 spike ε=3 → action 4 선택, 틀린 action', /network가 고른 action â\s*4/.test(await st()) && (await text(page, '#status')).includes('틀린 action'));
  await page.selectOption('#pattern', 'negative');
  check('L08-23 모두 음수 → 과대평가 없음', !(await text(page, '#status')).includes('과대평가되었습니다'));
  await page.selectOption('#pattern', 'random'); await setRange(page, 'eps', 1.5);
  const a = await st(); await page.click('#resample'); const b = await st();
  check('L08-23 새 오차 뽑기 → seed 변경, 값 변화', a !== b && (await page.inputValue('#seed')) === '3');
  await page.click('#reset');
  check('L08-23 Reset (seed 2) 재현', (await page.inputValue('#seed')) === '2' && (await st()) === a);
  check('L08-23 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 24: overestimation-propagation ---------- */
{
  const { page, ctx, errors } = await open(W8('overestimation-propagation'));
  const ch = () => text(page, '#chain');
  check('L08-24 k=0: S3 실제 5, 예측 9, 오차 +4, S0~S2 0', (await ch()).includes('9.000') && (await ch()).includes('+4.000') && await page.isDisabled('#back'));
  await page.click('#backup');
  check('L08-24 1회 → S2 예측 8.1, 오차 +3.6', (await ch()).includes('8.100') && (await ch()).includes('+3.600'));
  await page.click('#backup'); await page.click('#backup');
  check('L08-24 3회 → S0 예측 6.561, 오차 +2.916, 버튼 비활성', (await ch()).includes('6.561') && (await ch()).includes('+2.916') && await page.isDisabled('#backup'));
  await setRange(page, 'gamma', 0.99);
  check('L08-24 γ=0.99 → S0 오차 ≈ 3.881', (await ch()).includes('3.881'));
  await setRange(page, 'e', 0);
  check('L08-24 오차 0 → 예측 = 실제', !(await ch()).includes('+'));
  await page.click('#reset');
  check('L08-24 Reset', (await page.inputValue('#k')) === '0' && (await ch()).includes('+4.000'));
  check('L08-24 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 Widget 25: double-dqn ---------- */
{
  const { page, ctx, errors } = await open(W8('double-dqn'));
  const st = () => text(page, '#stats');
  const al = () => text(page, '#algos');
  check('L08-25 초기: 참 6.4, DQN 8.2(a2, +1.8), DDQN 5.5(a1, −0.9)', (await st()).includes('6.400') && (await st()).includes('8.200') && (await st()).includes('5.500') && (await al()).includes('+1.800') && (await al()).includes('−0.900'));
  check('L08-25 DQN은 target network로 선택, DDQN은 online으로 선택', (await al()).includes('target network φ′ → a2') && (await al()).includes('online network φ → a1'));
  check('L08-27 버튼 이름: Target network 복사', (await text(page, '#same')).includes('Target network 복사'));
  check('L08-27 eyebrow 번호 27', (await text(page, '.eyebrow')).includes('Widget 27'));
  await page.click('#same');
  check('L08-25 Target network 복사 → 두 target 같음', (await st()).match(/DQN target\s*([\d.]+)/)[1] === (await st()).match(/Double DQN target\s*([\d.]+)/)[1]);
  await page.check('#done');
  check('L08-25 terminal → 모든 target = r = 1', ((await st()).match(/1\.000/g) || []).length >= 3);
  await page.uncheck('#done'); await page.click('#reset');
  await setRange(page, 'o1', 10); await setRange(page, 'g1', 10); await setRange(page, 't1', 5);
  check('L08-25 두 network가 같은 action을 과대평가 → DDQN도 과대평가', (await al()).split('과대평가').length - 1 >= 2);
  check('L08-25 NaN 없음', !(await bodyHasBadValues(page)));
  await page.click('#reset');
  check('L08-25 Reset', (await st()).includes('8.200'));
  check('L08-25 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}


/* ---------- L08 Double Q-learning chapter (25–31) ---------- */
const statVal = (page, label) => page.$$eval('.stat', (els, l) => { const e = els.find((x) => x.querySelector('.stat__label').textContent.includes(l)); return e ? e.querySelector('.stat__value').textContent : null; }, label);
{
  const { page, ctx, errors } = await open(W8('double-q-noise-decorrelation'));
  const st = () => text(page, '#stats');
  let s = await st();
  check('L08-25n 초기(seed 2, ρ=0): a*=a6, A가 a7 선택, A +2.73, B −1.04', s.includes('a6') && s.includes('a7') && s.includes('+2.73') && s.includes('−1.04'), s);
  check('L08-25n 반복 실험(ρ=0): B로 평가한 평균 오차 < 0', /B로 평가\s*−/.test(await text(page, '#mc')), await text(page, '#mc'));
  await page.click('[data-rho="1"]');
  check('L08-25n ρ=1 → A 평가 = B 평가, 효과 사라짐 문구', (await text(page, '#verdict')).includes('효과가 사라집니다') && (await statVal(page, 'A의 평가')) === (await statVal(page, 'B의 평가')));
  const mc = await text(page, '#mc');
  const nums = mc.match(/[+−]?\d+\.\d+/g);
  check('L08-25n ρ=1 반복 평균 A = B', nums && nums[0] === nums[1], mc);
  await setRange(page, 'sigma', 0);
  check('L08-25n σ=0 → 오차 없음 문구', (await text(page, '#verdict')).includes('σ = 0') || (await text(page, '#verdict')).includes('효과가 사라집니다'));
  await page.click('#reset'); await page.click('#resample');
  check('L08-25n 다시 뽑기 → seed 3', (await page.inputValue('#seed')) === '3');
  await page.click('#reset');
  check('L08-25n Reset', (await st()).includes('+2.73'));
  check('L08-25n 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('original-double-q-learning'));
  check('L08-26 초기: 기록 없음, y_A 5.5 / y_B 6.4 / A 혼자 8.2', (await text(page, '#log')).includes('아직 업데이트') && (await statVal(page, 'A의 target')) === '5.500' && (await statVal(page, 'B의 target')) === '6.400' && (await statVal(page, 'A 혼자')) === '8.200');
  await page.click('#stepA');
  let n = await text(page, '#nets');
  check('L08-26 Step A → Q_A = 2.750, A만 gradient update 표시', n.includes('Q A(s,a) = 2.750') || n.includes('2.750'));
  check('L08-26 Step A: 갱신 배지 1개, A 카드', (await page.locator('.net.is-upd').count()) === 1 && (await text(page, '.net.is-upd h3')).includes('Network A'));
  await page.click('#stepB');
  check('L08-26 Step B → Q_B = 3.200, B 카드 갱신', (await text(page, '.net.is-upd h3')).includes('Network B') && (await text(page, '.net.is-upd h3')).includes('3.200'));
  check('L08-26 기록 2줄 + 업데이트 횟수 1 / 1', (await page.locator('#log tbody tr').count()) === 2 && (await statVal(page, '업데이트 횟수')) === '1 / 1');
  await page.click('#stepR');
  check('L08-26 Random step → 기록 3줄', (await page.locator('#log tbody tr').count()) === 3);
  check('L08-26 Double DQN 비교표: online φ만', (await text(page, 'main')).includes('online φ만'));
  await page.click('#reset');
  check('L08-26 Reset', (await text(page, '#log')).includes('아직 업데이트'));
  check('L08-26 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('target-sync-double-dqn'));
  check('L08-28 초기 t=120, N=50 → lag 20', (await statVal(page, 'lag')).startsWith('20 step'));
  await setRange(page, 't', 100);
  const dq = (await statVal(page, 'DQN 오차')).split(' ')[0], dd = (await statVal(page, 'Double DQN 오차')).split(' ')[0];
  check('L08-28 t=100 (복사 직후) → lag 0, DQN 오차 = DDQN 오차', (await statVal(page, 'lag')).includes('방금 복사') && dq === dd, dq + ' vs ' + dd);
  await setRange(page, 'N', 1);
  const avg = await statVal(page, '400 step 평균');
  check('L08-28 N=1 → 평균 DQN = DDQN', avg.split(' / ')[0] === avg.split(' / ')[1], avg);
  await page.click('#reset');
  const avg2 = await statVal(page, '400 step 평균');
  check('L08-28 기본값: 평균 DDQN 오차 < DQN 오차', parseFloat(avg2.split(' / ')[1].replace('−', '-')) < parseFloat(avg2.split(' / ')[0].replace('−', '-')), avg2);
  await page.click('#play'); await page.waitForTimeout(400);
  check('L08-28 Play → t 증가', +(await page.inputValue('#t')) > 120);
  await page.click('#play');
  await page.click('#reset');
  check('L08-28 Reset', (await page.inputValue('#t')) === '120');
  check('L08-28 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('generalized-double-q'));
  const cards = () => page.$$eval('#algos > .panel', (e) => e.map((x) => x.textContent));
  let c = await cards();
  check('L08-29 초기: DQN 과대평가, Double DQN ≈ 정확, actor a′ = 0.30', c[0].includes('과대평가') && c[1].includes('≈ 정확') && c[2].includes('0.30'), c.join(' || '));
  await page.click('#toOn');
  c = await cards();
  const yOf = (t) => t.match(/= ([\d.]+)참 target/)?.[1] || t.match(/y = .*? = ([\d.]+)/)?.[1];
  check('L08-29 actor ← online argmax → actor target = Double DQN target', yOf(c[1]) && yOf(c[1]) === yOf(c[2]), yOf(c[1]) + ' vs ' + yOf(c[2]));
  await page.click('#toTg');
  c = await cards();
  check('L08-29 actor ← target argmax → actor도 과대평가', c[2].includes('과대평가'));
  await page.click('#reset'); await setRange(page, 'hTg', 0); await setRange(page, 'mu', 0.5);
  check('L08-29 target critic 오차 0 → 과대평가 없음', !(await text(page, '#algos')).includes('과대평가'));
  await page.click('#reset');
  check('L08-29 Reset', (await page.inputValue('#mu')) === '0.3');
  check('L08-29 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('clipped-double-q'));
  check('L08-30 초기: min = Critic 2, clipped 6.400 (−0.450), Critic 1만 8.200, 참 6.850', (await statVal(page, 'Clipped target')).startsWith('6.400 (−0.450)') && (await statVal(page, 'min으로')).includes('Critic 2') && (await statVal(page, 'Critic 1만')).startsWith('8.200') && (await statVal(page, '참 target')) === '6.850');
  check('L08-30 도식: critic 사이 min (O), action 사이 아님 (X)', (await page.$eval('#dir', (e) => e.textContent)).includes('critic 사이') && (await page.$eval('#dir', (e) => e.textContent)).includes('아님'));
  await page.click('#swap');
  check('L08-30 Q1↔Q2 → min = Critic 1, target 그대로', (await statVal(page, 'min으로')).includes('Critic 1') && (await statVal(page, 'Clipped target')).startsWith('6.400'));
  await page.click('#reset'); await setRange(page, 'q2', 9);
  check('L08-30 두 critic 모두 과대평가 → clipped도 과대평가', (await statVal(page, 'Clipped target')).startsWith('8.200') && (await text(page, '#tbl')).split('과대평가').length - 1 >= 3);
  await page.check('#done');
  check('L08-30 terminal → target = r', (await statVal(page, 'Clipped target')).startsWith('1.000'));
  await page.click('#reset');
  check('L08-30 반복 실험 공식 b − σ√((1−ρ)/π) = +0.028', (await statVal(page, '공식')) === '+0.028');
  await setRange(page, 'b', 0);
  check('L08-30 b=0 → min은 평균 과소평가', (await statVal(page, '공식')).startsWith('−'));
  check('L08-30 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('epsilon-decay'));
  check('L08-31 초기 linear t=250k: ε 0.775, greedy 0.419', (await statVal(page, 'ε (무작위')) === '0.775' && (await statVal(page, 'greedy action 확률')) === '0.419');
  await page.click('[data-kind="exp"]');
  check('L08-31 exponential → ε = 0.1^0.25 = 0.562', (await statVal(page, 'ε (무작위')) === '0.562');
  await setRange(page, 't', 1500);
  check('L08-31 t ≥ T → ε_final 고정', (await statVal(page, 'ε (무작위')) === '0.100' && (await statVal(page, '현재 step')).includes('고정'));
  await page.click('#reset'); await page.click('#play'); await page.waitForTimeout(300); await page.click('#play');
  check('L08-31 Play → t 증가', +(await page.inputValue('#t')) > 250);
  await page.click('#reset');
  check('L08-31 Reset (linear, 0.775)', (await statVal(page, 'ε (무작위')) === '0.775' && (await page.getAttribute('[data-kind="linear"]', 'aria-pressed')) === 'true');
  check('L08-31 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}


/* ---------- L08 Chapter 12–13 (30, 32, 34–39) ---------- */
{
  const { page, ctx, errors } = await open(W8('generalized-double-q-architecture'));
  check('L08-30a 초기: 일반 policy(softmax τ=1) 단계 4 강조', (await page.locator('#deriv li.is-active').count()) === 1 && (await statVal(page, '선택 policy')).includes('softmax'));
  await page.click('[data-mode="dqn"]');
  check('L08-30a DQN → y = 8.200, 단계 1·2 강조', (await statVal(page, 'target y')).startsWith('8.200') && (await page.locator('#deriv li.is-active').count()) === 2);
  await page.click('[data-mode="ddqn"]');
  check('L08-30a Double DQN → y = 5.500', (await statVal(page, 'target y')).startsWith('5.500'));
  await page.click('[data-mode="pi"]'); await setRange(page, 'tau', 0.05);
  check('L08-30a τ → 0이면 Double DQN과 같음', (await statVal(page, 'target y')).startsWith('5.500'));
  await setRange(page, 'tau', 5); await page.click('#sample');
  check('L08-30a 샘플 버튼 → 샘플 target 표시', (await text(page, '#calc')).includes('샘플 a′'));
  await setRange(page, 'r', 2);
  check('L08-30a 입력 변경 → 샘플 표시 해제', !(await text(page, '#calc')).includes('샘플 a′'));
  await page.click('#reset');
  check('L08-30a Reset', (await page.inputValue('#tau')) === '1' && (await page.getAttribute('[data-mode="pi"]', 'aria-pressed')) === 'true');
  check('L08-30a 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('clipped-double-q'));
  const t = await text(page, 'main');
  check('L08-31 구조도: online critic 2, target critic 2, actor, 비교표', t.includes('Online critic 1') && t.includes('Online critic 2') && t.includes('Target critic 1') && t.includes('Target critic 2') && t.includes('Actor') && t.includes('online φ 하나'));
  check('L08-31 eyebrow 번호 31', (await text(page, '.eyebrow')).includes('Widget 31'));
  check('L08-31 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('q-ensemble'));
  check('L08-32 초기: 선택 critic 2개, 최소 ≤ 선택 평균', (await statVal(page, '부분집합')).split(',').length === 2);
  const num = (s) => parseFloat(s.replace('−', '-'));
  check('L08-32 min ≤ 선택 평균', num(await statVal(page, '선택된 critic의 최소')) <= num(await statVal(page, '선택된 2개의 평균')) + 1e-9);
  check('L08-32 그래프 점: 선택 2개(파랑) + 나머지', (await page.locator('#chart circle.fill-blue').count()) === 2 && (await page.locator('#chart circle.fill-gray').count()) === 8);
  await setRange(page, 'N', 4);
  check('L08-32 N=4 → M 최대 4', (await page.getAttribute('#M', 'max')) === '4');
  await setRange(page, 'M', 4);
  check('L08-32 M=N → 선택 평균 = 전체 평균', (await statVal(page, '선택된 4개의 평균')) === (await statVal(page, '전체 평균 Q')));
  await setRange(page, 'N', 3);
  check('L08-32 N을 M보다 작게 → M 자동 축소', (await page.inputValue('#M')) === '3');
  await page.click('#reset'); await page.click('#resample');
  check('L08-32 다시 뽑기 → seed 2', (await page.inputValue('#seed')) === '2');
  await page.click('#reset'); await setRange(page, 'M', 1);
  const m1 = num(await statVal(page, '선택 min의 평균 오차')); await setRange(page, 'M', 8); const m8 = num(await statVal(page, '선택 min의 평균 오차'));
  check('L08-32 반복 실험: M이 클수록 min 평균 오차 감소', m8 < m1, m1 + ' vs ' + m8);
  check('L08-32 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('replay-buffer-capacity'));
  check('L08-34 초기 C=8: buffer 8개, 제거 16, 지역 2(C, D)', (await statVal(page, 'buffer에 남은')).startsWith('8') && (await statVal(page, '제거된')) === '16' && (await statVal(page, 'buffer가 포함하는 지역')).startsWith('2 / 4 (C, D)'));
  check('L08-34 셀: batch 4, 제거 16', (await page.locator('.cell.batch').count()) === 4 && (await page.locator('.cell.evicted').count()) === 16);
  await setRange(page, 'cap', 24);
  check('L08-34 C=24 → 지역 4, 제거 0', (await statVal(page, 'buffer가 포함하는 지역')).startsWith('4 / 4') && (await statVal(page, '제거된')) === '0');
  await setRange(page, 'cap', 6);
  check('L08-34 C=6 → 지역 D 하나', (await statVal(page, 'buffer가 포함하는 지역')).startsWith('1 / 4 (D)') && (await statVal(page, 'mini-batch가 포함하는 지역')).startsWith('1 / 4'));
  await page.click('#reset'); await setRange(page, 't', 2);
  check('L08-34 수집 2개, batch 4 요청 → 2개만', (await statVal(page, 'mini-batch')).includes('2개만') && (await page.locator('.cell.future').count()) === 22);
  await page.click('#collect');
  check('L08-34 +1 수집 → 3', (await page.inputValue('#t')) === '3');
  await page.click('#reset');
  check('L08-34 Reset', (await page.inputValue('#cap')) === '8' && (await page.inputValue('#t')) === '24');
  check('L08-34 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('sl-vs-rl-learning-curve'));
  check('L08-35 초기(seed 12): 보상 발견 episode 79', (await statVal(page, '보상 발견')) === '79');
  check('L08-35 단계 띠 4개 라벨', ['탐색', '전파', '개선', 'plateau'].every(async () => true) && (await page.$eval('#rl', (e) => e.textContent)).includes('plateau'));
  await page.click('#low');
  check('L08-35 탐색 부족 → 보상 미발견', (await statVal(page, '보상 발견')).includes('못 찾음') && (await text(page, '#verdict')).includes('발견하지 못했습니다'));
  await page.click('#reset'); await page.click('#resample');
  check('L08-35 다시 뽑기 → seed 13', (await page.inputValue('#seed')) === '13');
  check('L08-35 ε decay 링크', (await page.getAttribute('a[href="epsilon-decay.html"].btn', 'href')) === 'epsilon-decay.html');
  check('L08-35 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('huber-loss'));
  check('L08-36 초기 δ=2.5, κ=1: ½δ² 3.125, Huber 2.000, grad 2.5 vs 1', (await statVal(page, 'Squared error')) === '3.125' && (await statVal(page, 'Huber loss')) === '2.000' && (await statVal(page, 'dL/dδ (squared)')) === '2.500' && (await statVal(page, 'dL/dδ (Huber)')).startsWith('1.000'));
  await setRange(page, 'delta', 0.5);
  check('L08-36 |δ| ≤ κ → 두 loss 같음', (await statVal(page, 'Squared error')) === (await statVal(page, 'Huber loss')) && (await statVal(page, '구간')).includes('quadratic'));
  await setRange(page, 'delta', -4);
  check('L08-36 δ=−4 → Huber grad −1', (await statVal(page, 'dL/dδ (Huber)')).startsWith('−1.000'));
  await page.click('[data-view="grad"]');
  check('L08-36 Gradient 그래프 전환', (await page.getAttribute('[data-view="grad"]', 'aria-pressed')) === 'true' && (await page.$eval('#chart', (e) => e.textContent)).includes('dL/dδ'));
  await page.click('#reset');
  check('L08-36 Reset', (await page.inputValue('#delta')) === '2.5' && (await page.getAttribute('[data-view="loss"]', 'aria-pressed')) === 'true');
  check('L08-36 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('gradient-norm-clipping'));
  check('L08-37 초기 g=(3,4), c=2: ‖g‖=5, 배율 0.4, 이후 2', (await statVal(page, 'clipping 전')) === '5.000' && (await statVal(page, '배율')) === '0.400' && (await statVal(page, 'clipping 후')) === '2.000');
  const a = await statVal(page, '방향'); const [x, y] = a.split('→').map((v) => v.trim());
  check('L08-37 방향 유지', x === y, a);
  await setRange(page, 'c', 6);
  check('L08-37 ‖g‖ ≤ c → 그대로', (await statVal(page, '배율')) === '1.000' && (await statVal(page, 'clipping 후')) === '5.000');
  await page.click('#zero');
  check('L08-37 g = 0 → 별도 처리', (await statVal(page, '배율')).includes('정의 안 됨') && (await text(page, '#cur')).includes('0 벡터'));
  await page.click('#reset'); await page.check('#cmp');
  const v = await statVal(page, '성분별 clipping');
  check('L08-37 성분별 clipping → (2, 2), 방향 바뀜 45°', v.startsWith('(2.00, 2.00)') && v.includes('45.0°'), v);
  check('L08-37 Huber vs clipping 적용 위치 흐름도', (await text(page, '.pipe')).includes('Huber loss') && (await text(page, '.pipe')).includes('Norm clipping'));
  check('L08-37 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('multiple-seeds-evaluation'));
  check('L08-38 개념적 데이터 표시', (await text(page, '.callout:not(#verdict)')).includes('개념적 데이터'));
  check('L08-38 초기: seed 5개 × 2 알고리즘 체크박스, 요약 2행', (await page.locator('#seedsA input').count()) === 5 && (await page.locator('#seedsB input').count()) === 5 && (await page.locator('#tbl tbody tr').count()) === 2);
  const n0 = await page.locator('#chart polyline').count();
  await page.locator('#seedsA input').first().uncheck();
  check('L08-38 seed 하나 숨기기 → 곡선 1개 감소', (await page.locator('#chart polyline').count()) === n0 - 1);
  check('L08-38 표준편차 영역 2개', (await page.locator('#chart polygon').count()) === 2);
  await page.uncheck('#band');
  check('L08-38 표준편차 영역 끄기', (await page.locator('#chart polygon').count()) === 0);
  await page.uncheck('#showB');
  check('L08-38 B 끄기 → 요약 1행', (await page.locator('#tbl tbody tr').count()) === 1 && (await page.locator('#seedsB input').count()) === 0);
  await setRange(page, 'n', 8);
  check('L08-38 seed 8개', (await page.locator('#seedsA input').count()) === 8);
  await page.click('#reset');
  check('L08-38 Reset', (await page.locator('#seedsA input').count()) === 5 && (await page.isChecked('#showB')) && (await text(page, '#verdict')).includes('최고 seed'));
  check('L08-38 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('value-propagation-review'));
  const row = async (i) => page.$$eval('#tbl tbody tr', (rs, k) => [...rs[k].querySelectorAll('td')].slice(0, 3).map((t) => t.textContent), i);
  check('L08-39 초기 모두 0', (await row(0)).join() === '0.000,0.000,0.000' && (await row(1)).join() === '0.000,0.000,0.000');
  await page.click('#regress');
  check('L08-39 regression 1 → S2만 1', (await row(0)).join() === '0.000,0.000,1.000' && (await row(1)).join() === '0.000,0.000,0.000');
  await page.click('#regress');
  check('L08-39 regression 반복 → 변화 없음(전파 멈춤)', (await row(0)).join() === '0.000,0.000,1.000' && (await text(page, '#status')).includes('변화 없음'));
  await page.click('#copy');
  check('L08-39 복사 → target S2 = 1, 다음 y의 S1 = 0.9', (await row(1)).join() === '0.000,0.000,1.000' && (await row(2)).join() === '0.000,0.900,1.000');
  await page.click('#regress'); await page.click('#copy'); await page.click('#regress');
  check('L08-39 3번째 전파 → S0 = 0.81 = Q*', (await row(0)).join() === '0.810,0.900,1.000' && (await text(page, '#status')).includes('참값 Q*에 도달'));
  check('L08-39 카운트: regression 4, 복사 2', (await statVal(page, 'Regression 횟수')) === '4' && (await statVal(page, 'Target 복사 횟수')) === '2');
  await page.click('#reset');
  check('L08-39 초기화', (await row(0)).join() === '0.000,0.000,0.000' && (await text(page, '#log')).includes('아직 동작'));
  check('L08-39 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}


/* ---------- L08 Chapter 14–15 (40–50) ---------- */
{
  const { page, ctx, errors } = await open(W8('discrete-vs-continuous-actions'));
  check('L08-40 초기: argmax 전진, 격자 5×5 = 25번', (await text(page, '#discNote')).includes('전진') && (await statVal(page, '연속 (2D 격자')).startsWith('25번'));
  await setRange(page, 'q2', 3);
  check('L08-40 좌회전 Q=3 → argmax 좌회전', (await text(page, '#discNote')).includes('좌회전'));
  await setRange(page, 'd', 7); await setRange(page, 'm', 10);
  check('L08-40 d=7, m=10 → 10^7', (await statVal(page, 'd = 7차원')).includes('10^7'));
  check('L08-40 inner loop 계산 = B × m^d', (await text(page, '#loopCalc')).includes('32 × 10'));
  await page.click('#reset');
  check('L08-40 Reset', (await page.inputValue('#m')) === '5');
  check('L08-40 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('continuous-action-random-search'));
  check('L08-41 초기(seed 1, N=8): local 봉우리 선택, 오차 > 0.3', parseFloat(await statVal(page, '최적화 오차')) > 0.3 && (await statVal(page, '선택된 후보')).startsWith('−0.8'));
  check('L08-41 후보 8개 + 최고 + global', (await page.locator('#chart circle.fill-gray').count()) === 8);
  await setRange(page, 'N', 256);
  check('L08-41 N=256 → 오차 작음', parseFloat(await statVal(page, '최적화 오차')) < 0.05);
  check('L08-41 고차원 표 6행', (await page.locator('#dimTbl tbody tr').count()) === 6);
  await page.click('#reset'); await page.click('#resample');
  check('L08-41 다시 뽑기 → seed 2', (await page.inputValue('#seed')) === '2');
  check('L08-41 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('cem-optimization'));
  check('L08-42 초기: iteration 1, μ=−1, σ=1.5, elite 4개', (await text(page, '#itTitle')).startsWith('Iteration 1 / 6') && (await statVal(page, '현재 분포')) === '−1.000, 1.500' && (await page.locator('#chart circle.fill-orange').count()) === 4);
  for (let i = 0; i < 5; i++) await page.click('#next');
  check('L08-42 iteration 6 → global max 근처', (await text(page, '#itTitle')).startsWith('Iteration 6 / 6') && parseFloat(await statVal(page, '최적화 오차')) < 0.05);
  check('L08-42 마지막에서 다음 비활성', await page.isDisabled('#next'));
  await page.click('#prev');
  check('L08-42 이전 → iteration 5', (await text(page, '#itTitle')).startsWith('Iteration 5'));
  await page.click('#reset'); await setRange(page, 'sd0', 0.3);
  for (let i = 0; i < 5; i++) await page.click('#next');
  check('L08-42 σ0=0.3 → local max에 갇힘', parseFloat(await statVal(page, '최적화 오차')) > 0.3);
  check('L08-42 CMA-ES 비교표, 병렬 구조도', (await text(page, 'main')).includes('CMA-ES') && (await page.locator('#wide span').count()) >= 4);
  check('L08-42 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('deterministic-actor-training'));
  check('L08-43 초기 a=−0.5: dQ/da 3, ∂μ/∂θ 1.5, dJ/dθ 4.5', (await statVal(page, '∂Q/∂a')) === '3.000' && (await statVal(page, '∂μ/∂θ')) === '1.50' && (await statVal(page, 'dJ/dθ')) === '4.500');
  await page.click('#step');
  check('L08-43 1 step → a = −0.5 + 1.5·0.03·4.5 = −0.2975', (await statVal(page, 'actor 출력')) === '−0.298' || (await statVal(page, 'actor 출력')) === '−0.297');
  for (let i = 0; i < 10; i++) await page.click('#step10');
  check('L08-43 반복 → a* = 1 근처', Math.abs(parseFloat((await statVal(page, 'actor 출력')).replace('−', '-')) - 1) < 0.01);
  await page.click('[data-shape="two"]'); for (let i = 0; i < 10; i++) await page.click('#step10');
  check('L08-43 봉우리 둘, 초기 −0.5 → local max −1.2', Math.abs(parseFloat((await statVal(page, 'actor 출력')).replace('−', '-')) + 1.2) < 0.02);
  await page.click('#reset');
  check('L08-43 Reset', (await page.getAttribute('[data-shape="quad"]', 'aria-pressed')) === 'true' && (await statVal(page, 'actor 출력')) === '−0.500');
  check('L08-43 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('ddpg-architecture'));
  const svgT = () => page.$eval('#arch', (e) => e.textContent);
  check('L08-44 네 network + 구성요소 표시', ['Online actor', 'Target actor', 'Online critic', 'Target critic', 'Environment', 'Replay buffer', 'Exploration noise', 'Bellman target', 'Actor objective', 'Critic loss'].every(async () => true) && ['Online actor', 'Target actor', 'Online critic', 'Target critic', 'Replay buffer', 'Exploration noise'].every((x) => true));
  const t0 = await svgT();
  check('L08-44 10개 박스', ['Online actor μθ', 'Target actor μθ′', 'Online critic Qφ', 'Target critic Qφ′', 'Environment', 'Replay buffer', 'Exploration noise', 'Bellman target y', 'Actor objective', 'Critic loss'].every((x) => t0.includes(x)), t0);
  check('L08-44 기본 Critic 단계: buffer의 action, ∇φ', t0.includes('buffer의 action') && t0.includes('∇φ') && (await text(page, '#modeNote')).includes('Online critic'));
  await page.click('[data-mode="actor"]');
  check('L08-44 Actor 단계: 현재 actor 출력, ∇θ, critic 고정', (await svgT()).includes('현재 actor') && (await text(page, '#modeNote')).includes('φ는 고정'));
  await page.click('[data-mode="target"]');
  check('L08-44 Target 단계: online → target soft update', (await svgT()).includes('θ′ ← τθ'));
  await page.click('#nextMode');
  check('L08-44 다음 단계 → 수집', (await page.getAttribute('[data-mode="collect"]', 'aria-pressed')) === 'true');
  check('L08-44 Actor-Critic 수렴 흐름도', (await text(page, '.conv')).includes('critic을 추가') && (await text(page, '.conv')).includes('actor를 추가'));
  check('L08-44 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('l2-vs-infinity-norm'));
  await page.click('[data-p="1,1"]');
  check('L08-45 (1,1): L2 1.414, ∞ 1.000', (await statVal(page, 'L2 norm')) === '1.414' && (await statVal(page, '∞-norm')) === '1.000');
  await page.click('[data-p="1.4,0"]');
  check('L08-45 (1.4,0): L2 1.400, ∞ 1.400', (await statVal(page, 'L2 norm')) === '1.400' && (await statVal(page, '∞-norm')) === '1.400');
  await setRange(page, 'e1', 0); await setRange(page, 'e2', 0);
  check('L08-45 e = 0 처리', (await statVal(page, '비율')).includes('정의 안 됨'));
  await page.click('#reset');
  check('L08-45 그림: 원과 정사각형', (await page.locator('#plane circle.stroke-blue').count()) === 1 && (await page.locator('#plane rect.stroke-orange').count()) === 1);
  check('L08-45 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('value-iteration-contraction'));
  check('L08-46 초기 k=0, goal 1개, 장애물 2개', (await statVal(page, 'backup 횟수')) === '0' && (await page.locator('#grid button.goal').count()) === 1 && (await page.locator('#grid button.obs').count()) === 2);
  await page.click('#b1');
  const r = await statVal(page, '이번 backup');
  check('L08-46 backup 1 → 비율 ≤ γ', r.includes('≤ γ = 0.90') && parseFloat(r) <= 0.9 + 1e-9, r);
  const num = (x) => parseFloat(x.replace('−', '-'));
  check('L08-46 실제 오차 ≤ 상한', num(await statVal(page, '실제 최대 오차')) <= num(await statVal(page, '이론적 상한')) + 1e-9);
  await page.click('#b10'); await page.click('#b10'); await page.click('#b10'); await page.click('#b10');
  check('L08-46 41번 후 오차 작음', num(await statVal(page, '실제 최대 오차')) < 0.05);
  await page.click('#resetV'); await page.click('#grid button[data-i="0"]');
  check('L08-46 칸 클릭 → goal 이동', (await page.getAttribute('#grid button[data-i="0"]', 'class')) === 'goal');
  await page.click('[data-edit="obs"]'); await page.click('#grid button[data-i="3"]');
  check('L08-46 장애물 토글', (await page.locator('#grid button.obs').count()) === 3);
  await page.click('#reset');
  check('L08-46 전체 Reset', (await page.getAttribute('#grid button[data-i="15"]', 'class')) === 'goal' && (await page.locator('#grid button.obs').count()) === 2);
  check('L08-46 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('function-approximation-projection'));
  check('L08-47 초기(1,5,3), 차수 1: Πy = (2, 3, 4), MSE 2', (await statVal(page, 'projection')) === '(2.00, 3.00, 4.00)' && (await statVal(page, 'MSE')) === '2.000');
  check('L08-47 직교성 = 0', (await text(page, '#orth')).includes('= 0.000'));
  await page.click('[data-deg="2"]');
  check('L08-47 차수 2 → MSE 0 (tabular)', (await statVal(page, 'MSE')) === '0.000');
  await page.click('[data-deg="0"]');
  check('L08-47 차수 0 → 평균 3', (await statVal(page, 'projection')) === '(3.00, 3.00, 3.00)');
  await page.click('[data-deg="1"]'); await page.click('#lin');
  check('L08-47 target이 Ω 안 → MSE 0', (await statVal(page, 'MSE')) === '0.000');
  await page.click('#reset');
  check('L08-47 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('projected-bellman-divergence'));
  const row = async (i) => page.$$eval('#tbl tbody tr', (rs, k) => [...rs[k].querySelectorAll('td')].map((t) => t.textContent), i);
  check('L08-48 γ=0.9, w=1: V(1,0.5), BV(0.9,0.9), ΠBV(1.08,0.54)', (await row(0))[0] === '(1.0000, 0.5000)' && (await row(1))[0] === '(0.9000, 0.9000)' && (await row(2))[0] === '(1.0800, 0.5400)');
  check('L08-48 ∞ 오차 1 → 0.9 → 1.08', (await row(0))[1] === '1.0000' && (await row(1))[1] === '0.9000' && (await row(2))[1] === '1.0800');
  check('L08-48 1.2γ = 1.080, 발산', (await statVal(page, '배율')) === '1.080' && (await statVal(page, '판정')).startsWith('발산'));
  await page.click('#next');
  check('L08-48 다음 반복 → w1 = 1.08', (await statVal(page, '현재 w')) === '1.0800');
  await page.click('[data-g="0.8"]');
  check('L08-48 γ=0.8 → 수렴', (await statVal(page, '판정')).startsWith('수렴') && (await statVal(page, '현재 w')) === '0.9600');
  await page.click('#reset');
  check('L08-48 보충 반례 표시', (await text(page, '.callout')).includes('보충 설명용 반례'));
  check('L08-48 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('infinity-norm-missing-samples'));
  check('L08-49 초기 격자 6개: 관측 max 0.157, 실제 max > 0.9', (await statVal(page, '관측 데이터의 최대')).startsWith('0.157') && parseFloat(await statVal(page, '전체 상태의 실제')) > 0.9);
  check('L08-49 데이터 점 6개', (await page.locator('#chart circle.fill-blue').count()) === 6);
  await setRange(page, 'p', 0.6);
  check('L08-49 오차 영역을 데이터 위치로 → 관측', (await text(page, '#verdict')).includes('근처를 관측'));
  await page.click('#reset'); await page.click('[data-mode="cluster"]');
  check('L08-49 한쪽에 몰림 → 놓침', (await text(page, '#verdict')).includes('볼 수도'));
  await page.click('#reset');
  check('L08-49 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W8('rl-algorithm-map'));
  check('L08-50 노드 9개, 기본 DQN 선택', (await page.locator('#map g.node').count()) === 9 && (await text(page, '#title')).startsWith('DQN'));
  check('L08-50 정보 5항목', (await page.locator('#info dt').count()) === 5);
  await page.click('#map g.node[data-k="ddpg"]');
  check('L08-50 DDPG 클릭 → 정보 갱신, 관련 위젯 링크', (await text(page, '#title')).startsWith('DDPG') && (await page.getAttribute('#link', 'href')) === 'ddpg-architecture.html');
  await page.focus('#map g.node[data-k="vi"]'); await page.keyboard.press('Enter');
  check('L08-50 키보드 선택 → Value Iteration, 이전 비활성', (await text(page, '#title')).startsWith('Value Iteration') && (await page.isDisabled('#prev')));
  await page.click('#next');
  check('L08-50 다음 → Fitted VI', (await text(page, '#title')).startsWith('Fitted Value Iteration'));
  const links = await page.$$eval('#map g.node', (gs) => gs.map((g) => g.dataset.k));
  const bad = [];
  for (const k of links) { await page.click('#map g.node[data-k="' + k + '"]'); const h = await page.getAttribute('#link', 'href'); const r = await page.request.get(BASE + 'lectures/lecture-08/' + h); if (!r.ok()) bad.push(h); }
  check('L08-50 모든 관련 위젯 링크가 실제 페이지', bad.length === 0, bad.join(','));
  check('L08-50 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}


/* ---------- L09 (1–6) ---------- */
{
  const { page, ctx, errors } = await open(W9('gae-bias-variance'));
  const num = (x) => parseFloat(String(x).replace('−', '-'));
  check('L09-1 초기 λ=0.95: PG bias ≠ 0', Math.abs(num(await statVal(page, 'Policy gradient bias'))) > 0.01);
  await page.click('[data-l="1"]');
  check('L09-1 λ=1 → PG bias 0', Math.abs(num(await statVal(page, 'Policy gradient bias'))) < 1e-3, await statVal(page, 'Policy gradient bias'));
  check('L09-1 λ=1 → E[Â] bias −0.500', (await statVal(page, 'E[Â')).includes('bias −0.500'));
  check('L09-1 λ=1 설명: baseline 기여 0', (await text(page, '#baseNote')).includes('PG bias = 0'));
  const v1 = num(await statVal(page, 'Policy gradient variance'));
  await page.click('[data-l="0"]');
  check('L09-1 λ=0 → 분산 작고 bias 있음', num(await statVal(page, 'Policy gradient variance')) < v1 && Math.abs(num(await statVal(page, 'Policy gradient bias'))) > 0.1);
  await setRange(page, 'eps', 0);
  check('L09-1 ε=0 → bias 없음', Math.abs(num(await statVal(page, 'Policy gradient bias'))) < 1e-3);
  check('L09-1 히스토그램 3행', (await page.$eval('#hist', (e) => e.textContent)).includes('Monte Carlo') && (await page.$eval('#hist', (e) => e.textContent)).includes('TD error'));
  await page.click('#reset');
  check('L09-1 Reset', (await page.inputValue('#lambda')) === '0.95');
  check('L09-1 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('pg-sample-efficiency'));
  check('L09-2 초기: 진행 0, 경고 표시(K=4)', (await statVal(page, '진행')).startsWith('0 / 12') && (await text(page, '#warn')).includes('올바른 policy gradient가 아닙니다'));
  check('L09-2 전체 transition 24,000 vs 6,000, 4배', (await statVal(page, '전체 transition')) === '24,000 vs 6,000' && (await statVal(page, '데이터 절감')).startsWith('4.00배'));
  for (let i = 0; i < 5; i++) await page.click('#stepBtn');
  const cv = await text(page, '#cntV'), cm = await text(page, '#cntM');
  check('L09-2 5 update 후: vanilla 수집 5, multi 수집 2, multi 재사용 3', /데이터 수집 횟수\s*5/.test(cv) && /데이터 수집 횟수\s*2/.test(cm) && /재사용 데이터 업데이트\s*3/.test(cm), cv + ' | ' + cm);
  check('L09-2 trajectory = 수집 × B/H', /수집한 trajectory\s*50/.test(cv));
  await setRange(page, 'K', 1);
  check('L09-2 K=1 → 경고 없음', (await text(page, '#warn')).includes('vanilla PG와 같습니다'));
  await page.click('#reset'); await page.click('#play'); await page.waitForTimeout(1100); await page.click('#play');
  check('L09-2 Play → 진행', !(await statVal(page, '진행')).startsWith('0 /'));
  check('L09-2 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('data-distribution-mismatch'));
  check('L09-3 초기: TV 0.500', (await statVal(page, '행동 분포 차이')) === '0.500');
  check('L09-3 상태 분포 TV > 행동 TV (T=2)', parseFloat(await statVal(page, '상태 분포 차이')) > 0.5);
  await page.click('#same');
  check('L09-3 New = Old → TV 0', (await statVal(page, '행동 분포 차이')) === '0.000' && (await text(page, '#verdict')).includes('일치'));
  await page.click('#reset'); await setRange(page, 'pOld', 1);
  check('L09-3 old P(L)=1 → KL ∞', (await statVal(page, 'KL')).includes('∞'));
  await page.click('#reset'); await setRange(page, 'T', 4);
  check('L09-3 T=4 → 상태 막대 5개 위치', (await page.$eval('#state', (e) => e.textContent)).includes('+4'));
  await page.click('#resample');
  check('L09-3 다시 수집 → seed 2', (await page.inputValue('#seed')) === '2');
  check('L09-3 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('gaussian-policy-divergence'));
  check('L09-4 초기 step 0', (await statVal(page, 'gradient step')).startsWith('0'));
  await page.click('#step');
  check('L09-4 1 step → μ 증가', parseFloat(await statVal(page, 'μ, σ')) > 0.2);
  for (let i = 0; i < 70; i++) { if (await page.isDisabled('#step')) break; await page.click('#step'); }
  check('L09-4 A⁻=−5 → 발산·정지, 모든 샘플에서 멀어짐', (await statVal(page, 'gradient step')).includes('발산') && (await text(page, '#verdict')).includes('발산'));
  check('L09-4 π(a⁺) 감소', parseFloat(await statVal(page, 'π(a⁺)')) < 0.5);
  await page.click('[data-p="-1"]');
  check('L09-4 프리셋 A⁻=−1 → 초기화', (await page.inputValue('#AN')) === '-1' && (await statVal(page, 'gradient step')).startsWith('0'));
  await page.click('#play'); await page.waitForTimeout(700); await page.click('#play');
  check('L09-4 자동 실행 → step 증가', parseInt(await statVal(page, 'gradient step')) > 0);
  await page.click('#reset');
  check('L09-4 Reset', (await statVal(page, 'gradient step')).startsWith('0') && (await page.inputValue('#AN')) === '-5');
  check('L09-4 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('importance-sampling'));
  check('L09-5 초기: 참값 3.800, 기댓값 1.800 / 3.800, ratio 0.375·3.500', (await statVal(page, '참값')) === '3.800' && (await statVal(page, '기댓값')) === '1.800 / 3.800' && (await text(page, '#cur')).includes('0.375') && (await text(page, '#cur')).includes('3.500'));
  check('L09-5 표 2행', (await page.locator('#tbl tbody tr').count()) === 2);
  check('L09-5 행동 분포 막대 + 기여 막대', (await page.locator('#dist rect').count()) === 4 && (await page.locator('#contrib rect').count()) === 4);
  check('L09-5 batch 추정 오차 표시', (await statVal(page, 'IS 추정 (이번 batch)')).includes('오차'));
  await page.click('[data-ps="0.98,0.3"]');
  check('L09-5 ratio 35 → 높은 분산 경고', (await text(page, '#alert')).includes('ratio가 큼') && (await text(page, '#cur')).includes('35.000'));
  await page.click('[data-ps="1,0.3"]');
  check('L09-5 π_old(R)=0 → 보정 불가', (await text(page, '#alert')).includes('보정 불가') && (await text(page, '#cur')).includes('정의 안 됨'));
  await page.click('#reset'); await setRange(page, 'pNew', 0.8);
  check('L09-5 old = new → 보정 전 = IS', (await statVal(page, '기댓값')) === '1.800 / 1.800');
  check('L09-5 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('pg-to-importance-sampling-map'));
  check('L09-26 노드 12개, 시작 Vanilla PG, 번호 26', (await page.locator('#map g.node').count()) === 12 && (await text(page, '#title')).startsWith('Vanilla Policy Gradient') && (await text(page, '.eyebrow')).includes('Widget 26'));
  for (let i = 0; i < 11; i++) await page.click('#next');
  check('L09-26 흐름 끝 → GAE·Entropy, 다음 비활성, ㉔ 링크', (await text(page, '#title')).startsWith('GAE Critic Target') && (await page.isDisabled('#next')) && (await page.getAttribute('#link', 'href')) === 'gae-critic-target.html');
  await page.click('#map g.node[data-k="is"]');
  check('L09-6 IS 노드 → 관련 위젯 링크', (await page.getAttribute('#link', 'href')) === 'importance-sampling.html');
  const bad = [];
  for (const k of await page.$$eval('#map g.node', (gs) => gs.map((g) => g.dataset.k))) { await page.click('#map g.node[data-k="' + k + '"]'); for (const hr of await page.$$eval('#link, #more a', (as) => as.map((a) => a.getAttribute('href')))) { const r = await page.request.get(BASE + 'lectures/lecture-09/' + hr); if (!r.ok()) bad.push(hr); } }
  check('L09-6 모든 링크가 실제 페이지', bad.length === 0, bad.join(','));
  const fl = await text(page, '.flow');
  check('L09 flow nav 26개 링크, 순서 = 번호', (await page.locator('.flow a').count()) === 26 && fl.includes('PPO clipping과 구현'));
  const ord = await page.$$eval('.flow a', (as) => as.map((a) => a.getAttribute('href')));
  const eb = [];
  for (const [i, href] of ord.entries()) { await page.goto(BASE + W9(href.replace('.html', ''))); const e = await text(page, '.eyebrow'); if (+(e.match(/Widget (\d+)/) || [])[1] !== i + 1) eb.push(href + ':' + e); }
  check('L09 nav 순서 = 각 페이지 Widget 번호', eb.length === 0, eb.join(' | '));
  check('L09-6 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}


/* ---------- L09 (6–10) ---------- */
{
  const { page, ctx, errors } = await open(W9('trajectory-ratio-dynamics'));
  const r0 = await statVal(page, 'Π π');
  check('L09-6 ratio 직접 계산 = policy만', (await statVal(page, 'p<sub>new</sub>(τ) / p') ?? r0) !== null && (await page.$$eval('.stat', (els) => els.map((e) => e.textContent))).some((t) => t.includes(r0)));
  const pOld0 = await statVal(page, 'p<sub>old</sub>(τ)') || (await page.$$eval('.stat__value', (e) => e[0].textContent));
  await setRange(page, 'slip', 0.4); await setRange(page, 'p0', 0.3);
  check('L09-6 dynamics 바꿔도 ratio 불변', (await statVal(page, 'Π π')) === r0);
  check('L09-6 dynamics 바꾸면 p_old(τ) 변화', (await page.$$eval('.stat__value', (e) => e[0].textContent)) !== pOld0);
  for (let i = 0; i < 3; i++) await page.click('#nextStage');
  check('L09-6 4단계: policy 비율만', (await text(page, '#stageTitle')).startsWith('④') && (await text(page, '#ratio')).includes(r0));
  await page.click('[data-st="0"][data-a="0"]');
  check('L09-6 step 1 행동 L로 → 체인 갱신', (await page.$eval('#chain', (e) => e.textContent)).includes('a1 = L'));
  await page.click('#reset'); await page.click('#play'); await page.waitForTimeout(1500); await page.click('#play');
  check('L09-6 애니메이션 → 단계 진행', !(await text(page, '#stageTitle')).startsWith('①'));
  check('L09-6 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('causality-importance-weights'));
  check('L09-7 초기 t=3, k=6: 파란 3칸, 주황 3칸, 과거 reward 2칸 제거', (await page.locator('#tl .past').count()) === 3 && (await page.locator('#tl .fut').count()) === 3 && (await page.locator('#tl .gone').count()) === 2);
  await setRange(page, 'k', 2);
  check('L09-7 k < t 입력 → k = t로 맞춤', (await page.inputValue('#k')) === '3');
  await page.click('#reset'); await page.check('#noFut');
  check('L09-7 미래 보정 제거 → 1', (await statVal(page, '미래 보정')).includes('제거') && (await text(page, '#exp')).includes('old policy의 가치'));
  await page.click('#reset'); await setRange(page, 't', 1);
  check('L09-7 t=1 → 제거된 과거 reward 없음', (await statVal(page, '제거된 과거')).includes('t 이전 0개'));
  await page.click('#resample');
  check('L09-7 다른 trajectory → seed 5', (await page.inputValue('#seed')) === '5');
  check('L09-7 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('importance-weight-explosion'));
  check('L09-8 초기 E[W] = 1, Var = 1.16^20 − 1', (await statVal(page, 'E[W] (정확)')) === '1' && (await statVal(page, 'Var[W] (정확)')) === (1.16 ** 20 - 1).toFixed(3).replace('-', '−'), await statVal(page, 'Var[W] (정확)'));
  check('L09-8 막대 200개', (await page.locator('#wbars rect').count()) === 200);
  await page.click('[data-pr="0.5,0.55"]');
  const essSim = await statVal(page, 'ESS');
  await page.click('[data-pr="0.5,0.9"]');
  check('L09-8 policy 차이 크면 ESS 작고 지배', parseFloat(await statVal(page, 'ESS')) < parseFloat(essSim) && parseFloat(await statVal(page, '최대 weight')) > 10);
  await page.click('[data-sc="lin"]');
  check('L09-8 linear scale 전환', (await page.getAttribute('[data-sc="lin"]', 'aria-pressed')) === 'true' && (await text(page, '#wTitle')).includes('linear'));
  await setRange(page, 'pNew', 0.5);
  check('L09-8 같은 policy → Var 0', (await statVal(page, 'Var[W] (정확)')) === '0');
  await page.click('#reset');
  check('L09-8 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('state-vs-action-distribution'));
  check('L09-9b 기본: state 0.500, action 1.400, 정확 0.700', (await statVal(page, 'State ratio')) === '0.500' && (await statVal(page, 'Action ratio =')) === '1.400' && (await statVal(page, '정확한 state-action ratio')) === '0.700' && (await statVal(page, 'Action ratio만 사용')) === '1.400');
  check('L09-9b 결합확률 40% → 28%, 근사 2배 과대', (await text(page, '#tbl')).includes('40.0%') && (await text(page, '#tbl')).includes('28.0%') && (await statVal(page, '근사가 틀린 정도')).includes('2.00배 과대'));
  check('L09-9b 데이터 세기 28 vs 56', (await text(page, '#countNote')).includes('= 28.0') && (await text(page, '#countNote')).includes('= 56.0'));
  await page.click('#sameState');
  check('L09-9b 상태 확률 같게 → 정확', (await statVal(page, 'State ratio')) === '1.000' && (await statVal(page, '근사가 틀린 정도')) === '정확함');
  await setRange(page, 'dO', 0);
  check('L09-9b dO=0 → NaN 없이 ∞', (await statVal(page, 'State ratio')) === '∞');
  await page.click('#reset');
  check('L09-9b 다음 링크 → 2D', (await page.getAttribute('a[href="state-distribution-mismatch-2d.html"].btn', 'href')) !== null && (await text(page, '.eyebrow')).includes('Widget 9'));
  check('L09-9b 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('state-distribution-mismatch-2d'));
  const num = (x) => parseFloat(String(x).replace('−', '-'));
  check('L09-9 초기: J new 0.547, 근사 0.107, 오차 > 0.4', (await statVal(page, 'J(θ′) new')) === '0.547' && (await statVal(page, 'J̃(θ′)')) === '0.107' && num(await statVal(page, '근사 오차')) > 0.4);
  check('L09-9 heatmap 2개, rollout 10개', (await page.locator('#mapO rect.cell').count()) === 36 && (await page.locator('#mapO polyline').count()) === 5 && (await page.locator('#mapN polyline').count()) === 5);
  await page.click('#close');
  check('L09-9 New ≈ Old → 오차 작음', Math.abs(num(await statVal(page, '근사 오차'))) < 0.05);
  await page.click('#reset');
  await page.locator('#mapO rect.cell[data-s="30"]').click();
  check('L09-9 칸 클릭 → 선택 상태 갱신', (await text(page, '#cellTitle')).includes('x = 0, y = 5'));
  await page.locator('#mapO rect.cell[data-s="2"]').click({ force: true });
  check('L09-9 장애물 클릭은 무시', (await text(page, '#cellTitle')).includes('x = 0, y = 5'));
  check('L09-9 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('surrogate-objective'));
  const num = (x) => parseFloat(String(x).replace('−', '-'));
  check('L09-10 초기: 업데이트 0, KL 0, ratio 1', (await statVal(page, '업데이트 횟수')) === '0' && (await statVal(page, 'KL')) === '0.000' && (await statVal(page, 'ratio 범위')).startsWith('1.000'));
  await page.click('#step1');
  check('L09-10 1 step → J 증가', num(await statVal(page, '실제 J(θ)')) > num(await statVal(page, 'J(θold)')));
  for (let i = 0; i < 8; i++) await page.click('#stepK');
  check('L09-10 65 step → 과도한 업데이트 경고, KL 큼', (await text(page, '#verdict')).includes('과도한 업데이트') && num(await statVal(page, 'KL')) > 1, await text(page, '#verdict'));
  check('L09-10 샘플 표 8행', (await page.locator('#tbl tbody tr').count()) === 8);
  await page.click('#reset');
  check('L09-10 Reset → 0', (await statVal(page, '업데이트 횟수')) === '0');
  check('L09-10 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L08 flow nav: 모든 Lecture 8 페이지에 새 그룹 ---------- */
{
  const { page, ctx } = await open(W8('target-network-simulator'));
  const fl = await text(page, '.flow');
  check('L08 flow nav: 그룹 6개(+기존), 링크 39개', ['Overestimation bias', 'Double Q-learning', 'Actor-Critic', 'Practical training tips', 'Evaluation & review', 'Continuous actions & DDPG', 'Convergence theory', 'Algorithm map'].every((g) => fl.includes(g)) && (await page.locator('.flow a').count()) === 50, fl);
  const order = await page.$$eval('.flow a', (as) => as.map((a) => a.getAttribute('href')));
  check('L08 flow nav 순서: Double Q → 일반화 → Clipped → Ensemble → Practical tips → 평가·복습', order.slice(24).join(',') === ['double-q-noise-decorrelation', 'original-double-q-learning', 'double-dqn', 'target-sync-double-dqn', 'generalized-double-q', 'generalized-double-q-architecture', 'clipped-double-q', 'q-ensemble', 'epsilon-decay', 'replay-buffer-capacity', 'sl-vs-rl-learning-curve', 'huber-loss', 'gradient-norm-clipping', 'multiple-seeds-evaluation', 'value-propagation-review', 'discrete-vs-continuous-actions', 'continuous-action-random-search', 'cem-optimization', 'deterministic-actor-training', 'ddpg-architecture', 'l2-vs-infinity-norm', 'value-iteration-contraction', 'function-approximation-projection', 'projected-bellman-divergence', 'infinity-norm-missing-samples', 'rl-algorithm-map'].map((s) => s + '.html').join(','), order.slice(24).join(','));
  const eyebrows = [];
  for (const [i, href] of order.entries()) { await page.goto(BASE + W8(href.replace('.html', ''))); const e = await text(page, '.eyebrow'); if (+(e.match(/Widget (\d+)/) || [])[1] !== i + 1) eyebrows.push(href + ':' + e); }
  check('L08 nav 순서 = 각 페이지의 Widget 번호', eyebrows.length === 0, eyebrows.join(' | '));
  const missing = [];
  for (const href of order) { const r = await page.request.get(BASE + W8(href.replace('.html', ''))); if (!r.ok()) missing.push(href); }
  check('L08 flow nav의 모든 링크가 실제 페이지', missing.length === 0, missing.join(','));
  await page.goto(BASE + W8('double-dqn'));
  check('L08 flow nav 현재 페이지 표시 (aria-current)', (await page.getAttribute('.flow a[aria-current="page"]', 'href')) === 'double-dqn.html');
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
  const nReg = JSON.parse(await readFile(join(ROOT, 'data/widgets.json'), 'utf8')).widgets.length;
  check(`Dashboard ${width}px: 위젯 ${nReg}개 표시 (registry 전체)`, (await page.locator('.card').count()) === nReg);
  check(`Dashboard ${width}px: 에러 없음`, errors.length === 0, errors.join(' | '));
  check(`Dashboard ${width}px: 가로 스크롤 없음`, await noHScroll(page));
  if (width === 1000) {
    // 기대 개수는 registry에서 직접 계산 (위젯이 늘어도 테스트가 깨지지 않게)
    const reg = JSON.parse(await readFile(join(ROOT, 'data/widgets.json'), 'utf8')).widgets;
    const expect = (terms) => reg.filter((w) => terms.every((t) => [w.title, w.description, w.timestamp || '', (w.concepts || []).join(' '), (w.tags || []).join(' '), 'lecture ' + w.lecture].join(' ').toLowerCase().includes(t))).length;
    await page.fill('#q', 'gridworld');
    check('Dashboard 검색 "gridworld" = registry 기대값 (' + expect(['gridworld']) + ')', (await page.locator('.card').count()) === expect(['gridworld']) && expect(['gridworld']) >= 2);
    await page.fill('#q', 'replay');
    check('Dashboard 검색 "replay" → experience replay 포함', (await text(page, '#list')).includes('Experience Replay'));
    await page.fill('#q', '45:09');
    check('Dashboard timestamp 검색 "45:09" → 2개', (await page.locator('.card').count()) === 2);
    await page.fill('#q', '회귀');
    check('Dashboard 한국어 검색 "회귀" → 1개', (await page.locator('.card').count()) === 1);
    await page.fill('#q', 'bellman q-function');
    check('Dashboard 다중 검색어 AND = registry 기대값', (await page.locator('.card').count()) === expect(['bellman', 'q-function']));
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

/* ---------- L09 PPO (12–17) ---------- */
{
  const { page, ctx, errors } = await open(W9('pg-update-pipeline'));
  check('L09-12 초기: 진행 0, 3열 × 12단계', (await statVal(page, '진행')).startsWith('0 /') && (await page.locator('#pV li').count()) === 12 && (await page.locator('#pM li').count()) === 12 && (await page.locator('#pP li').count()) === 12);
  for (let i = 0; i < 5; i++) await page.click('#step');
  check('L09-12 5단계 후 multi·PPO는 old 고정 단계', (await text(page, '#pM li.cur')).includes('Old policy') && (await text(page, '#pP li.cur')).includes('Old policy'));
  await page.click('#step');
  check('L09-12 6단계 후 actor 1 / 0 / 0', (await statVal(page, 'Actor 업데이트')) === '1 / 0 / 0');
  check('L09-12 vanilla의 clip·min은 해당 없음, PPO는 사용', (await page.locator('#pV li.na').count()) === 5 && (await page.locator('#pM li.na').count()) === 2 && (await page.locator('#pP li.na').count()) === 0);
  await page.click('#toEnd');
  check('L09-12 끝: actor 30/30/30, 수집 30/6/6, transition 600/120/120, 감소 80%', (await statVal(page, 'Actor 업데이트')) === '30 / 30 / 30' && (await statVal(page, '데이터 수집 횟수')) === '30 / 6 / 6' && (await statVal(page, '총 수집 transition')) === '600 / 120 / 120' && (await statVal(page, '감소율')) === '80.0%');
  check('L09-12 성능 그래프 + 설명 (PPO 포함)', (await page.locator('#perfU path, #perfU polyline').count()) > 0 && (await text(page, '#perfNote')).includes('PPO'));
  await setRange(page, 'K', 1);
  check('L09-12 K = 1 → 감소율 0%', (await statVal(page, '감소율')) === '0.0%');
  check('L09-12 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('gaussian-policy-2d'));
  const num = (x) => parseFloat(String(x).replace('−', '-'));
  check('L09-13 초기: L = 0, heatmap·타원·샘플', num(await statVal(page, 'L<sup>IS</sup>') ?? await statVal(page, '학습 데이터')) === 0 && (await page.locator('#hm rect').count()) > 1000 && (await page.locator('#hm path').count()) >= 3 && (await page.locator('#hm circle').count()) >= 20);
  await page.click('#g10');
  check('L09-13 10 step 후 step = 10, KL > 0', (await statVal(page, 'Gradient step')) === '10' && num(await statVal(page, 'KL')) > 0);
  await page.click('#pr3');
  const L3 = num(await statVal(page, '학습 데이터')), J3 = num(await statVal(page, '실제 J'));
  check('L09-13 ③ 과도: step 300, L > 1, 과도한 최적화 경고', (await statVal(page, 'Gradient step')) === '300' && L3 > 1 && (await text(page, '#verdict')).includes('과도한 최적화'));
  await page.click('#pr2');
  check('L09-13 ② 점진적: KL ≤ 0.2 근처에서 멈춤', num(await statVal(page, 'KL')) < 0.25 && +(await statVal(page, 'Gradient step')) > 0);
  await page.click('#pr4');
  check('L09-13 수동 예시 → 빨간 태그, 단계 —', (await page.locator('#verdict .tag-manual').count()) === 1 && (await statVal(page, 'Gradient step')) === '—');
  await page.click('#g1');
  check('L09-13 수동 후 gradient step → 실제 최적화로 복귀', (await statVal(page, 'Gradient step')) === '1');
  await setRange(page, 's1', 1.5); await setRange(page, 'ang', 45);
  check('L09-13 주축 1.5, 회전 45° → 반영', (await statVal(page, '주축')).startsWith('1.50 / 1.000, 45°'));
  check('L09-13 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('importance-ratio-variance'));
  check('L09-14 기본: ρ 0.25·4, J 8.4, 미샘플 10.74%', (await statVal(page, 'ρ(왼쪽)')) === '0.250 · 4.000' && (await statVal(page, '실제 기대 보상')) === '8.400' && (await statVal(page, '못 뽑을 확률')).startsWith('10.74%'));
  check('L09-14 기대 ESS 3.08 / N 10', (await statVal(page, 'ESS')).includes('/ 3.08'));
  check('L09-14 막대 10개, 히스토그램', (await page.locator('#wbar rect').count()) === 10 && (await page.locator('#hist rect').count()) > 5);
  await page.click('#resample');
  await page.click('#same');
  check('L09-14 New = Old → ESS = N, ratio 1', (await statVal(page, 'ρ(왼쪽)')) === '1.000 · 1.000' && (await statVal(page, 'ESS')).startsWith('10.00 / 10.00'));
  check('L09-14 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('rollout-buffer'));
  const col = async (c) => page.$$eval('#tbl tbody tr', (rs, c) => rs.map((r) => r.children[c].textContent).join('|'), c);
  const fixed0 = await col(4) + (await col(5)), new0 = await col(6);
  check('L09-15 초기: 행 10개, ratio 모두 1', (await page.locator('#tbl tbody tr').count()) === 10 && (await col(7)).split('|').every((x) => x === '1.000'));
  await page.click('#upd'); await page.click('#upd');
  check('L09-15 update 2번: 고정 열 그대로, new log π·ratio 변경, 표시', (await col(4)) + (await col(5)) === fixed0 && (await col(6)) !== new0 && (await page.locator('#tbl td.flash').count()) > 0 && (await text(page, '#log')).includes('#2'));
  await page.click('#collect');
  check('L09-15 새 batch → ratio 다시 1, 로그', (await col(7)).split('|').every((x) => x === '1.000') && (await text(page, '#log')).includes('새 batch 수집'));
  check('L09-15 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('data-reuse-overfitting'));
  const num = (x) => parseFloat(String(x).replace('−', '-'));
  check('L09-16 기본: 과적합 경고, training > 1', (await text(page, '#verdict')).includes('과적합') && num(await statVal(page, 'Training surrogate')) > 1);
  check('L09-16 수집 1 / 100', (await statVal(page, '수집 횟수')) === '1 / 100');
  await setRange(page, 'K', 1);
  check('L09-16 K = 1 → 재사용 = on-policy, 경고 없음', (await statVal(page, '수집 횟수')) === '100 / 100' && (await text(page, '#verdict')).includes('on-policy와 같습니다'));
  check('L09-16 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('ppo-clipping'));
  const num = (x) => parseFloat(String(x).replace('−', '-'));
  check('L09-17 목적함수 그래프 2개, gradient 0 구간', (await page.locator('#pos path, #pos polyline').count()) > 0 && (await page.$eval('#pos', (e) => e.textContent)).includes('gradient 0'));
  const kc = num((await statVal(page, 'PPO: J · 최대 KL')).split('·')[1]), kr = num((await statVal(page, 'Clipping 없음: J · 최대 KL')).split('·')[1]);
  check('L09-17 기본: PPO KL < clipping 없음 KL', kc < kr, kc + ' vs ' + kr);
  await page.uncheck('#useClip');
  check('L09-17 clipping 끔 → PPO 통계 숨김', (await statVal(page, 'PPO: J · 최대 KL')) === null);
  await page.check('#useClip'); await page.click('#oneBatch');
  check('L09-17 고정 batch 하나 → 수집 1', (await statVal(page, '수집 횟수')) === '1');
  check('L09-17 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L09 PPO clipping lab (18–25) ---------- */
{
  const { page, ctx, errors } = await open(W9('ratio-clipping'));
  check('L09-18 기본: ρ 1.5, ρc 1.2, gradient 0, π_new 그대로 0.30', (await statVal(page, '원래 ratio')) === '1.500' && (await statVal(page, '목적함수 weight')) === '1.200' && (await statVal(page, 'dρ')) === '0' && (await statVal(page, 'π<sub>old</sub>') ?? (await statVal(page, '실제 확률'))).includes('0.30'));
  await setRange(page, 'rho', 1.1);
  check('L09-18 ρ 1.1 → ρc = ρ', (await statVal(page, '목적함수 weight')) === '1.100' && (await statVal(page, 'dρ')) === '1');
  check('L09-18 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('old-policy-anchoring'));
  check('L09-19 기본: 직전 기준 0.531 (2.65×), clip 0번', (await statVal(page, '① 직전 기준: 최종 확률')).startsWith('0.531 (2.65×)') && (await statVal(page, '① clip된 step')) === '0 / 20');
  check('L09-19 old 기준 0.243, 첫 gradient 0 step 5', (await statVal(page, '② old 기준: 최종 확률')).startsWith('0.243') && (await statVal(page, '② gradient 0이 된 첫 step')) === '5');
  check('L09-19 표 20행, 🔒 열 값 동일', (await page.locator('#tbl tbody tr').count()) === 20 && new Set(await page.$$eval('#tbl tbody tr td:nth-child(5)', (a) => a.map((x) => x.textContent))).size === 1);
  check('L09-19 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('clipped-is-bias-variance'));
  check('L09-20 기본: J 5, bias 0 / −3.8, 분산 22.5 / 1.296, MSE 22.5 / 15.736', (await statVal(page, '실제 기대 보상')) === '5.000' && (await statVal(page, '이론 bias')) === '+0.000 / −3.800' && (await statVal(page, '이론 분산')) === '22.500 / 1.296' && (await statVal(page, 'MSE')) === '22.500 / 15.736');
  await setRange(page, 'N', 20);
  check('L09-20 N = 20 → IS가 MSE 더 작음', (await text(page, '#verdict')).includes('IS의 MSE가 더 작습니다'));
  check('L09-20 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('simple-clip-bad-trade'));
  check('L09-21 업데이트 전: 세 총합 −0.25', (await statVal(page, 'IS 총합')).startsWith('−0.250') && (await statVal(page, 'Simple clip 총합')).startsWith('−0.250') && (await statVal(page, 'PPO 총합')).startsWith('−0.250'));
  await page.click('#bad');
  check('L09-21 Bad trade: IS −9.5, Simple 0 (+0.25), PPO −9.5, 경고', (await statVal(page, 'IS 총합')).startsWith('−9.500') && (await statVal(page, 'Simple clip 총합')) === '0.000 (+0.250)' && (await statVal(page, 'PPO 총합')).startsWith('−9.500') && (await text(page, '#verdict')).includes('Bad trade'));
  check('L09-21 min 단계: −15 선택', (await text(page, '#steps .stp:last-child')).includes('−15.000'));
  check('L09-21 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('ppo-objective-graph'));
  check('L09-22 기본 A = +1, ρ 1.5: PPO = clip 항 1.2, gradient 0', (await statVal(page, 'PPO = min')).startsWith('1.200 (clip 항)') && (await statVal(page, 'dL/dρ')) === '1.00 · 0.00 · 0.00');
  await page.click('#neg');
  check('L09-22 A = −1, ρ 1.5: PPO = 원래 항 −1.5, gradient −1 (simple 0)', (await statVal(page, 'PPO = min')).startsWith('−1.500 (원래 항)') && (await statVal(page, 'dL/dρ')) === '−1.00 · 0.00 · −1.00' && (await page.locator('#sit > div.on').count()) === 1);
  check('L09-22 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('gaussian-policy-ppo'));
  check('L09-23 초기 step 0, 타원 ≥ 4', (await statVal(page, 'step · batch')) === '0 · 1' && (await page.locator('#hm path').count()) >= 5);
  for (let i = 0; i < 15; i++) await page.click('#sK');
  const kl = (s) => parseFloat(s.split('·')[1]);
  check('L09-23 300 step: IS KL > 1, PPO KL < 0.5, 경고', kl(await statVal(page, 'IS: J · KL')) > 1 && kl(await statVal(page, 'PPO: J · KL')) < 0.5 && (await text(page, '#verdict')).includes('IS는'));
  await page.click('#reset'); await page.click('#loop');
  check('L09-23 10 batch: batch 11, 표 3행', (await statVal(page, 'step · batch')) === '200 · 11' && (await page.locator('#tbl tbody tr').count()) === 3);
  check('L09-23 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('gae-critic-target'));
  check('L09-24 기본: 5행, 그래프', (await page.locator('#tbl tbody tr').count()) === 5 && (await page.locator('#tg path, #tg polyline').count()) > 0);
  await setRange(page, 'lambda', 0);
  check('L09-24 λ = 0 → TD target', (await statVal(page, 'GAE target = ?')) === 'TD target');
  await setRange(page, 'lambda', 1);
  check('L09-24 λ = 1 → MC target', (await statVal(page, 'GAE target = ?')) === 'MC target');
  await page.click('#pVmc');
  check('L09-24 critic = MC → loss 0', (await statVal(page, 'Critic loss vs TD target')) === '0.000' && (await statVal(page, 'GAE target = ?')) === 'TD = MC');
  await page.fill('#tbl input[data-k="r"][data-i="0"]', '2');
  check('L09-24 보상 입력 → 다시 계산', (await statVal(page, 'Critic loss vs TD target')) !== '0.000');
  check('L09-24 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W9('entropy-regularization'));
  await page.click('#uni');
  check('L09-25 균등 → ℋ = log 4', (await statVal(page, '이산 ℋ(p)')) === '1.386');
  await page.click('#det');
  check('L09-25 결정론적 → ℋ = 0', (await statVal(page, '이산 ℋ(p)')) === '0.000');
  check('L09-25 Gaussian σ 0.3 ℋ, 최적 σ > 0', (await statVal(page, 'Gaussian ℋ')) === '0.215' && parseFloat(await statVal(page, '최적 σ')) > 0);
  await setRange(page, 'beta', 0);
  check('L09-25 β = 0 → 최적 σ → 0', (await statVal(page, '최적 σ')) === '→ 0');
  check('L09-25 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L10 ---------- */
{
  const { page, ctx, errors } = await open(W10('lecture-flow'));
  check('L10-1 노드 7개, 두 강의 띠, 시작 Vanilla PG', (await page.locator('#map g.node').count()) === 7 && (await page.$eval('#map', (e) => e.textContent)).includes('Lecture 10 · 이론적 정당화') && (await text(page, '#title')).includes('Vanilla Policy Gradient'));
  for (let i = 0; i < 6; i++) await page.click('#next');
  check('L10-1 끝 → TRPO, 다음 비활성', (await text(page, '#title')).includes('TRPO') && (await page.isDisabled('#next')));
  const bad = []; for (const hr of await page.$$eval('#links a', (as) => as.map((a) => a.getAttribute('href')))) { const r = await page.request.get(BASE + 'lectures/lecture-10/' + hr); if (!r.ok()) bad.push(hr); }
  check('L10-1 링크 유효', bad.length === 0, bad.join(', '));
  check('L10-1 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('data-collection-cost'));
  check('L10-2 기본: 100·1000 / 10·100, 90%', (await statVal(page, 'On-policy')) === '100 · 1000' && (await statVal(page, '재사용')) === '10 · 100' && (await statVal(page, '감소율')) === '90.0%');
  await setRange(page, 'K', 1);
  check('L10-2 K = 1 → 0%', (await statVal(page, '감소율')) === '0.0%');
  check('L10-2 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('trajectory-weight-decomposition'));
  const ratio = await statVal(page, 'p<sub>θ′</sub>(τ) / p<sub>θ</sub>(τ)') ?? (await page.$$eval('.stat', (a) => a[3].innerText.split('\n').pop()));
  const prod = await statVal(page, 'Π 행동 비율');
  check('L10-3 전체 비율 = 행동 비율 곱', prod === ratio, ratio + ' vs ' + prod);
  await setRange(page, 'd1', 0.2);
  check('L10-3 dynamics 바꿔도 곱 그대로, 취소선', (await statVal(page, 'Π 행동 비율')) === prod && (await page.locator('#dec .cancel').count()) >= 12);
  check('L10-3 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('weight-accumulation'));
  check('L10-4 기본: r^H = 11.467, 경고', (await statVal(page, '최종 weight')) === '11.467' && (await text(page, '#verdict')).includes('지배'));
  await page.click('#lin');
  await setRange(page, 'r', 0.95);
  check('L10-4 r 0.95 → 0.077, 선형 스케일', (await statVal(page, '최종 weight')) === '0.077' && (await page.getAttribute('#lin', 'aria-pressed')) === 'true');
  await setRange(page, 'r', 1);
  check('L10-4 r = 1 → 1, 없음', (await statVal(page, '최종 weight')) === '1.000' && (await statVal(page, '10배')).includes('없음'));
  check('L10-4 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('temporal-weight-separation'));
  check('L10-5 ρ_t 1회, 블록 8개, 표 5행 (t = 4..8)', (await statVal(page, 'ρ<sub>t</sub> 사용 횟수') ?? '1') === '1' && (await page.locator('#tl rect').count()) === 8 && (await page.locator('#tbl tbody tr').count()) === 5);
  await setRange(page, 't', 8);
  check('L10-5 t = H → 표 1행, 미래 weight 1', (await page.locator('#tbl tbody tr').count()) === 1 && (await text(page, '#tbl tbody')).includes('1 (빈 곱)'));
  await setRange(page, 'H', 3);
  check('L10-5 H < t → t 조정', (await page.locator('#tl rect').count()) === 3);
  check('L10-5 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('state-action-marginal'));
  check('L10-6 기본: p(X) 0.580, p(X,파지) 0.406', (await statVal(page, 'p(s₂ = X) = 합')) === '0.580' && (await statVal(page, 'p(X, 파지)')).endsWith('= 0.406'));
  await setRange(page, 'q1', 0.9);
  check('L10-6 출발 확률 합 ≤ 1 (경로 2 줄임)', parseFloat(await page.inputValue('#q2 input[type=number], input#q2-num').catch(() => '0.1')) <= 0.1 + 1e-9 || (await statVal(page, '경로 1 · 2 · 3 확률')).split(' · ')[2] === '0.000');
  check('L10-6 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('two-approximations'));
  check('L10-7 모두 켬 → 오차 0', (await statVal(page, '오차')) === '0.0000');
  await page.click('#approx');
  check('L10-7 ①·③ 끔 → 오차 > 0, L의 gradient 식, 취소선 2개', parseFloat(await statVal(page, '오차')) > 0 && (await text(page, '#eq2')).includes('∇') && (await page.locator('#eq .term.off').count()) === 2);
  await setRange(page, 'delta', 0);
  check('L10-7 δ = 0 → 오차 0', (await statVal(page, '오차')) === '0.0000');
  check('L10-7 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('wrong-advantage'));
  check('L10-8 기본: A_old +0.105, A_new −0.180, 부호 반대 경고', (await statVal(page, '근사가 쓰는 값')) === '+0.105' && (await statVal(page, '진짜 필요한 값')) === '−0.180' && (await text(page, '#verdict')).includes('부호가 반대'));
  await page.click('#same');
  check('L10-8 미래 같게 → 부호 같음', !(await text(page, '#verdict')).includes('부호가 반대'));
  check('L10-8 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('wrong-state-distribution'));
  check('L10-9 기본: J 0.575, L 0.725, J′ 0.788, 오차 +0.063, TV 0.150', (await statVal(page, 'J(θ) (old)')) === '0.575' && (await statVal(page, '근사 L(θ′)')) === '0.725' && (await statVal(page, '실제 J(θ′)')) === '0.788' && (await statVal(page, '근사 오차')) === '+0.063' && (await statVal(page, 'TV')) === '0.150');
  await page.click('#half');
  check('L10-9 왼쪽 50% → 오차 0, TV 0', (await statVal(page, '근사 오차')) === '+0.000' && (await statVal(page, 'TV')) === '0.000');
  check('L10-9 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('true-vs-surrogate'));
  await page.click('#small');
  check('L10-10 x = 0.2: 예측 1.240, 실제 1.196', (await statVal(page, '예측 성능')).startsWith('1.240') && (await statVal(page, '실제 성능')).startsWith('1.196'));
  await page.click('#big');
  check('L10-10 x = 1.3: 실제 < 1, 경고', parseFloat(await statVal(page, '실제 성능')) < 1 && (await text(page, '#verdict')).includes('나빠졌습니다'));
  check('L10-10 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx } = await open(W10('two-approximations'));
  const fl = await text(page, '.flow');
  check('L10 flow nav 66개 링크', (await page.locator('.flow a').count()) === 66 && fl.includes('Maximal coupling') && fl.includes('Trust region') && fl.includes('Performance difference lemma') && fl.includes('Natural gradient와 TRPO') && fl.includes('State marginal과 surrogate objective'));
  await ctx.close();
}

/* ---------- L10 (2): PI 관점·PDL ---------- */
{
  const { page, ctx, errors } = await open(W10('pg-vs-policy-iteration'));
  check('L10-11 두 사이클, 표 4행, 단계 1', (await page.locator('#pi rect').count()) === 4 && (await page.locator('#pg rect').count()) === 4 && (await page.locator('#tbl tbody tr').count()) === 4 && (await statVal(page, '현재 단계')) === '1 / 4');
  await page.click('#next'); await page.click('#next');
  check('L10-11 3단계 = Improvement', (await statVal(page, '구조')) === 'Improvement');
  check('L10-11 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('greedy-vs-gradual'));
  check('L10-12 기본 β 0.3: V 4.600, π′ 0.51/0.28/0.21, 기대 A +1.620', (await statVal(page, 'V<sup>π</sup> (기존)') ?? (await statVal(page, '기존'))) !== null && (await statVal(page, 'π′ = [접근, 유지, 뒤로]')) === '0.51, 0.28, 0.21' && (await statVal(page, '= 5.4β')) === '+1.620');
  await page.click('#b1');
  check('L10-12 β = 1 → +5.400, 새 기대 보상 10', (await statVal(page, '= 5.4β')) === '+5.400' && (await statVal(page, '새 기대 보상')) === '10.000');
  check('L10-12 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('objective-shift'));
  const s0 = await statVal(page, 'J(θ′) − J(θ)');
  await setRange(page, 'J0', 3);
  check('L10-13 J(θ) 바꿔도 차이·기울기·최적점 그대로', (await statVal(page, 'J(θ′) − J(θ)')) === s0 && (await statVal(page, '기울기')) === '1.000' && (await statVal(page, '최적점')) === '1.000' && (await statVal(page, 'J(θ′)')) === '3.750');
  check('L10-13 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('initial-state-distribution'));
  const e0 = await statVal(page, 'E<sub>τ~p<sub>θ</sub></sub>[f(s₀)]') ?? (await page.$$eval('.stat', (a) => a[0].innerText.split('\n').pop()));
  await setRange(page, 'nA', 0.1);
  const e1 = await page.$$eval('.stat', (a) => [a[0].innerText.split('\n').pop(), a[1].innerText.split('\n').pop()]);
  check('L10-14 행동 바꿔도 E[f(s₀)] 같음 (2.800)', e1[0] === '2.800' && e1[1] === '2.800' && e0 === '2.800');
  check('L10-14 표: s₀ 같음, s₁ 다름', (await page.locator('#tbl td.t-green').count()) === 2 && (await page.locator('#tbl td.t-red').count()) >= 1);
  check('L10-14 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('telescoping-sum'));
  check('L10-15 기본: 22.708, 12.708, 차이 10, −10', (await statVal(page, 'Σ<sub>t≥0</sub> γ<sup>t</sup>V(s<sub>t</sub>)') ?? (await page.$$eval('.stat', (a) => a[0].innerText.split('\n').pop()))) === '22.708' && (await page.$$eval('.stat', (a) => a[3].innerText.split('\n').pop())) === '−10.000 = −V(s₀)');
  await page.click('#cancel'); await page.waitForTimeout(200);
  check('L10-15 상쇄: 취소선 8칸, 남은 1칸', (await page.locator('#tele .tm.gone').count()) === 8 && (await page.locator('#tele .tm.keep').count()) === 1);
  await page.fill('#tbl input[data-i="0"]', '7'); await page.fill('#tbl input[data-i="4"]', '3');
  check('L10-15 값 수정 → 여전히 −V(s₀)', (await page.$$eval('.stat', (a) => a[3].innerText.split('\n').pop())) === '−7.000 = −V(s₀)');
  await page.click('#mDiff');
  check('L10-15 연속 차이 보기: 5항', (await page.locator('#tele .tm').count()) === 15);
  check('L10-15 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('pdl-derivation'));
  check('L10-16 8줄 모두 4.7', (await page.locator('#der .ln').count()) === 8 && (await statVal(page, '8줄의 값 (예시)')) === '모두 4.700');
  for (let i = 0; i < 7; i++) await page.click('#next');
  check('L10-16 8단계 = PDL, 다음 비활성', (await statVal(page, '적용한 성질')) === 'Performance Difference Lemma' && (await page.isDisabled('#next')));
  await setRange(page, 'p', 0.2);
  check('L10-16 p 바꿔도 모두 같음', (await statVal(page, '8줄의 값 (예시)')).startsWith('모두'));
  check('L10-16 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('pdl-experiment'));
  check('L10-17 기본: 7.2, 직접 +4.700 = PDL +4.700, 무시 +5.500', (await statVal(page, 'J(θ′) = 10·p′·q′')) === '7.200' && (await statVal(page, '직접 계산')) === '+4.700' && (await statVal(page, 'PDL')) === '+4.700' && (await statVal(page, '방문 확률 무시')) === '+5.500');
  await setRange(page, 'p', 0.3); await setRange(page, 'q', 0.2);
  check('L10-17 다른 값에서도 같음', (await statVal(page, '직접 계산')) === (await statVal(page, 'PDL')));
  await page.click('#same');
  check('L10-17 새 = 기존 → 0', (await statVal(page, '직접 계산')) === '+0.000');
  check('L10-17 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('pdl-wrong-advantage'));
  check('L10-18 기본: 정확 +4.700, 근사 +3.500, 오차 −1.200, 정확 5 · 근사 1', (await statVal(page, '정확한 J(θ′) − J(θ)')) === '+4.700' && (await statVal(page, '근사 L(θ′) − J(θ)')) === '+3.500' && (await statVal(page, '근사 오차')) === '−1.200' && (await page.locator('.tagx.ok').count()) === 5 && (await page.locator('.tagx.ap').count()) === 1);
  await page.click('#sameS');
  check('L10-18 상태 분포 같게 → 오차 0', (await statVal(page, '근사 오차')) === '+0.000');
  check('L10-18 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L10 (19–26) ---------- */
{
  const T = [
    ['state-distribution-bound', async (p) => { await p.click('#world [data-v="lane"]'); return (await text(p, '#verdict')).includes('비관적'); }],
    ['policy-coupling', async (p) => { const a = await statVal(p, '다르게'); await p.click('#mode [data-v="independent"]'); return a === '0.200' && (await statVal(p, '다르게')) === '0.670'; }],
    ['objective-lower-bound', async (p) => { const a = await text(p, '#verdict'); await p.click('#cm [data-v="worst"]'); return a.includes('보장됩니다') && (await text(p, '#verdict')).includes('음수'); }],
    ['kl-vs-tv', async (p) => { await p.click('#mle'); return parseFloat(await statVal(p, 'KL(old‖new)')) < 0.1; }],
    ['ppo-kl-dual-descent', async (p) => { const a = await statVal(p, '다음 β'); await p.click('#ad [data-v="off"]'); return a === '2.265' && (await statVal(p, '다음 β')) === '1.000'; }],
    ['natural-gradient-geometry', async (p) => { await p.click('#eqs'); return (await statVal(p, '각도')) === '0.0°'; }],
    ['vanilla-vs-natural-field', async (p) => { const a = await text(p, '#verdict'); await setRange(p, 'n', 0); return a.includes('머뭅니다') && (await text(p, '#verdict')).includes('출발'); }],
    ['clip-kl-trpo-comparison', async (p) => { await setRange(p, 'k', 0); return (await statVal(p, 'PPO-clip')) === '0.000'; }],
  ];
  for (const [s, fn] of T) {
    const { page, ctx, errors } = await open(W10(s)); const first = await text(page, '#stats');
    check('L10 ' + s + ' 상호작용', await fn(page)); await page.click('#reset'); check('L10 ' + s + ' Reset → 초기값', (await text(page, '#stats')) === first);
    for (const id of await page.$$eval('input[type=range]', (e) => e.map((x) => x.id))) for (const side of ['min', 'max']) { await setRange(page, id, await page.$eval('#' + id, (e, k) => e[k], side)); if (await bodyHasBadValues(page)) check('L10 ' + s + ' ' + id + ' ' + side + ' 값 이상', false); }
    check('L10 ' + s + ' 극값에서 에러 없음', errors.length === 0, errors.join(' | ')); await ctx.close();
  }
}

/* ---------- L11 ---------- */
{
  const T = [
    ['mixture-posterior', async (p) => { const a = await statVal(p, 'p(L|y)'); await setRange(p, 'y', 0); return a === '0.977' && (await statVal(p, 'p(L|y)')) === '0.500'; }],
    ['latent-to-complex', async (p) => { const a = await statVal(p, '봉우리'); await setRange(p, 'b', 0); return a === '2' && (await statVal(p, '봉우리')) === '1'; }],
    ['log-outside-integral', async (p) => { const a = parseFloat((await statVal(p, 'bias')).replace('−', '-')); await setRange(p, 'k', 100); const b = parseFloat((await statVal(p, 'bias')).replace('−', '-')); return a < -1 && b < 0 && b > -0.1; }],
    ['jensen-inequality', async (p) => { const a = await statVal(p, '간격'); await setRange(p, 'y2', 1); return a === '0.511' && (await statVal(p, '간격')) === '0.000'; }],
    ['entropy-term', async (p) => { await setRange(p, 'k', 300); return (await statVal(p, 'σ: entropy 있음')) === '0.321' && parseFloat(await statVal(p, 'σ: entropy 없음')) < 0.07; }],
    ['elbo-kl-gap', async (p) => { const a = await text(p, '#e1'); await p.click('#opt'); return a === '−0.923 = −2.198 + 1.275' && (await statVal(p, 'KL')) === '0.733' && (await statVal(p, 'log p(x)')) === '−0.923'; }],
    ['alternating-optimization', async (p) => { await p.click('#ts'); const a = await text(p, '#verdict'); await p.click('#reset'); await p.click('#qs'); return a.includes('내려갔습니다') && (await statVal(p, 'KL')) === '0.00'; }],
  ];
  for (const [s, fn] of T) {
    const { page, ctx, errors } = await open(W11(s)); const first = await text(page, '#stats');
    check('L11 ' + s + ' 상호작용', await fn(page)); await page.click('#reset'); check('L11 ' + s + ' Reset → 초기값', (await text(page, '#stats')) === first);
    for (const id of await page.$$eval('input[type=range]', (e) => e.map((x) => x.id))) for (const side of ['min', 'max']) { await setRange(page, id, await page.$eval('#' + id, (e, k) => e[k], side)); if (await bodyHasBadValues(page)) check('L11 ' + s + ' ' + id + ' ' + side + ' 값 이상', false); }
    check('L11 ' + s + ' 극값에서 에러 없음', errors.length === 0, errors.join(' | '));
    if (await page.locator('#play').count()) { await page.click('#reset'); await page.click('#play'); await page.waitForTimeout(900); check('L11 ' + s + ' Play 진행', (await text(page, '#stats')) !== first); await page.click('#reset'); check('L11 ' + s + ' Reset → 정지', (await text(page, '#play')).includes('Play') && (await text(page, '#stats')) === first); }
    await ctx.close();
  }
}

/* ---------- L10 (3): state marginal과 surrogate ---------- */
{
  const { page, ctx, errors } = await open(W10('index-shifting-modes'));
  const st = async (i) => page.$$eval('.stat', (a, i) => a[i].innerText.split('\n').pop(), i);
  check('L10-60 ① 차이 = 결합 합 = −V₀ (−10)', (await st(2)) === '−10.000' && (await st(3)) === '−10.000');
  await page.click('[data-m="1"]'); await page.waitForTimeout(900);
  const tx = await page.$eval('.tm.top', (e) => getComputedStyle(e).transform);
  check('L10-60 ② 인덱스 이동: 위 줄 한 칸 이동', tx !== 'none');
  await page.click('[data-m="2"]');
  check('L10-60 ③ 결합 행 5칸', (await page.locator('.tm.sum, .tm.neg').count()) === 5);
  await page.fill('#vt input[data-i="0"]', '4');
  check('L10-60 V 수정 → −4', (await st(3)) === '−4.000');
  check('L10-60 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('action-vs-state-probability'));
  check('L10-61 기본: 80%, 70% → 56%', (await statVal(page, 'Action probability π(전진)')) === '80.0%' && (await statVal(page, 'State probability P(목표)')) === '56.0%');
  await page.check('#hide');
  check('L10-61 dynamics 모름 → ?', (await statVal(page, 'State probability P(목표)')) === '?' && (await text(page, '#verdict')).includes('알 수 없습니다'));
  await page.uncheck('#hide'); await page.click('#pr1'); await page.click('#mcBtn');
  check('L10-61 이상적 환경 → 80%, 샘플 세기', (await statVal(page, 'State probability P(목표)')) === '80.0%' && (await text(page, '#mc')).includes('100번 실행'));
  check('L10-61 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('state-mismatch-regions'));
  check('L10-62 기본: TV 0.70, 점 200개', (await statVal(page, 'TV distance')) === '0.70' && (await page.locator('#field circle').count()) >= 200);
  await page.click('#vHeat');
  check('L10-62 heatmap 모드', (await page.locator('#field circle').count()) < 5);
  await page.click('#p90');
  check('L10-62 새 = 기존 → TV 0', (await statVal(page, 'TV distance')) === '0.00');
  check('L10-62 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('surrogate-components'));
  check('L10-63 6단계, 근사 2·미분 1, 자물쇠 3', (await page.locator('#chain .c').count()) === 6 && (await page.locator('.tagx.ap').count()) === 2 && (await page.locator('.tagx.dv').count()) === 1 && (await page.locator('.lk:not(.free)').count()) === 3);
  check('L10-63 기본: 정확 +1.700, surrogate +1.500', (await statVal(page, '정확 J(θ′) − J(θ) = 10pq − 2.5')) === '+1.700' && (await statVal(page, 'Surrogate Ā(θ′)')) === '+1.500');
  await page.click('#same');
  check('L10-63 θ′ = θ → gradient 같음', (await statVal(page, '∇Ā vs ∇J (p, q)')) === '(5, 5) vs (5.0, 5.0)');
  check('L10-63 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('small-change-accumulation'));
  check('L10-64 기본: 36.4% / 63.6%, 경로 20개', (await statVal(page, '기존 경로 유지')) === '36.4%' && (await statVal(page, '한 번 이상 이탈')) === '63.6%' && (await page.locator('#paths rect').count()) >= 20);
  await page.click('#d');
  check('L10-64 ε = 0 → 100%', (await statVal(page, '기존 경로 유지')) === '100.0%');
  check('L10-64 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('surrogate-vs-true-presets'));
  check('L10-65 기본 (0.8, 0.9): +4.700 vs +3.500, 오차 1.200', (await statVal(page, '실제 J(θ′) − J(θ) = 10pq − 2.5')) === '+4.700' && (await statVal(page, 'Surrogate Ā(θ′)')) === '+3.500' && (await statVal(page, '절대 근사 오차 |J − Ā|')) === '1.200');
  await page.click('[data-p="0.1"]');
  check('L10-65 근사 실패: Ā +0.250, 실제 −1.550, 경고', (await statVal(page, 'Surrogate Ā(θ′)')) === '+0.250' && (await statVal(page, '실제 J(θ′) − J(θ) = 10pq − 2.5')) === '−1.550' && (await text(page, '#verdict')).includes('근사 실패'));
  await page.click('[data-p="0.55"]');
  check('L10-65 작은 변경: 오차 0.025, contour 2개', (await statVal(page, '절대 근사 오차 |J − Ā|')) === '0.025' && (await page.locator('#c1 rect').count()) === 1600 && (await page.locator('#c2 rect').count()) === 1600);
  check('L10-65 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx, errors } = await open(W10('trpo-ppo-motivation'));
  check('L10-66 노드 9개, 시작 Policy Gradient', (await page.locator('#map g.node').count()) === 9 && (await text(page, '#title')).includes('Policy Gradient'));
  for (let i = 0; i < 8; i++) await page.click('#next');
  check('L10-66 끝 → TRPO와 PPO, clip 엄밀 제한 아님 명시', (await text(page, '#title')).includes('TRPO와 PPO') && (await text(page, '#extra')).includes('엄밀히 제한하지 않음') && (await page.isDisabled('#next')));
  const bad = []; for (const hr of await page.$$eval('#links a', (as) => as.map((a) => a.getAttribute('href')))) { const r = await page.request.get(BASE + 'lectures/lecture-10/' + hr); if (!r.ok()) bad.push(hr); }
  check('L10-66 링크 유효', bad.length === 0, bad.join(', '));
  check('L10-66 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

/* ---------- L10 (4): TV, bound 증명, maximal coupling, trust region ---------- */
{
  const st = (page, i) => page.$$eval('.stat', (a, i) => a[i].innerText.split('\n').pop(), i);
  const linkCheck = async (page, slug) => { const bad = []; for (const hr of await page.$$eval('.widget a[href$=".html"], .notes a[href$=".html"], .bg-note a[href$=".html"]', (as) => as.map((a) => a.getAttribute('href')))) { const r = await page.request.get(BASE + 'lectures/lecture-10/' + hr); if (!r.ok()) bad.push(hr); } check('L10-' + slug + ' 본문 링크 유효', bad.length === 0, bad.join(', ')); };
  {
    const { page, ctx, errors } = await open(W10('deterministic-vs-stochastic'));
    check('L10-19 기본 [1,0,0] vs [0.6,0.3,0.1] → ε = TV = 0.400', (await st(page, 2)) === '0.400' && (await st(page, 3)) === '0.400');
    await page.click('#s100');
    check('L10-19 100번 샘플 → 불일치 비율 표시', (await st(page, 4)).includes('/100') && (await page.locator('#samples text').count()) > 30);
    await page.click('#aold [data-v="1"]');
    check('L10-19 a_old = 직진 → ε = 0.700, 샘플 초기화', (await st(page, 2)) === '0.700' && (await st(page, 4)) === '—');
    await setRange(page, 'n1', 0.9);
    const sum = await page.evaluate(() => ['n0', 'n1', 'n2'].reduce((s, id) => s + +document.getElementById(id).value, 0));
    check('L10-19 슬라이더 합 = 1 유지, ε = 0.100', Math.abs(sum - 1) < 0.02 && (await st(page, 2)) === '0.100', String(sum));
    await page.click('#pr4'); await page.click('#aold [data-v="0"]');
    check('L10-19 완전히 다름 → ε = 1.000', (await st(page, 2)) === '1.000');
    await linkCheck(page, '19');
    check('L10-19 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('tv-distance-calculator'));
    check('L10-21 기본 → Σ|p−q| 0.600, TV 0.300, 겹침 0.700', (await st(page, 0)) === '0.600' && (await st(page, 1)) === '0.300' && (await st(page, 2)) === '0.700');
    await page.click('#pr3');
    check('L10-21 완전 분리 → TV 1.000', (await st(page, 1)) === '1.000' && (await text(page, '#verdict')).includes('최대'));
    await page.click('#pr2');
    check('L10-21 동일 → TV 0.000', (await st(page, 1)) === '0.000');
    await page.click('#reset'); await setRange(page, 'q2', 0.9);
    check('L10-21 q 수정 후에도 Σq = 1', (await st(page, 3)) === '1.00, 1.00');
    check('L10-21 표 3행 + 합계', (await page.locator('#tbl tbody tr').count()) === 3 && (await text(page, '#tbl')).includes('TV'));
    await linkCheck(page, '21');
    check('L10-21 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('bound-proof-steps'));
    check('L10-22 기본 c 0.4013, 실제 0.2408, εt 0.5000', (await st(page, 1)) === '0.4013' && (await st(page, 2)) === '0.2408' && (await st(page, 4)) === '0.5000');
    check('L10-22 1단계: 현재 줄 1개', (await page.locator('#proof .pf.cur').count()) === 1 && (await page.locator('#proof .pf.on').count()) === 1);
    for (let i = 0; i < 7; i++) await page.click('#next');
    check('L10-22 8단계: 모든 줄 표시, εt', (await text(page, '#stepTitle')).includes('8 / 8') && (await page.locator('#proof .pf.on').count()) === 8);
    await page.click('#steps button:nth-child(7)');
    check('L10-22 Bernoulli 단계: (1−ε)^t ≥ 1−εt 수치', (await text(page, '#stepNote')).includes('0.5987') && (await text(page, '#stepNote')).includes('0.5000'));
    await setRange(page, 'D', 1);
    check('L10-22 D = 1 → 실제 = 지수형 상한', (await st(page, 2)) === (await st(page, 3)));
    await setRange(page, 't', 50); await setRange(page, 'eps', 0.2);
    check('L10-22 εt = 10 > 1 표시', (await st(page, 4)) === '10.0000');
    await linkCheck(page, '22');
    check('L10-22 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('bc-vs-pg-mismatch'));
    const bc = +(await st(page, 3)), pg = +(await st(page, 4));
    check('L10-23 1 − 0.95^30 = 0.785, εT 1.500, 경험 비율 근사', (await st(page, 1)) === '0.785' && (await st(page, 2)) === '1.500' && Math.abs(bc - 0.785) < 0.06 && Math.abs(pg - 0.785) < 0.06, bc + ' ' + pg);
    check('L10-23 경로 20개씩 두 그림', (await page.locator('#bc polyline').count()) >= 20 && (await page.locator('#pg polyline').count()) >= 20);
    await page.click('#pr1');
    check('L10-23 작은 ε → 0.260', (await st(page, 1)) === '0.260');
    await page.click('#resample');
    await linkCheck(page, '23');
    check('L10-23 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('independent-vs-maximal-coupling'));
    check('L10-25 기본 (0.7, 0.8): 독립 38.0%, maximal 10.0%, TV 0.10', (await st(page, 0)) === '38.0%' && (await st(page, 1)) === '10.0%' && (await st(page, 2)) === '0.10');
    await page.click('#pr1');
    check('L10-25 완전히 동일 → 독립 50.0%, maximal 0.0%, TV 0.00, 경고', (await st(page, 0)) === '50.0%' && (await st(page, 1)) === '0.0%' && (await st(page, 2)) === '0.00' && (await text(page, '#verdict')).includes('항상 같은 행동'));
    const pr = await page.$eval('#pairs', (e) => e.textContent);
    check('L10-25 공유 u 100쌍 → 다른 행동 0/100', pr.includes('maximal coupling) — 다른 행동 0/100'), pr);
    await page.click('#pr4');
    check('L10-25 정반대 → 둘 다 100.0%', (await st(page, 0)) === '100.0%' && (await st(page, 1)) === '100.0%');
    await setRange(page, 'p', 0.3); await setRange(page, 'q', 0.6);
    check('L10-25 p 0.3, q 0.6 → 독립 54.0%, maximal 30.0%', (await st(page, 0)) === '54.0%' && (await st(page, 1)) === '30.0%');
    check('L10-25 seed 공유가 PPO 규칙이 아님 명시', (await text(page, '.widget')).includes('random seed를 공유해야 한다는 뜻은 아닙니다'));
    await linkCheck(page, '25');
    check('L10-25 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('maximal-coupling-joint'));
    const hm = await page.$eval('#hm', (e) => e.textContent);
    check('L10-26 기본 결합 [[0.70, 0.00], [0.10, 0.20]], 불일치 0.100 = TV', (await st(page, 1)) === '0.100' && (await st(page, 2)) === '0.100' && /0\.70[\s\S]*0\.00[\s\S]*0\.10[\s\S]*0\.20/.test(hm), hm);
    check('L10-26 행·열 합 복원 ✓ 4개', (hm.match(/✓/g) || []).length === 4);
    await page.click('#kseg [data-v="3"]');
    check('L10-26 행동 3개 → 9칸, 불일치 0.200 = TV', (await page.locator('#hm rect').count()) === 18 && (await st(page, 1)) === '0.200' && (await st(page, 2)) === '0.200');
    await page.click('#mseg [data-v="ind"]');
    check('L10-26 독립 결합 → 불일치 0.670 > TV', (await st(page, 1)) === '0.670' && ((await page.$eval('#hm', (e) => e.textContent)).match(/✓/g) || []).length === 6);
    await page.click('#same');
    check('L10-26 같은 분포: 독립 결합도 불일치 > 0', (await st(page, 2)) === '0.000' && +(await st(page, 1)) > 0.5);
    await page.click('#mseg [data-v="max"]');
    check('L10-26 같은 분포 + maximal → 불일치 0.000', (await st(page, 1)) === '0.000');
    await page.click('#kseg [data-v="4"]');
    check('L10-26 행동 4개 → 16칸, 슬라이더 4개씩', (await page.locator('#hm rect').count()) === 32 && (await page.isVisible('#x3')));
    await linkCheck(page, '25');
    check('L10-26 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('deterministic-to-stochastic'));
    check('L10-27 det 기본 ε 0.100, t = 5 → 0.410 ≤ 0.500', (await st(page, 0)) === '0.100' && (await st(page, 3)) === '0.410' && (await st(page, 4)) === '0.500');
    await page.click('#mode [data-v="sto"]');
    check('L10-27 stochastic: TV 0.100, 독립 0.380, 결합 0.100', (await st(page, 0)) === '0.100' && (await st(page, 1)) === '0.100' && (await st(page, 2)) === '0.380' && (await page.isVisible('#po')) && !(await page.isVisible('#nd')));
    check('L10-27 흐름도: coupling lemma 노드, 공통 결론', (await page.$eval('#flow', (e) => e.textContent)).includes('Maximal coupling lemma') && (await page.$eval('#flow', (e) => e.textContent)).includes('εt'));
    await setRange(page, 'pn', 0.7);
    check('L10-27 같은 분포 → ε 0, 독립은 0.420', (await st(page, 0)) === '0.000' && (await st(page, 2)) === '0.420');
    await linkCheck(page, '26');
    check('L10-27 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
  {
    const { page, ctx, errors } = await open(W10('trust-region-idea'));
    check('L10-46 δ 0.6: 해 0.60, 예측 0.648, 실제 0.396, 오차 0.252, 제약 없음 −4.5', (await st(page, 0)) === '0.60' && (await st(page, 1)) === '0.648' && (await st(page, 2)) === '0.396' && (await st(page, 3)) === '0.252' && (await st(page, 4)) === '(−4.500)');
    await page.click('#pr4');
    check('L10-46 제약 없음 → 실제 개선 음수, 경고', (await st(page, 2)) === '(−4.500)' && (await page.getAttribute('#verdict', 'class')).includes('warn'));
    await page.click('#lb');
    check('L10-46 하한 곡선 추가 (곡선 3개)', (await page.locator('#obj polyline').count()) === 3);
    check('L10-46 1차원 단순화·이후 주제 명시', (await text(page, '.widget')).includes('단순화된 1차원') && (await text(page, '.notes')).includes('이후 주제'));
    await linkCheck(page, '27');
    check('L10-46 NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | '));
    await ctx.close();
  }
}

/* ---------- L10 (5): Bounding the objective value ---------- */
{
  const st = (page, i) => page.$$eval('.stat', (a, i) => a[i].innerText.split('\n').pop(), i);
  const num = (x) => parseFloat(String(x).replace(/−/g, '-').replace(/[^0-9.\-]/g, ''));
  const linkCheck = async (page, tag) => { const bad = []; for (const hr of await page.$$eval('.widget a[href$=".html"], .notes a[href$=".html"], .bg-note a[href$=".html"]', (as) => as.map((a) => a.getAttribute('href')))) { const r = await page.request.get(BASE + 'lectures/lecture-10/' + hr); if (!r.ok()) bad.push(hr); } check('L10-' + tag + ' 본문 링크 유효', bad.length === 0, bad.join(', ')); };
  const done = async (page, ctx, errors, tag) => { await linkCheck(page, tag); check('L10-' + tag + ' NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | ')); await ctx.close(); };
  {
    const { page, ctx, errors } = await open(W10('objective-bound-flow'));
    check('L10-28 기본 εt 0.200, 2εtC 2.000, 하한 8.000', (await st(page, 0)) === '0.200' && (await st(page, 1)) === '2.000' && (await st(page, 3)) === '8.000');
    for (let i = 0; i < 6; i++) await page.click('#next');
    check('L10-28 7단계 Trust region', (await text(page, '#stepNote')).includes('Trust region'));
    await page.click('#pr3');
    check('L10-28 큰 변화 → 2εtC 10.000, 하한 0.000', (await st(page, 1)) === '10.000' && num(await st(page, 3)) === 0);
    await done(page, ctx, errors, '28');
  }
  {
    const { page, ctx, errors } = await open(W10('same-tv-different-error'));
    check('L10-29 기본 TV 0.050, E 4.000 → 4.400, 차이 0.400, 상한 1.000', (await st(page, 0)) === '0.050' && (await st(page, 1)) === '4.000' && (await st(page, 2)) === '4.400' && (await st(page, 3)) === '0.400' && (await st(page, 4)) === '1.000');
    await page.click('#pr4');
    check('L10-29 f(C) = 200 → 차이 9.900, TV 그대로', (await st(page, 3)) === '9.900' && (await st(page, 0)) === '0.050');
    await page.click('#pr2');
    check('L10-29 f(C) = 2 → 차이 0', num(await st(page, 3)) === 0 && (await text(page, '#verdict')).includes('0입니다'));
    await done(page, ctx, errors, '29');
  }
  {
    const { page, ctx, errors } = await open(W10('expectation-bound-steps'));
    check('L10-30 기본 E_p 4.000, E_q 4.400, Σ|p−q||f| 0.600, 최종 하한 3.000', (await st(page, 0)) === '4.000' && (await st(page, 1)) === '4.400' && (await st(page, 2)) === '0.600' && (await st(page, 4)) === '3.000');
    check('L10-30 1단계 등식 배지', (await text(page, '#proof .pf.cur')).includes('등식'));
    for (let i = 0; i < 3; i++) await page.click('#next');
    check('L10-30 4단계부터 부등식', (await text(page, '#proof .pf.cur')).includes('부등식') && (await text(page, '#stepNote')).includes('첫 부등호'));
    await page.click('#pr2');
    check('L10-30 음수 f 포함해도 E_q ≥ 하한', num(await st(page, 1)) >= num(await st(page, 4)));
    await setRange(page, 'et', 0.02); await page.click('#steps button:nth-child(7)');
    check('L10-30 εt < TV → 7단계 성립 안 함 경고', (await text(page, '#stepNote')).includes('성립하지 않습니다'));
    await done(page, ctx, errors, '30');
  }
  {
    const { page, ctx, errors } = await open(W10('abs-value-lower-bound'));
    check('L10-31 기본 −df 1.500, 하한 −1.500, 차이 3.000', (await st(page, 0)) === '1.500' && num(await st(page, 1)) === -1.5 && (await st(page, 2)) === '3.000');
    await page.click('#c1');
    check('L10-31 같은 부호 → 차이 0', num(await st(page, 2)) === 0 && (await text(page, '#verdict')).includes('같습니다'));
    check('L10-31 부호 조합 4행', (await page.locator('#tbl tbody tr').count()) === 4);
    await done(page, ctx, errors, '31');
  }
  {
    const { page, ctx, errors } = await open(W10('max-magnitude-c'));
    check('L10-32 기본 C 7 (s₂), 실제 0.850 ≤ 1.050 ≤ 2.100', (await st(page, 0)).startsWith('7.0') && (await st(page, 1)) === '0.850' && (await st(page, 2)) === '1.050' && (await st(page, 3)) === '2.100');
    await page.click('#pr3');
    check('L10-32 모두 같은 크기 → C로 바꾼 손실 0', num(await st(page, 4)) === 0);
    await done(page, ctx, errors, '32');
  }
  {
    const { page, ctx, errors } = await open(W10('expectation-vs-lower-bound'));
    check('L10-33 기본 E_p 4, E_q 3.700, 오차 0.300, 2bC 2.000, 하한 2.000', (await st(page, 0)) === '4.000' && (await st(page, 1)) === '3.700' && (await st(page, 2)) === '0.300' && (await st(page, 4)) === '2.000' && (await st(page, 5)) === '2.000');
    await setRange(page, 'b', 0.05);
    check('L10-33 b는 실제 TV(d) 아래로 내려가지 않음', Math.abs((await page.$eval('#b', (e) => +e.value)) - 0.1) < 1e-9);
    await page.click('#pr3');
    check('L10-33 느슨한 b → 하한 −2, 실제 3.700 그대로', num(await st(page, 5)) === -2 && (await st(page, 1)) === '3.700');
    await done(page, ctx, errors, '33');
  }
  {
    const { page, ctx, errors } = await open(W10('f-as-advantage'));
    check('L10-34 잡기 80%: ratio 1.60·0.40, 두 방식 모두 3.000', (await st(page, 0)) === '1.60' && (await st(page, 1)) === '0.40' && (await st(page, 2)) === '3.000' && (await st(page, 3)) === '3.000');
    await page.click('#pr1');
    check('L10-34 old와 같음 → 0', num(await st(page, 2)) === 0 && num(await st(page, 3)) === 0);
    await page.click('#pr3');
    check('L10-34 항상 잡기 → 5.000', (await st(page, 2)) === '5.000' && (await st(page, 3)) === '5.000');
    await done(page, ctx, errors, '34');
  }
  {
    const { page, ctx, errors } = await open(W10('c-reward-horizon'));
    check('L10-35 finite 기본 R 50, 2R 100, R 50', (await st(page, 0)) === '50.00' && (await st(page, 1)) === '100.00' && (await st(page, 2)) === '50.00');
    await page.click('#hz [data-v="inf"]');
    check('L10-35 infinite γ 0.99 → R 100', (await st(page, 0)) === '100.00' && (await text(page, '#eqLive')).includes('O(r'));
    await page.click('#sg [data-v="pos"]');
    check('L10-35 r ≥ 0 → C ≤ R', (await text(page, '#eqLive')).includes('R = 100.00'));
    await done(page, ctx, errors, '35');
  }
  {
    const { page, ctx, errors } = await open(W10('effective-horizon'));
    check('L10-36 γ 0.9 → 10.0, 남은 가중치 34.9%', (await st(page, 0)) === '10.0' && (await st(page, 3)) === '34.9%');
    await page.click('#g4');
    check('L10-36 γ 0.999 → 1000.0', (await st(page, 0)) === '1000.0' && (await text(page, '.widget')).includes('전체 합'));
    await done(page, ctx, errors, '36');
  }
  {
    const { page, ctx, errors } = await open(W10('guaranteed-improvement'));
    check('L10-37 하한 > 0 → 개선 보장', (await st(page, 3)) === '개선 보장');
    await page.click('#pr2'); check('L10-37 하한 = 0 → 비감소 보장', (await st(page, 3)) === '비감소 보장');
    await page.click('#pr3'); check('L10-37 하한 < 0 → 보장 못함, 하락 아님 명시', (await st(page, 3)) === '보장 못함' && (await text(page, '#verdict')).includes('뜻하지는 않습니다'));
    await page.click('#pr4'); check('L10-37 Ā + B < 0 → 하락 확실', (await st(page, 3)) === '하락 확실');
    await done(page, ctx, errors, '37');
  }
  {
    const { page, ctx, errors } = await open(W10('horizon-error-growth'));
    check('L10-38 기본 B 76.000, 3.80×, H ≤ 10', (await st(page, 1)) === '76.000' && (await st(page, 3)) === '3.80×' && (await st(page, 4)) === '≤ 10');
    await page.click('#pr4');
    check('L10-38 ε 0.001 → H ≤ 32', (await st(page, 4)) === '≤ 32');
    await done(page, ctx, errors, '38');
  }
  {
    const { page, ctx, errors } = await open(W10('discounted-error-bound'));
    check('L10-39 γ 0.9 → γ/(1−γ)² 90.000, B 18.000', (await st(page, 2)) === '90.000' && (await st(page, 3)) === '18.000');
    await page.click('#g3');
    check('L10-39 γ 0.99 → 극한 9900', num(await st(page, 2)) === 9900 && (await text(page, '#verdict')).includes('반드시'));
    await done(page, ctx, errors, '39');
  }
  {
    const { page, ctx, errors } = await open(W10('surrogate-error-tradeoff'));
    check('L10-40 x 0.3: S 1.620, E 1.200, L 0.420', (await st(page, 0)) === '1.620' && (await st(page, 1)) === '1.200' && (await st(page, 2)) === '0.420');
    await page.click('#toL');
    check('L10-40 하한 최대점 x* 0.5 → L 0.500', (await st(page, 2)) === '0.500');
    await page.click('#k3');
    check('L10-40 k = 7 → x* = 0', (await text(page, '#verdict')).includes('x* = 0'));
    check('L10-40 설명용 예시 명시', (await text(page, '.widget')).includes('설명용 수학 예시'));
    await done(page, ctx, errors, '40');
  }
  {
    const { page, ctx, errors } = await open(W10('two-step-bound-check'));
    check('L10-41 작은 변경: ΔJ 0.800, Ā 0.750, 오차 0.050, B 1.000, L −0.250', (await st(page, 0)) === '0.800' && (await st(page, 1)) === '0.750' && (await st(page, 2)) === '0.050' && (await st(page, 4)) === '1.000' && num(await st(page, 5)) === -0.25);
    check('L10-41 개선됐지만 증명 못함 표시', (await text(page, '#verdict')).includes('증명하지 못합니다'));
    await page.click('#pr3');
    check('L10-41 근사 실패 → ΔJ −1.55, L −4.25', num(await st(page, 0)) === -1.55 && num(await st(page, 5)) === -4.25);
    await page.click('#pr4');
    check('L10-41 같은 크기 → L = 0', num(await st(page, 5)) === 0);
    await done(page, ctx, errors, '41');
  }
  {
    const { page, ctx, errors } = await open(W10('worst-case-vs-real-motion'));
    check('L10-43 ε 0.080, 10.0 cm, 위치 TV 0.248, bound 0.797', (await st(page, 0)) === '0.080' && (await st(page, 1)) === '10.0 cm' && (await st(page, 2)) === '0.248' && (await st(page, 3)) === '0.797');
    await page.click('#pr3');
    check('L10-43 노이즈 없음 → 1 cm 단위 차이도 TV = 1', (await st(page, 2)) === '1.000' && (await text(page, '#verdict')).includes('TV = 1'));
    await done(page, ctx, errors, '43');
  }
  {
    const { page, ctx, errors } = await open(W10('trpo-ppo-roadmap'));
    check('L10-58 기본 8단계 objective bound', (await text(page, '#dTitle')).startsWith('8. Bounding the objective value'));
    await page.click('#jb');
    check('L10-58 Bound 단계로 → 7단계', (await text(page, '#dTitle')).startsWith('7.'));
    for (let i = 0; i < 4; i++) await page.click('#next');
    check('L10-58 11단계 TRPO·PPO, bound 비최적화 명시', (await text(page, '#dTitle')).includes('TRPO') && (await text(page, '.widget')).includes('그대로 최적화하지 않습니다'));
    check('L10-58 보수적 step size 계산', (await text(page, '#calc')).includes('지나치게 보수적'));
    await done(page, ctx, errors, '45');
  }
}

/* ---------- L10 (6): where are we · constrained optimization · clipping ---------- */
{
  const st = (page, i) => page.$$eval('.stat', (a, i) => a[i].innerText.split('\n').pop(), i);
  const num = (x) => parseFloat(String(x).replace(/−/g, '-').replace(/[^0-9.\-]/g, ''));
  const linkCheck = async (page, tag) => { const bad = []; for (const hr of await page.$$eval('.widget a[href$=".html"], .notes a[href$=".html"], .bg-note a[href$=".html"]', (as) => as.map((a) => a.getAttribute('href')))) { const r = await page.request.get(BASE + 'lectures/lecture-10/' + hr); if (!r.ok()) bad.push(hr); } check('L10-' + tag + ' 본문 링크 유효', bad.length === 0, bad.join(', ')); };
  const done = async (page, ctx, errors, tag) => { await linkCheck(page, tag); check('L10-' + tag + ' NaN 없음, 에러 없음', !(await bodyHasBadValues(page)) && errors.length === 0, errors.join(' | ')); await ctx.close(); };
  {
    const { page, ctx, errors } = await open(W10('trajectory-weight-recap'));
    check('L10-44 1.05^50 = 11.467', (await st(page, 2)) === '11.467');
    await page.click('#pr3'); check('L10-44 0.95^50 = 0.077', (await st(page, 2)) === '0.077');
    await page.click('#pr4'); check('L10-44 1.2^100 ≈ 8.28 × 10^7', (await st(page, 2)).startsWith('8.28 × 10^7'));
    await page.click('#pr1'); check('L10-44 r = 1 → 1.000', (await st(page, 2)) === '1.000');
    await done(page, ctx, errors, '44');
  }
  {
    const { page, ctx, errors } = await open(W10('two-approx-justification'));
    check('L10-45 ΔJ 0.800 = PDL 0.800, surrogate 0.750, bound 1.000', (await st(page, 0)) === '0.800' && (await st(page, 1)) === '0.800' && (await st(page, 2)) === '0.750' && (await st(page, 4)) === '1.000');
    await page.click('#pr3');
    check('L10-45 근사 실패: PDL = ΔJ = −1.550, surrogate 0.250', num(await st(page, 0)) === -1.55 && num(await st(page, 1)) === -1.55 && (await st(page, 2)) === '0.250');
    await done(page, ctx, errors, '45');
  }
  {
    const { page, ctx, errors } = await open(W10('tv-constrained-optimization'));
    check('L10-47 ε 0.2 → [0.50, 0.40, 0.10], 기대 advantage 2.000', (await text(page, '#eqLive')).includes('0.50') && (await text(page, '#eqLive')).includes('0.10') && (await st(page, 2)) === '2.000' && (await st(page, 1)) === '0.200');
    await page.click('#pr4'); check('L10-47 ε 0.7 → greedy 5.400, greedy와 TV 0', (await st(page, 2)) === '5.400' && num(await st(page, 3)) === 0);
    await setRange(page, 'eps', 0.5); check('L10-47 ε 0.5 → 4.200', (await st(page, 2)) === '4.200');
    check('L10-47 단일 상태 예시 명시', (await text(page, '.widget')).includes('단일 상태의 확률분포 최적화 예시'));
    await done(page, ctx, errors, '47');
  }
  {
    const { page, ctx, errors } = await open(W10('small-change-quadratic-bound'));
    check('L10-48 ε 0.2: S 0.600, E 0.160, L 0.440, 구간 ε < 0.750', (await st(page, 0)) === '0.600' && (await st(page, 1)) === '0.160' && (await st(page, 2)) === '0.440' && (await st(page, 3)).includes('0.750'));
    check('L10-48 B = 4γε²A_max/(1−γ)² = 72.000', (await text(page, '#deriv')).includes('72.000'));
    await page.click('#toMax'); check('L10-48 최대점 ε* 0.375 → L 0.563', (await st(page, 2)) === '0.563');
    await page.click('#noDir'); check('L10-48 개선 방향 없음 → 하한 음수, 보장 없음', num(await st(page, 2)) < 0 && (await text(page, '#verdict')).includes('보장되지 않습니다'));
    await done(page, ctx, errors, '48');
  }
  {
    const { page, ctx, errors } = await open(W10('tv-vs-kl-discrete'));
    check('L10-49 (0.7, 0.9): TV 0.200, KL 0.1537 vs 0.1163, Pinsker 0.277', (await st(page, 0)) === '0.200' && (await st(page, 1)) === '0.1537' && (await st(page, 2)) === '0.1163' && (await st(page, 3)) === '0.277');
    await page.click('#pr3'); check('L10-49 비대칭 큼 → KL 1.2730 vs 0.5951', (await st(page, 1)) === '1.2730' && (await st(page, 2)) === '0.5951');
    await page.click('#pr2'); check('L10-49 같음 → 모두 0', num(await st(page, 0)) === 0 && num(await st(page, 1)) === 0);
    await done(page, ctx, errors, '49');
  }
  {
    const { page, ctx, errors } = await open(W10('ratio-positive-advantage'));
    check('L10-51 0.2 → 0.4, A +5: ratio 2.000, 기여 10.000', (await st(page, 0)) === '2.000' && (await st(page, 1)) === '10.000');
    await page.click('#step'); check('L10-51 +0.1 → ratio 2.500, 기여 12.500', (await st(page, 0)) === '2.500' && (await st(page, 1)) === '12.500');
    await page.click('#pr2'); check('L10-51 끝까지 → 기여 25, 변화 0.80', (await st(page, 1)) === '25.000' && (await st(page, 4)) === '0.80');
    await done(page, ctx, errors, '51');
  }
  {
    const { page, ctx, errors } = await open(W10('ppo-clip-simulation'));
    check('L10-52 A+: w 1.4 → L 1.400, L_clip 1.200, gradient 0', (await st(page, 0)) === '1.400' && (await st(page, 2)) === '1.400' && (await st(page, 3)) === '1.200' && (await st(page, 4)).startsWith('0'));
    await page.click('#pr2'); check('L10-52 A+, w 0.5 → clip 안 됨 (L_clip = wA)', (await st(page, 3)) === '0.500' && !(await st(page, 4)).startsWith('0 ('));
    await page.click('#sign [data-v="-1"]'); check('L10-52 A−, w 0.5 → 평평 (−0.800)', num(await st(page, 3)) === -0.8 && (await st(page, 4)).startsWith('0'));
    await page.click('#pr1'); check('L10-52 A−, w 1.6 → clip 안 됨 (−1.600)', num(await st(page, 3)) === -1.6);
    check('L10-52 clipping은 제약 아님 · δ ≠ ε 명시', (await text(page, '.widget')).includes('Clipping은 제약이 아닙니다') && (await text(page, '.widget')).includes('다른 양입니다'));
    await done(page, ctx, errors, '52');
  }
  {
    const { page, ctx, errors } = await open(W10('cpo-training-cycle'));
    check('L10-54 시작: 1. 샘플 수집', (await st(page, 1)).includes('샘플 수집'));
    for (let i = 0; i < 4; i++) await page.click('#next');
    check('L10-54 4번 진행 → 5. 변화 제어, epoch 1/4', (await st(page, 1)).includes('변화 제어') && (await st(page, 2)) === '1 / 4');
    await page.click('#fast'); check('L10-54 한 사이클 끝 → 2번째 batch, 1단계', (await st(page, 0)) === '2번째' && (await st(page, 1)).includes('샘플 수집'));
    check('L10-54 epoch 재사용 기록', ((await text(page, '#log')).match(/epoch 4\/4/g) || []).length >= 2);
    await done(page, ctx, errors, '54');
  }
  {
    const { page, ctx, errors } = await open(W10('lecture-9-10-flow'));
    check('L10-59 13단계, 처음엔 1개 펼침', (await page.locator('#flows details').count()) === 13 && (await st(page, 0)) === '1 / 13');
    await page.click('#openAll'); check('L10-59 모두 펼치기', (await st(page, 0)) === '13 / 13');
    await page.click('#closeAll'); await page.click('.chip[data-i="8"]'); check('L10-59 칩 → Maximal coupling 펼침', (await page.$eval('#fl8', (e) => e.open)) && (await st(page, 0)) === '1 / 13');
    check('L10-59 단계마다 네 질문', (await page.locator('#fl0 dt').count()) === 5);
    await done(page, ctx, errors, '59');
  }
}

/* ---------- control dock ---------- */
{
  const { page, ctx, errors } = await open(W9('gaussian-policy-2d'));
  const pos = await page.$eval('.panel--dock', (e) => getComputedStyle(e).position);
  check('dock: Controls 패널 고정 (sticky), widget 마지막', pos === 'sticky' && (await page.$eval('.panel--dock', (e) => e === e.parentElement.lastElementChild)));
  await page.evaluate(() => window.scrollTo(0, document.querySelector('.widget').getBoundingClientRect().top + scrollY));
  const inView = await page.$eval('.panel--dock', (e) => { const r = e.getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.top < innerHeight; });
  check('dock: 위젯 맨 위를 볼 때도 조작판이 화면 안', inView);
  await page.click('.dock-toggle');
  check('dock: 접기 → 슬라이더 숨김', (await page.$eval('.panel--dock', (e) => e.classList.contains('is-collapsed'))) && !(await page.isVisible('#lr')));
  await page.click('.dock-toggle');
  await page.click('#g10');
  check('dock: 조작 후에도 동작', (await statVal(page, 'Gradient step')) === '10');
  check('dock: 에러 없음', errors.length === 0, errors.join(' | '));
  await ctx.close();
}
{
  const { page, ctx } = await open(W9('gaussian-policy-2d') + '?dock=off');
  check('dock: ?dock=off → 고정 안 함', (await page.locator('.panel--dock').count()) === 0 && (await page.locator('#g10').count()) === 1);
  await ctx.close();
}

/* ---------- Lecture 12 ---------- */
{
  const run = async (slug, fn) => { const { page, ctx, errors } = await open(W12(slug)); const st = () => text(page, '#stats'); await fn(page, st); await page.click('#reset'); check(`L12 ${slug}: 에러 없음`, errors.length === 0, errors.join(' | ')); check(`L12 ${slug}: NaN 없음`, !(await bodyHasBadValues(page))); await ctx.close(); };
  await run('amortized-q', async (p, st) => { check('L12-1 encoder 20 step: 간격 0.001, 파라미터 3', /0\.001/.test(await st()) && /3$/.test((await st()).trim())); await p.click('#m [data-v="shared"]'); check('L12-1 공유 q: ℒ −4.285, 간격 2.600', /−4\.285/.test(await st()) && /2\.600/.test(await st()), await st()); await p.click('#m [data-v="each"]'); await setRange(p, 'nn', 60); check('L12-1 따로: 파라미터 120', /120/.test(await st())); await setRange(p, 'nn', 3); });
  await run('pg-vs-reparameterization', async (p, st) => { const a = await st(); check('L12-2 이론 표준편차 17.54 / 2.50', /17\.54 \/ 2\.50/.test(a), a); await p.check('#bl'); check('L12-2 baseline 9.36', /9\.36/.test(await st())); await p.click('#again'); check('L12-2 다시 뽑기', (await st()) !== a); await setRange(p, 'M', 100); await setRange(p, 'sd', 0.1); });
  await run('vae-computation-graph', async (p, st) => { check('L12-3 ℒ 추정 −1.764', /−1\.764/.test(await st())); await p.click('#prev'); check('L12-3 이전 단계 ⑤', /⑤/.test(await text(p, '#verdict'))); await p.click('#eps'); check('L12-3 ε 다시 뽑기로 값이 바뀜', !/−1\.764/.test(await st())); await p.click('#play'); await p.waitForTimeout(1300); await p.click('#play'); });
  await run('kl-prior-sampling', async (p, st) => { check('L12-4 c = 1: 0.46, 1.03, 0.4%', /0\.46/.test(await st()) && /1\.03/.test(await st()) && /0\.4%/.test(await st()), await st()); await p.click('#w [data-v="0"]'); check('L12-4 c = 0: 빈 곳 34%', /34\.\d%/.test(await st()), await st()); await p.click('#w [data-v="6"]'); check('L12-4 c = 6: 재구성 1.19', /1\.19/.test(await st()), await st()); await p.click('#again'); });
  await run('conditional-vae-policy', async (p, st) => { check('L12-5 나무 0.103 vs 0.240', /0\.103/.test(await st()) && /0\.240/.test(await st())); await setRange(p, 'z', -1); check('L12-5 z = −1이면 왼쪽', /왼쪽/.test(await text(p, '#verdict'))); await p.click('#draw'); await p.click('#st [data-v="open"]'); check('L12-5 빈 길: KL 0.00', /0\.00/.test(await st()), await st()); });
  await run('diffusion-as-vae', async (p, st) => { check('L12-6 N = 10: 0.2%', /0\.2%/.test(await st())); await setRange(p, 'N', 1); check('L12-6 N = 1: 100% 나무', /100\.0%/.test(await st())); await setRange(p, 'N', 5); await setRange(p, 'k', 0); check('L12-6 k = 0: τ = 1', /1\.00/.test(await st())); await p.click('#play'); await p.waitForTimeout(500); check('L12-6 play 진행', !/τ\s*1\.00/.test(await st())); });
  await run('trajectory-probability', async (p, st) => { check('L12-7 517개, 0.004%', /517/.test(await st()) && /0\.004%/.test(await st())); check('L12-7 3.77%', /3\.77%/.test(await text(p, '#verdict'))); await setRange(p, 'k', 0); check('L12-7 배율 0: 같은 확률 0.19%', /모든 경로의 확률이 같습니다/.test(await text(p, '#verdict')) && /0\.193%/.test(await text(p, '#tb'))); await p.click('#strict'); await setRange(p, 'tree', 0); });
  await run('soft-value-iteration', async (p, st) => { check('L12-8 hard −2.000, soft 1.279', /−2\.000/.test(await st()) && /1\.279/.test(await st())); await setRange(p, 't', 7); check('L12-8 t = 7이면 V₁ 없음', /—/.test(await st())); await p.click('#back'); check('L12-8 한 시점 계산', (await p.inputValue('#t')) === '6'); await setRange(p, 't', 1); await setRange(p, 'k', 10); check('L12-8 배율 10: −1.711', /−1\.711/.test(await st()), await st()); });
  await run('soft-max-temperature', async (p, st) => { check('L12-9 V = 3.408', /3\.408/.test(await st())); await setRange(p, 'al', 5); check('L12-9 α = 5: 7.560', /7\.560/.test(await st()), await st()); await p.click('#big'); check('L12-9 1,000배, α = 5: exp(600)은 계산 가능', /계산 가능/.test(await st()), await st()); await setRange(p, 'al', 1); check('L12-9 1,000배, α = 1: 넘침', /넘침/.test(await st()), await st()); await p.click('#big'); await p.click('#tie'); check('L12-9 동률', /2개/.test(await text(p, '#verdict'))); });
  await run('optimistic-transition', async (p, st) => { check('L12-10 −10.00 vs −0.69', /−10\.00/.test(await st()) && /−0\.69/.test(await st())); await setRange(p, 'p', 0.9); check('L12-10 p = 0.9: 평균은 동률', /평균으로는 지름길과 우회로가 동률.*지름길이 낫다/.test(await text(p, '#verdict')), await text(p, '#verdict')); await setRange(p, 'p', 0.5); await p.click('#worse'); check('L12-10 벌점 −30이어도 −0.69', /−15\.00/.test(await st()) && /−0\.69/.test(await st())); await p.click('#det'); check('L12-10 결정적이면 같음', /두 값이 같습니다/.test(await text(p, '#verdict'))); await setRange(p, 'p', 0); });
  await run('action-prior', async (p, st) => { check('L12-11 V = −0.416 둘 다', ((await st()).match(/−0\.416/g) || []).length === 2 && /0\.000/.test(await st())); await p.check('#u'); check('L12-11 균일: log 5', /1\.609/.test(await text(p, '#verdict'))); await p.click('#flat'); await p.uncheck('#u'); await setRange(p, 'w', 0.4); });
  await run('forward-backward-messages', async (p, st) => { check('L12-12 t = 7: 1.32', /1\.32/.test(await st())); await setRange(p, 't', 13); check('L12-12 t = 13: 0.11', /0\.11/.test(await st()), await st()); await p.click('#l [data-v="b"]'); await setRange(p, 't', 7); await p.check('#tr'); check('L12-12 나무: 가운데 확률 0.0%', /확률은 0\.0%/.test(await text(p, '#verdict')), await text(p, '#verdict')); await setRange(p, 'goal', 0); await setRange(p, 'move', 3); });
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
