// 수치 검증: node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('../assets/js/math-utils.js');
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

/* ---------------- Widget 01 ---------------- */
const w1 = (x, y) => M.bellmanMaxBackup([
  { name: 'A', reward: 1, nextValue: x },
  { name: 'B', reward: 4, nextValue: y },
], 0.9);

test('W01: 초기값 x=8, y=2 → Q(A)=8.2, Q(B)=5.8, greedy A', () => {
  const r = w1(8, 2);
  close(r.q[0].value, 8.2); close(r.q[1].value, 5.8); close(r.max, 8.2);
  assert.deepEqual(r.argmax, ['A']); assert.equal(r.isTie, false);
});

test('W01: slider 극값', () => {
  let r = w1(0, 0); close(r.q[0].value, 1); close(r.q[1].value, 4); assert.deepEqual(r.argmax, ['B']);
  r = w1(10, 10); close(r.q[0].value, 10); close(r.q[1].value, 13); assert.deepEqual(r.argmax, ['B']);
  r = w1(10, 0); close(r.q[0].value, 10); close(r.q[1].value, 4); assert.deepEqual(r.argmax, ['A']);
  r = w1(0, 10); assert.deepEqual(r.argmax, ['B']);
});

test('W01: Tie 판정 (x − y = 10/3)', () => {
  const r = w1(10, 10 - 10 / 3);
  assert.equal(r.isTie, true); assert.deepEqual(r.argmax, ['A', 'B']);
});

test('W01: step 0.5 격자에서는 정확한 Tie가 발생하지 않음', () => {
  for (let x = 0; x <= 10; x += 0.5) for (let y = 0; y <= 10; y += 0.5) assert.equal(w1(x, y).isTie, false);
});

/* ---------------- Widget 02 ---------------- */
test('W02: 초기값 E[V]=4.8, Q=5.32', () => {
  const r = M.qFromExpectation(1, 0.9, [0.5, 0.3, 0.2], [10, 2, -4]);
  close(r.expected, 4.8); close(r.q, 5.32);
});

test('W02: 확률 재조정 후 합은 항상 1, 음수 없음', () => {
  let p = [0.5, 0.3, 0.2];
  const seq = [[0, 0.8], [1, 0.33], [2, 1], [0, 0], [1, 0.5], [2, 0.01], [0, 0.99], [1, 0], [2, 0]];
  for (const [i, v] of seq) {
    p = M.setProbability(p, i, v, 2);
    close(p.reduce((a, b) => a + b, 0), 1, 1e-9);
    assert.ok(p.every((x) => x >= 0), `negative prob: ${p}`);
    close(p[i], Math.round(v * 100) / 100, 1e-9);
  }
});

test('W02: 다른 확률이 모두 0이면 균등 분배', () => {
  const p = M.setProbability([1, 0, 0], 0, 0.4, 2);
  assert.deepEqual(p, [0.4, 0.3, 0.3]);
});

test('W02: 비율 유지 재조정', () => {
  const p = M.setProbability([0.5, 0.3, 0.2], 0, 0.0, 2);
  assert.deepEqual(p, [0, 0.6, 0.4]);
});

test('W02: 무작위 입력에서 합 = 1 유지 (fuzz)', () => {
  let seed = 42; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  let p = [0.5, 0.3, 0.2];
  for (let t = 0; t < 2000; t++) {
    const i = Math.floor(rnd() * 3); const v = Math.round(rnd() * 100) / 100;
    p = M.setProbability(p, i, v, 2);
    close(p.reduce((a, b) => a + b, 0), 1, 1e-9);
    assert.ok(p.every((x) => x >= 0 && x <= 1));
  }
});

/* ---------------- Widget 03 ---------------- */
test('W03: 수렴값 r/(1−γ), closed form = iteration', () => {
  const vals = M.discountIterate(1, 0.9, 0, 200);
  close(M.discountFixedPoint(1, 0.9), 10);
  for (const k of [0, 1, 10, 50, 200]) close(vals[k], M.discountClosedForm(1, 0.9, 0, k), 1e-9);
  close(vals[200], 10, 1e-8);
});

test('W03: γ=0 → V1 = r', () => {
  const v = M.discountIterate(1.5, 0, -7, 3);
  assert.deepEqual(v, [-7, 1.5, 1.5, 1.5]);
  assert.equal(M.iterationsToTolerance(1.5, 0, -7, 1e-3), 1);
});

test('W03: γ=1 예외 처리 (발산/정지, NaN·Infinity 없음)', () => {
  assert.equal(M.discountFixedPoint(1, 1), null);
  assert.equal(M.classifyDiscount(1, 1), 'diverges');
  assert.equal(M.classifyDiscount(0, 1), 'constant');
  assert.equal(M.iterationsToTolerance(1, 1, 0, 1e-3), null);
  const v = M.discountIterate(2, 1, 3, 200);
  close(v[200], 3 + 400); close(M.discountClosedForm(2, 1, 3, 200), 403);
  assert.ok(v.every(Number.isFinite));
  assert.ok(M.discountIterate(-2, 0.99, 20, 200).every(Number.isFinite));
});

test('W03: iterationsToTolerance 정확성', () => {
  const k = M.iterationsToTolerance(1, 0.9, 0, 1e-3);
  const v = M.discountIterate(1, 0.9, 0, k);
  assert.ok(Math.abs(v[k] - 10) <= 1e-3);
  assert.ok(Math.abs(v[k - 1] - 10) > 1e-3);
  assert.equal(M.iterationsToTolerance(1, 0.9, 10, 1e-3), 0);
});

/* ---------------- Widget 04 ---------------- */
test('W04: reward는 iteration마다 한 칸씩 전파 (synchronous)', () => {
  const n = 6, g = 0.9;
  const h = M.chainHistory(n, g, n + 2);
  assert.deepEqual(h[0], [0, 0, 0, 0, 0, 0, 0]);
  close(h[1][5], 1); assert.ok(h[1].slice(0, 5).every((v) => v === 0));
  close(h[2][4], 0.9); close(h[2][5], 1); assert.equal(h[2][3], 0);
  for (let k = 0; k <= n + 2; k++) {
    for (let i = 0; i < n; i++) {
      const d = n - i;
      close(h[k][i], d <= k ? g ** (d - 1) : 0);
    }
    assert.equal(h[k][n], 0, 'terminal value must stay 0');
  }
});

test('W04: N iteration 후 참값 도달, 이후 불변', () => {
  const n = 8, g = 0.75;
  const h = M.chainHistory(n, g, n + 2);
  const truth = M.chainTrueValue(n, g);
  h[n].forEach((v, i) => close(v, truth[i]));
  h[n + 2].forEach((v, i) => close(v, truth[i]));
});

test('W04: γ=0이면 goal 직전 state만 value', () => {
  const h = M.chainHistory(5, 0, 7);
  assert.deepEqual(h[7], [0, 0, 0, 0, 1, 0]);
});

/* ---------------- fmt ---------------- */
test('fmt: NaN/Infinity/-0 안전 표시', () => {
  assert.equal(M.fmt(NaN), 'NaN');
  assert.equal(M.fmt(Infinity), '∞');
  assert.equal(M.fmt(-Infinity), '−∞');
  assert.equal(M.fmt(-0.0001, 2), '0.00');
  assert.equal(M.fmt(-1.5, 1), '−1.5');
  assert.equal(M.fmt(null), '—');
});

/* ---------------- Widget 05: max / argmax of a function ---------------- */
test('W05: f(x) = −(x−a)²+b, 초기 a=3,b=5 → max 5, argmax 3', () => {
  close(M.quadratic(3, 5, 3), 5);
  close(M.quadratic(3, 5, 1), 1);
  // 격자 탐색으로 max/argmax 확인
  const xs = Array.from({ length: 101 }, (_, i) => -2 + i * 0.1);
  const { max, argmax } = M.maxArgmax(xs.map((x) => M.quadratic(3, 5, x)));
  close(max, 5, 1e-9); close(xs[argmax[0]], 3, 1e-9); assert.equal(argmax.length, 1);
});

/* ---------------- Widget 06: max vs argmax over actions ---------------- */
test('W06: 초기 Q=[3,5,2,8] → max 8, argmax Right', () => {
  const r = M.maxArgmax([3, 5, 2, 8]);
  assert.equal(r.max, 8); assert.deepEqual(r.argmax, [3]);
});
test('W06: 동률은 모든 최적 action 반환', () => {
  assert.deepEqual(M.maxArgmax([3, 8, 2, 8]).argmax, [1, 3]);
  assert.deepEqual(M.maxArgmax([0, 0, 0, 0]).argmax, [0, 1, 2, 3]);
  assert.deepEqual(M.maxArgmax([10, 10, 10, 10]).argmax, [0, 1, 2, 3]);
});

/* ---------------- Widget 07: GridWorld value iteration ---------------- */
test('W07: 3×3 grid 전이 (경계 = 제자리, goal 진입만 +1)', () => {
  const g = M.makeGrid(3, 3);
  assert.equal(g.goal, 8);
  assert.deepEqual(g.next[0], [0, 3, 0, 1]);             // Up/Left는 벽 → 제자리
  assert.deepEqual(g.reward[5], [0, 1, 0, 0]);           // (1,2) Down → goal
  assert.deepEqual(g.reward[7], [0, 0, 0, 1]);           // (2,1) Right → goal
  assert.deepEqual(g.reward[8], [0, 0, 0, 0]);           // terminal 자신은 reward 없음
});
test('W07: synchronous VI — V_k와 수렴값 γ^(d−1)', () => {
  const g = M.makeGrid(3, 3), gamma = 0.9;
  const r = M.gridValueIteration(g, gamma, 7);
  assert.ok(r.V[0].every((v) => v === 0));
  assert.deepEqual(r.V[1].map((v) => +v.toFixed(6)), [0, 0, 0, 0, 0, 1, 0, 1, 0]);
  for (let s = 0; s < 9; s++) {
    if (s === 8) { r.V.forEach((V) => assert.equal(V[8], 0)); continue; }
    const d = (2 - Math.floor(s / 3)) + (2 - (s % 3));
    for (let k = 0; k <= 7; k++) close(r.V[k][s], d <= k ? gamma ** (d - 1) : 0);
  }
  close(r.delta[4], 0.729); assert.equal(r.delta[5], 0);
});
test('W07: synchronous (이전 V만 사용) — in-place였다면 k=1에 더 멀리 전파됨', () => {
  const r = M.gridValueIteration(M.makeGrid(3, 3), 0.9, 1);
  assert.equal(r.V[1][4], 0); // (1,1)은 k=1에서 아직 0
});
test('W07: greedy policy와 동률', () => {
  const g = M.makeGrid(3, 3);
  const r = M.gridValueIteration(g, 0.9, 6);
  assert.deepEqual(r.policy[0][0], [0, 1, 2, 3]);   // V_0=0 → 4방향 동률
  assert.deepEqual(r.policy[0][5], [1]);            // goal 바로 위 → Down
  assert.deepEqual(r.policy[6][0], [1, 3]);         // 수렴 후 (0,0): Down/Right 동률
  assert.deepEqual(r.policy[6][2], [1]);
  assert.equal(r.policy[6][8], null);
  // policy는 같은 V_k에서 계산한 Q_k의 argmax
  r.Q[6].forEach((q, s) => { if (q) assert.deepEqual(r.policy[6][s], M.maxArgmax(q).argmax); });
});
test('W07: γ=0, γ=1 극값', () => {
  const g = M.makeGrid(3, 3);
  const r0 = M.gridValueIteration(g, 0, 7);
  assert.deepEqual(r0.V[7], [0, 0, 0, 0, 0, 1, 0, 1, 0]);
  const r1 = M.gridValueIteration(g, 1, 7);
  assert.deepEqual(r1.V[7], [1, 1, 1, 1, 1, 1, 1, 1, 0]);
  assert.ok(r1.V.flat().every(Number.isFinite));
});
test('W07: 5×5 grid 수렴 iteration = 최대 거리 + 1', () => {
  const r = M.gridValueIteration(M.makeGrid(5, 5), 0.9, 11);
  assert.ok(r.delta[8] > 0); assert.equal(r.delta[9], 0);
  close(r.V[11][0], 0.9 ** 7);
});

/* ---------------- Widget 08: curse of dimensionality ---------------- */
test('W08: |S| = m^d (log10, BigInt)', () => {
  close(M.stateSpaceLog10(10, 3), 3);
  assert.equal(M.exactPow(4, 2), 16n);
  assert.equal(M.exactPow(100, 7), 10n ** 14n);
  assert.equal(M.exactPow(256, 16), 2n ** 128n);
  assert.equal(M.exactPow(100, 16, 40), 10n ** 32n);
});
test('W08: RGB 200×200×3 (256^120000) — overflow 없이 log 처리', () => {
  const l = M.stateSpaceLog10(256, 120000);
  assert.ok(Number.isFinite(l));
  close(l, 120000 * Math.log10(256), 1e-6);
  const sci = M.sciFromLog10(l);
  assert.equal(sci.exponent, 288988); close(sci.mantissa, 6.2494, 1e-3);
  assert.equal(M.exactPow(256, 120000), null);
  assert.equal(256 ** 120000, Infinity); // 직접 계산하면 overflow 되는 것을 확인
});
test('W08: sciFromLog10 경계 (반올림 시 10.0 × 10^k 방지)', () => {
  const s = M.sciFromLog10(Math.log10(9.9999));
  assert.ok(s.mantissa < 10 && s.mantissa >= 1);
  assert.deepEqual(M.sciFromLog10(3), { mantissa: 1, exponent: 3 });
});

/* ---------------- Widget 09: function approximation ---------------- */
test('W09: 기본 데이터 → V(s) = 10 − 2s, MSE 0', () => {
  const r = M.linearRegression([0, 1, 2, 3, 4], [10, 8, 6, 4, 2]);
  close(r.w, -2); close(r.b, 10); close(r.mse, 0);
  close(r.w * 1.5 + r.b, 7); close(r.w * 8 + r.b, -6);
});
test('W09: 직선이 아닌 데이터 → 최소제곱 해, MSE > 0', () => {
  const r = M.linearRegression([0, 1, 2, 3, 4], [10, 8, 12, 4, 2]);
  close(r.w, -2); close(r.b, 11.2); close(r.mse, 5.76); // 잔차 1.2,1.2,−4.8,1.2,1.2
  const c = M.linearRegression([0, 1, 2, 3, 4], [5, 5, 5, 5, 5]);
  close(c.w, 0); close(c.b, 5); close(c.mse, 0);
});

/* ---------------- Widget 10: Bellman target regression ---------------- */
test('W10: 초기값 y=6.5, θ0=2, α=0.3 → θ1=3.35, L0=10.125', () => {
  close(M.regressionLoss(2, 6.5), 10.125);
  const p = M.gradientDescentPath(2, 6.5, 0.3, 3);
  close(p[1], 3.35); close(p[2], 4.295); close(p[3], 4.9565);
  p.forEach((th, t) => close(th - 6.5, (0.7 ** t) * (2 - 6.5)));
});
test('W10: α=1 한 step, 1<α<2 진동 수렴, α=2 진동, α>2 발산 (유한)', () => {
  close(M.gradientDescentPath(2, 6.5, 1, 1)[1], 6.5);
  const osc = M.gradientDescentPath(2, 6.5, 1.5, 60);
  assert.ok(osc[1] > 6.5 && osc[2] < 6.5); close(osc[60], 6.5, 1e-6);
  const two = M.gradientDescentPath(2, 6.5, 2, 4);
  close(two[1], 11); close(two[2], 2);
  const div = M.gradientDescentPath(2, 6.5, 2.2, 60);
  assert.ok(Math.abs(div[60] - 6.5) > 1e4 && div.every(Number.isFinite));
});

/* ---------------- Widget 03 확장: fixed point / contraction ---------------- */
test('W03+: r=1, γ=0.9 검증 수치 (V*=10, V1=1, V2=1.9, V3=2.71, V0=20→V1=19)', () => {
  close(M.discountFixedPoint(1, 0.9), 10);
  const a = M.discountIterate(1, 0.9, 0, 3);
  close(a[1], 1); close(a[2], 1.9); close(a[3], 2.71);
  close(M.discountIterate(1, 0.9, 20, 1)[1], 19);
});
test('W03+: γ-contraction — 두 trajectory 거리 = γ^k|V0 − V0′|, 같은 fixed point', () => {
  const a = M.discountIterate(1, 0.9, 0, 100), b = M.discountIterate(1, 0.9, 20, 100);
  for (const k of [0, 1, 5, 50, 100]) close(Math.abs(a[k] - b[k]), 0.9 ** k * 20, 1e-9);
  close(a[100], 10, 1e-3); close(b[100], 10, 1e-3);
  for (let k = 1; k <= 30; k++) close(Math.abs(a[k] - 10) / Math.abs(a[k - 1] - 10), 0.9, 1e-9); // contraction ratio
});

/* ---------------- Widget 11: shared parameters ---------------- */
test('W11: θ=2, s1 target 3 exact → θ=3, FA (3,6,9), tabular (3,4,6)', () => {
  const S = [1, 2, 3];
  const th = M.fitSharedTheta(2, S[0], 3, 'exact');
  close(th, 3);
  assert.deepEqual(S.map((s) => th * s), [3, 6, 9]);
  assert.deepEqual(M.fitTabular([2, 4, 6], 0, 3, 'exact'), [3, 4, 6]);
});
test('W11: 공유 파라미터 갱신 시 모든 state의 value가 변함 (tabular는 한 칸만)', () => {
  const S = [1, 2, 3];
  const th = M.fitSharedTheta(2, S[2], 3, 'exact'); // s3 target 3 → θ = 1
  close(th, 1);
  S.forEach((s, j) => assert.notEqual(th * s, 2 * s));
  const t = M.fitTabular([2, 4, 6], 2, 3, 'exact');
  assert.deepEqual(t, [2, 4, 3]);
});
test('W11: gradient descent θ ← θ − α(θs − y)s', () => {
  close(M.fitSharedTheta(2, 1, 3, 'gd', 0.1), 2.1);
  close(M.fitSharedTheta(2, 3, 3, 'gd', 0.1), 2 - 0.1 * 3 * 3); // 1.1
  close(M.fitTabular([2, 4, 6], 0, 3, 'gd', 0.1)[0], 2.1);
  // α s² < 2 이면 반복 시 y/s로 수렴
  let th = 2; for (let i = 0; i < 200; i++) th = M.fitSharedTheta(th, 3, 3, 'gd', 0.2);
  close(th, 1, 1e-9);
});

/* ---------------- Widget 12: approximate Bellman ---------------- */
test('W12: 오차 없음 → exact와 동일', () => {
  const a = M.approxBellmanPath('none', 1, 0.9, 0.4, 0, 50), e = M.discountIterate(1, 0.9, 0, 50);
  a.forEach((v, i) => close(v, e[i]));
  assert.equal(M.approxBellmanAnalysis('none', 1, 0.9, 0.4).status, 'convergent');
  assert.equal(M.approxBellmanAnalysis('constant', 1, 0.9, 0).status, 'convergent');
});
test('W12: constant ε=0.4, γ=0.9 → Ṽ*=14, bias 4', () => {
  const an = M.approxBellmanAnalysis('constant', 1, 0.9, 0.4);
  assert.equal(an.status, 'biased'); close(an.fp, 14); close(an.bias, 4);
  close(M.approxBellmanPath('constant', 1, 0.9, 0.4, 0, 400)[400], 14, 1e-9);
});
test('W12: alternating ε=0.4 → 2-cycle, 폭 2ε/(1+γ)', () => {
  const an = M.approxBellmanAnalysis('alternating', 1, 0.9, 0.4);
  assert.equal(an.status, 'oscillating'); close(an.width, 0.8 / 1.9);
  const p = M.approxBellmanPath('alternating', 1, 0.9, 0.4, 0, 400);
  close(p[400], an.low, 1e-9); close(p[399], an.high, 1e-9);
  close(p[399] - p[400], an.width, 1e-9);
});
test('W12: proportional — c<1 수렴, c=1 선형, c>1 지수 (overflow 없음)', () => {
  let an = M.approxBellmanAnalysis('proportional', 1, 0.5, 0.3);
  assert.equal(an.status, 'biased'); close(an.fp, 1 / (1 - 0.8));
  close(M.approxBellmanPath('proportional', 1, 0.5, 0.3, 0, 300)[300], 5, 1e-9);
  an = M.approxBellmanAnalysis('proportional', 1, 0.9, 0.1);
  assert.equal(an.status, 'linear');
  const lin = M.approxBellmanPath('proportional', 1, 0.9, 0.1, 0, 60);
  lin.forEach((v, k) => close(v, k, 1e-9));
  assert.equal(M.approxBellmanAnalysis('proportional', 1, 0.9, 0.3).status, 'divergent');
  const ex = M.approxBellmanPath('proportional', 1, 0.99, 1, 20, 200);
  assert.ok(ex.every(Number.isFinite) && ex[200] > 1e60);
});

/* ---------------- Widget 13: Q-network ---------------- */
test('W13: scalar/vector 평가 결과의 max·argmax 일치, 동률 tie-breaking', () => {
  const Q = [[3, 7, 5, 2, 4, 6, 1, 8], [6, 2, 8, 4, 7, 3, 5, 1], [2, 4, 3, 9, 1, 8, 6, 5]];
  for (let s = 0; s < 3; s++) for (let n = 2; n <= 8; n++) {
    const scalar = Array.from({ length: n }, (_, a) => Q[s][a]);
    const vector = Q[s].slice(0, n);
    assert.deepEqual(M.greedyFromQ(scalar), M.greedyFromQ(vector));
  }
  const g = M.greedyFromQ([3, 7, 5, 2]); assert.equal(g.max, 7); assert.equal(g.chosen, 1);
  const t = M.greedyFromQ([5, 9, 9, 1]); assert.deepEqual(t.candidates, [1, 2]); assert.equal(t.chosen, 1);
});

/* ================= Lecture 7 (33:24–51:13) widgets ================= */

test('RNG: 같은 seed → 같은 수열, 다른 seed → 다른 수열, [0,1)', () => {
  const a = M.makeRng(42), b = M.makeRng(42), c = M.makeRng(43);
  const xa = Array.from({ length: 50 }, a), xb = Array.from({ length: 50 }, b), xc = Array.from({ length: 50 }, c);
  assert.deepEqual(xa, xb); assert.notDeepEqual(xa, xc);
  assert.ok(xa.every((x) => x >= 0 && x < 1));
});

/* W14: target update vs gradient steps */
test('W14: Q=0, y=1, α=0.2 → Q1=0.2, 반복하면 1, 재계산 y=1.9, Q*=10', () => {
  let q = 0; const y = M.bellmanTarget(1, 0.9, 0, false);
  close(y, 1);
  q = M.tdUpdate(q, 1, 0.9, 0, 0.2, false).qNew; close(q, 0.2);
  for (let i = 0; i < 200; i++) q = q - 0.2 * (q - y); // target 고정
  close(q, 1, 1e-9);
  close(M.bellmanTarget(1, 0.9, q, false), 1.9, 1e-9);
  close(M.discountFixedPoint(1, 0.9), 10);
});
test('W14: target 재계산을 반복하면 (regression 수렴 후마다) Q*로 수렴', () => {
  let q = 0;
  for (let it = 0; it < 300; it++) { const y = 1 + 0.9 * q; for (let g = 0; g < 200; g++) q -= 0.2 * (q - y); }
  close(q, 10, 1e-6);
});

/* W15: off-policy target */
test('W15: y = 1 + 0.9 × max(3,5,8) = 8.2, behavior policy와 무관, terminal이면 r', () => {
  const q = [3, 5, 8];
  close(M.bellmanTarget(1, 0.9, Math.max(...q), false), 8.2);
  close(M.bellmanTarget(1, 0.9, Math.max(...q), true), 1);
});

/* W16: Bellman error vs performance */
test('W16: preset A/B/C', () => {
  let r = M.bellmanErrorPerformance([9.4, 9.6], [10, 9]);
  close(r.mse, 0.36); assert.equal(r.chosen, 1); assert.equal(r.ret, 9); assert.equal(r.gap, 1);
  r = M.bellmanErrorPerformance([15, 1], [10, 9]);
  close(r.mse, 44.5); assert.equal(r.chosen, 0); assert.equal(r.gap, 0);
  r = M.bellmanErrorPerformance([10, 9], [10, 9]);
  assert.equal(r.mse, 0); assert.equal(r.ret, 10);
  r = M.bellmanErrorPerformance([7, 7], [10, 9]); // 동률 → A
  assert.equal(r.chosen, 0);
});

/* W17: Watkins Q-learning */
test('W17: Q=2, r=1, maxQ=8, γ=0.9, α=0.3 → y=8.2, δ=6.2, Q=3.86', () => {
  const u = M.tdUpdate(2, 1, 0.9, 8, 0.3, false);
  close(u.y, 8.2); close(u.delta, 6.2); close(u.qNew, 3.86);
  close(M.tdUpdate(2, 1, 0.9, 8, 0, false).qNew, 2);
  close(M.tdUpdate(2, 1, 0.9, 8, 0.5, false).qNew, 5.1);
  close(M.tdUpdate(2, 1, 0.9, 8, 1, false).qNew, 8.2);
  const t = M.tdUpdate(2, 1, 0.9, 8, 0.3, true);
  close(t.y, 1); close(t.qNew, 2 + 0.3 * (1 - 2));
  const n = M.tdUpdate(-3, -2, 0.9, -5, 0.5, false); close(n.y, -6.5); close(n.qNew, -4.75);
});

/* W18/W19: exploration probabilities */
test('W19: ε=0.3, |A|=4 → exclude 70/10/10/10, include 77.5/7.5/7.5/7.5', () => {
  const q = [10, 9, 3, -10];
  const ex = M.epsGreedyProbs(q, 0.3, 'exclude'), inc = M.epsGreedyProbs(q, 0.3, 'include');
  close(ex[0], 0.7); ex.slice(1).forEach((p) => close(p, 0.1));
  close(inc[0], 0.775); inc.slice(1).forEach((p) => close(p, 0.075));
  close(ex.reduce((a, b) => a + b), 1); close(inc.reduce((a, b) => a + b), 1);
  M.epsGreedyProbs(q, 1, 'include').forEach((p) => close(p, 0.25));
  assert.deepEqual(M.greedyProbs([5, 9, 9, 1]), [0, 1, 0, 0]); // 동률 → 첫 index
});
test('W19: stable softmax — 합 1, 동률 동일 확률, 극단값에서도 NaN 없음', () => {
  const p = M.softmaxProbs([10, 9, 3, -10], 1);
  close(p.reduce((a, b) => a + b), 1);
  close(p[0] / p[1], Math.E, 1e-9);
  const t = M.softmaxProbs([4, 4, 1], 2); close(t[0], t[1]);
  const lo = M.softmaxProbs([10, 9, 3, -100], 0.1);
  assert.ok(lo.every(Number.isFinite)); close(lo[0], 1, 1e-4);
  assert.ok(M.softmaxProbs([10, 9, 3, -100], 1)[3] < 1e-40);
  const hi = M.softmaxProbs([1000, 999, 998], 0.1); assert.ok(hi.every(Number.isFinite)); // overflow 없음
  M.softmaxProbs([10, 9, 3, -10], 1e9).forEach((x) => close(x, 0.25, 1e-6));
});
test('W19: sampling 빈도가 이론 확률에 가까움 (seed 고정)', () => {
  const rng = M.makeRng(7), probs = M.epsGreedyProbs([10, 9, 3, -10], 0.3, 'exclude');
  const cnt = [0, 0, 0, 0]; for (let i = 0; i < 20000; i++) cnt[M.sampleIndex(probs, rng)]++;
  cnt.forEach((c, i) => close(c / 20000, probs[i], 0.015));
});
test('W18: ε=0 greedy agent는 Right를 발견하지 못함, ε>0이면 발견 (seed 고정)', () => {
  function run(eps, steps, seed) {
    const rng = M.makeRng(seed), q = [0.5, 0.1], R = [1, 10], cnt = [0, 0];
    for (let t = 0; t < steps; t++) { const { action } = M.epsGreedyAct(q, eps, 'exclude', rng); q[action] += 0.3 * (R[action] - q[action]); cnt[action]++; }
    return { q, cnt };
  }
  const g = run(0, 200, 1); assert.equal(g.cnt[1], 0); close(g.q[1], 0.1);
  const e = run(0.2, 200, 1); assert.ok(e.cnt[1] > 0 && e.q[1] > e.q[0]);
  assert.deepEqual(run(0.2, 200, 5), run(0.2, 200, 5)); // 재현성
});

/* W20: long-horizon */
test('W20: N=4, H=5 → P=1/1024, E=1024, P(≥1 in M) 정확', () => {
  close(10 ** M.sequenceProbLog10(4, 5), 1 / 1024, 1e-15);
  close(M.atLeastOneSuccess(1 / 1024, 1024), 1 - (1023 / 1024) ** 1024, 1e-12);
  const tiny = 10 ** M.sequenceProbLog10(10, 20); // 1e-20
  close(M.atLeastOneSuccess(tiny, 1e6) / 1e-14, 1, 1e-6); // 1 − (1−p)^M ≈ Mp, 직접 계산하면 0이 됨
  assert.equal(1 - (1 - tiny) ** 1e6, 0);
});
test('W20: random trial 성공률 ≈ (1/N)^H (seed 고정)', () => {
  const rng = M.makeRng(3), target = [0, 1, 2];
  let s = 0; for (let i = 0; i < 64000; i++) if (M.randomSequenceTrial(target, 4, rng).success) s++;
  close(s / 64000, 1 / 64, 0.003);
});

/* W21: replay buffer */
test('W21: FIFO 용량 유지, 가장 오래된 것부터 제거', () => {
  const b = M.createReplayBuffer(4);
  for (let i = 1; i <= 6; i++) M.replayPush(b, { id: i });
  assert.deepEqual(b.items.map((t) => t.id), [3, 4, 5, 6]);
  assert.deepEqual(b.evicted.map((t) => t.id), [1, 2]);
  M.replaySetCapacity(b, 2);
  assert.deepEqual(b.items.map((t) => t.id), [5, 6]); // 최근 것 유지
});
test('W21: 비복원 sampling — batch 내 중복 없음, 저장 수로 제한, uniform', () => {
  const b = M.createReplayBuffer(10); for (let i = 0; i < 10; i++) M.replayPush(b, { id: i });
  const rng = M.makeRng(11), cnt = new Array(10).fill(0);
  for (let t = 0; t < 5000; t++) {
    const s = M.replaySample(b, 4, rng); assert.equal(new Set(s.map((x) => x.id)).size, 4);
    s.forEach((x) => cnt[x.id]++);
  }
  cnt.forEach((c) => close(c / 5000, 0.4, 0.03));
  const small = M.createReplayBuffer(10); M.replayPush(small, { id: 0 }); M.replayPush(small, { id: 1 });
  assert.equal(M.replaySample(small, 8, rng).length, 2);
});
test('W21: batch target / TD error / loss', () => {
  const ys = [M.bellmanTarget(0, 0.9, 1, false), M.bellmanTarget(1, 0.9, 5, true)];
  close(ys[0], 0.9); close(ys[1], 1);
  const deltas = [ys[0] - 0.5, ys[1] - 0];
  close(deltas.reduce((s, d) => s + d * d, 0) / 2, (0.16 + 1) / 2);
});

/* ---------------- Lecture 8 ---------------- */
test('L08 W1: Q-learning(매 step target) 첫 두 step', () => {
  const r = M.fittedScalarRun(1, 0.9, 0.5, 0, 2, 1);
  close(r.y[0], 1); close(r.q[1], 0.5);           // Q = 0 − 0.5(0 − 1)
  close(r.y[1], 1.45); close(r.q[2], 0.975);      // y = 1 + 0.9×0.5
  assert.deepEqual(r.recompute, [true, true]);
});
test('L08 W1: FQI는 M step 동안 target 고정, regression이 target으로 수렴', () => {
  const r = M.fittedScalarRun(1, 0.9, 0.3, 0, 30, 15);
  for (let i = 0; i < 15; i++) close(r.y[i], 1);
  assert.equal(r.recompute[15], true); assert.equal(r.recompute[14], false);
  close(r.q[15], 1 - 0.7 ** 15);
  close(r.y[15], 1 + 0.9 * r.q[15]);
});
test('L08 W1: 두 방식 모두 Q* = 1/(1−γ)로 수렴', () => {
  close(M.fittedScalarRun(1, 0.9, 0.3, 0, 4000, 1).q.at(-1), 10, 1e-6);
  close(M.fittedScalarRun(1, 0.9, 0.3, 0, 4000, 15).q.at(-1), 10, 1e-6);
});
test('L08 W2: target network — N step마다 계단형 복사', () => {
  const s = M.targetNetworkRun(1, 0.9, 0.5, 3, 6);
  assert.deepEqual(s.copies, [3, 6]);
  close(s.q[1], 0.5); close(s.q[2], 0.75); close(s.q[3], 0.875);   // y = 1 고정
  close(s.qt[2], 0); close(s.qt[3], 0.875);
  close(s.y[2], 1); close(s.y[3], 1 + 0.9 * 0.875);
});
test('L08 W2: N = 1은 매 step target이 바뀌는 Q-learning과 같다', () => {
  const a = M.targetNetworkRun(1, 0.9, 0.2, 1, 50).q, b = M.fittedScalarRun(1, 0.9, 0.2, 0, 50, 1).q;
  a.forEach((v, i) => close(v, b[i]));
});
test('L08 W2: N이 커도 Q* = 10으로 수렴', () => {
  close(M.targetNetworkRun(1, 0.9, 0.1, 100, 20000).q.at(-1), 10, 1e-6);
});
test('L08 W3: regression + 복사 반복 시 [0,0,10] → [0,9,10] → [8.1,9,10]', () => {
  const R = [0, 0, 10];
  let s = { online: [0, 0, 0], target: [0, 0, 0] };
  const seq = [];
  for (let i = 0; i < 3; i++) { s = M.chainCopy(M.chainRegress(s, R, 0.9)); seq.push(s.online); }
  [[0, 0, 10], [0, 9, 10], [8.1, 9, 10]].forEach((exp, i) => exp.forEach((v, j) => close(seq[i][j], v)));
  s = M.chainCopy(M.chainRegress(s, R, 0.9));
  [8.1, 9, 10].forEach((v, j) => close(s.online[j], v));               // 고정점
});
test('L08 W3: target을 복사하지 않으면 전파가 멈춘다', () => {
  const R = [0, 0, 10];
  let s = { online: [0, 0, 0], target: [0, 0, 0] };
  for (let i = 0; i < 5; i++) s = M.chainRegress(s, R, 0.9);
  assert.deepEqual(s.online, [0, 0, 10]); assert.deepEqual(s.target, [0, 0, 0]);
});
test('L08 W5: DQN loop 위치 (K=1, N=10000 / K=4, N=3)', () => {
  let p = M.dqnLoopPosition(25000, 1, 10000);
  assert.equal(p.copies, 2); assert.equal(p.inCycle, 5000); assert.equal(p.untilCopy, 5000);
  assert.equal(p.gradsPerCopy, 10000); assert.equal(p.nextCopyAtGrad, 30000);
  p = M.dqnLoopPosition(7, 4, 3);
  assert.equal(p.grads, 28); assert.equal(p.copies, 2); assert.equal(p.inCycle, 1); assert.equal(p.nextCopyAtGrad, 36);
  p = M.dqnLoopPosition(0, 1, 1);
  assert.equal(p.copies, 0); assert.equal(p.untilCopy, 1);
});

/* ---------------- Lecture 8 · Chapter 5 ---------------- */
test('L08 Ch5: hard update — 복사 직후 lag 0, 다음 복사 직전 N−1', () => {
  const th = Array.from({ length: 13 }, (_, k) => k);
  const h = M.hardTargetRun(th, 4);
  assert.deepEqual(h.lag, [0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0]);
  assert.deepEqual(h.src.slice(4, 8), [4, 4, 4, 4]);
  assert.equal(h.bar[7], 4); assert.equal(h.bar[8], 8);
});
test('L08 Ch5: soft update 재귀식 = 펼친 EMA 식', () => {
  const th = Array.from({ length: 31 }, (_, k) => M.synthTheta(k));
  const tau = 0.8, bar = M.softTargetRun(th, tau, 1.5);
  const { w0, w } = M.polyakWeights(30, tau);
  close(bar[30], w0 * 1.5 + w.reduce((s, wk, i) => s + wk * th[i + 1], 0));
  close(w0 + w.reduce((a, b) => a + b, 0), 1);          // 가중치 합 = 1
  assert.ok(w[29] > w[28] && w[1] > w[0]);              // 최근일수록 큼
});
test('L08 Ch5: τ = 0.999 잔존 가중치 (1,000 step ≈ 36.77%, 10,000 step ≈ 0.0045%)', () => {
  close(M.polyakResidual(0.999, 1000), 0.3677, 1e-4);
  close(M.polyakResidual(0.999, 10000) * 100, 0.0045, 1e-4);
  close(M.polyakResidual(0.9, 0), 1);
});
test('L08 Ch5: replay buffer는 FIFO, 용량 6 초과분만 제거', () => {
  const b = M.createReplayBuffer(6);
  for (let i = 1; i <= 8; i++) M.replayPush(b, i);
  assert.deepEqual(b.items, [3, 4, 5, 6, 7, 8]); assert.deepEqual(b.evicted, [1, 2]);
});

/* ---------------- Lecture 8 · Chapter 6–7 ---------------- */
test('L08 Ch6: UTD — 50 Hz, 2 ms/update', () => {
  const u = M.utdStats(50, 2, 5, 256, 10);
  close(u.intervalMs, 20); close(u.trainMs, 10); assert.equal(u.maxUtd, 10); assert.equal(u.feasible, true);
  assert.equal(u.transitions, 500); assert.equal(u.updates, 2500); assert.equal(u.samples, 640000);
  const v = M.utdStats(50, 5, 8, 32, 1);
  assert.equal(v.maxUtd, 4); assert.equal(v.feasible, false); close(v.overrunMs, 20);
});
test('L08 Ch7: n-step target — bootstrap과 terminal', () => {
  const r = [0, 1, 0, 2], q = [3, 4, 5, 6];
  let o = M.nStepTarget(r, q, 0, 1, 0.9); close(o.y, 0 + 0.9 * 4);
  o = M.nStepTarget(r, q, 0, 2, 0.9); close(o.y, 0 + 0.9 * 1 + 0.81 * 5);
  o = M.nStepTarget(r, q, 2, 3, 0.9); close(o.y, 0 + 0.9 * 2); assert.equal(o.terminal, true);   // terminal 도달 → bootstrap 없음
  o = M.nStepTarget(r, q, 3, 1, 0.9); close(o.y, 2); assert.equal(o.boot, null);
});
test('L08 Ch7: chain에서 n-step backup 한 번에 n칸 전파', () => {
  const L = 7, g = 0.9;
  let tq = new Array(L).fill(0);
  let on = M.chainNStepTargets(L, g, 1, tq);
  assert.deepEqual(on.map((v) => v > 0), [false, false, false, false, false, false, true]);
  on = M.chainNStepTargets(L, g, 3, tq);
  assert.deepEqual(on.map((v) => v > 0), [false, false, false, false, true, true, true]);
  close(on[4], g * g);
  // ceil(7/3) = 3번의 backup(regression + 복사)이면 시작 state가 Q* = γ^6
  for (let i = 0; i < 3; i++) tq = M.chainNStepTargets(L, g, 3, tq);
  close(tq[0], Math.pow(g, 6));
});
test('L08 Ch7: K, N, n 관계', () => {
  const s = M.dqnKnnStats(1, 10000, 1, 32, 7);
  assert.equal(s.perCopyUpdates, 10000); assert.equal(s.perCopySamples, 320000);
  assert.equal(s.intervals, 7); assert.equal(s.minCopiesBefore, 6); assert.equal(s.envSteps, 70000);
  const t = M.dqnKnnStats(4, 1000, 3, 64, 7);
  assert.equal(t.intervals, 3); assert.equal(t.minCopiesBefore, 2); assert.equal(t.perCopyUpdates, 4000);
});
test('L08 Ch7: 공유 파라미터 — A만 학습해도 feature가 겹치는 상태의 Q가 바뀐다', () => {
  const A = [1, 1, 0, 0, 1], B = [1, 0, 0, 0, 1], C = [0, 0, 1, 0, 1], D = [1, 1, 0, 1, 1];
  let w = [0, 0, 0, 0, 0];
  w = M.linearSgdStep(w, A, 1, 0.25);
  close(M.dot(w, A), 0.75); close(M.dot(w, B), 0.5); close(M.dot(w, C), 0.25); close(M.dot(w, D), 0.75);
  for (let i = 0; i < 200; i++) w = M.linearSgdStep(w, A, 1, 0.25);
  close(M.dot(w, A), 1, 1e-9);
});

/* ================= Lecture 8 — Overestimation & Double DQN (Widget 19–25) ================= */

test('L08-19: discounted return', () => {
  close(M.discountedReturn([1, 1, 1], 0.9), 2.71);
  close(M.discountedReturn([0, 0, 10], 0.5), 2.5);
  assert.equal(M.discountedReturn([], 0.9), 0);
});

test('L08-21: maximization bias — 평균 오차 0이어도 max는 +2', () => {
  const r = M.maximizationBias([5, 5, 5], [-2, 2, 0]);
  close(r.meanError, 0); assert.equal(r.trueMax, 5); assert.equal(r.predMax, 7);
  assert.equal(r.chosen, 1); close(r.maxError, 2); assert.equal(r.chosenTrue, 5);
  const neg = M.maximizationBias([5, 5, 5], [-1, -2, -3]); // 모두 음수 → 과소평가
  close(neg.maxError, -1);
  const diff = M.maximizationBias([6, 5, 4], [0, 2, 0]); // 틀린 action 선택
  assert.equal(diff.chosen, 1); close(diff.regret, 1); close(diff.maxError, 1);
});

test('L08-22: E[max] ±d 모델 — 열거 = closed form, (m=2, d=1) → 5.5', () => {
  const r = M.expectationOfMaxPM(5, 1, 2);
  close(r.mean, 5.5); close(r.closedForm, 5.5); assert.equal(r.cases, 4);
  for (let m = 1; m <= 12; m++) for (const d of [0, 0.5, 1, 3]) {
    const e = M.expectationOfMaxPM(5, d, m); close(e.mean, e.closedForm, 1e-9);
  }
  close(M.expectationOfMaxPM(5, 1, 1).mean, 5); // action 1개면 bias 0
  assert.ok(M.expectationOfMaxPM(5, 2, 8).mean <= 7);
});

test('L08-20: Pong intercept (벽 반사)와 가상 Q', () => {
  const W = 200, H = 120, px = 194;
  const a = M.pongIntercept(100, 60, 2, 0, W, H, px); close(a.y, 60); close(a.t, 47);
  const b = M.pongIntercept(100, 100, 2, 1, W, H, px); // 아래 벽에서 반사
  assert.ok(b.y >= 0 && b.y <= H); close(b.y, 120 - (47 - 20));
  assert.equal(M.pongIntercept(100, 60, -2, 0, W, H, px).y, null);
  const opt = { step: 8, speed: 2, half: 10, sigma: 12, gamma: 0.99 };
  const q = M.pongQ(30, 90, 5, opt).q; // 공이 아래로 오고 시간이 짧음 → DOWN이 최선
  assert.equal(M.maxArgmax(q).argmax[0], 2);
  const far = M.pongQ(60, 60, 100, opt).q; // 충분히 멀면 세 action 비슷
  assert.ok(Math.max(...far) - Math.min(...far) < 1e-9);
});

test('L08-23: noisy Q — spike 오차가 크면 틀린 action 선택', () => {
  const clean = M.noisyQ(21, 0, 'random', 1);
  assert.equal(clean.chosen, clean.trueBest); close(clean.maxError, 0);
  const spike = M.noisyQ(21, 3, 'spike', 1);
  assert.equal(spike.chosen, 4); assert.ok(spike.maxError > 0); assert.ok(spike.regret > 0);
  const neg = M.noisyQ(21, 2, 'negative', 3); assert.ok(neg.maxError <= 0);
  assert.deepEqual(M.noisyQ(21, 1.5, 'random', 7), M.noisyQ(21, 1.5, 'random', 7));
});

test('L08-24: 과대평가 전파 — S3 오차 4가 γ^k배로 앞 state에 전달', () => {
  const t = M.chainBackupValues(4, 0.9, 5, 3), p = M.chainBackupValues(4, 0.9, 9, 3);
  [0, 1, 2, 3].forEach((i) => close(p[i] - t[i], 4 * 0.9 ** (3 - i)));
  close(p[0], 9 * 0.729);
  assert.deepEqual(M.chainBackupValues(4, 0.9, 9, 1).map((v) => +v.toFixed(6)), [0, 0, 8.1, 9]);
});

test('L08-25: DQN vs Double DQN target', () => {
  // target net이 a2를 과대평가, online은 a1을 고름
  const r = M.doubleDqnTargets(1, 0.9, [6, 4, 3], [5, 8, 3], [6, 5, 3], false);
  assert.equal(r.aDqn, 1); assert.equal(r.aDdqn, 0);
  close(r.yDqn, 1 + 0.9 * 8); close(r.yDdqn, 1 + 0.9 * 5); close(r.trueY, 1 + 0.9 * 6);
  close(r.errDqn, 1.8); close(r.errDdqn, -0.9);
  const same = M.doubleDqnTargets(1, 0.9, [1, 9, 2], [1, 9, 2], [1, 9, 2], false);
  close(same.yDqn, same.yDdqn); close(same.errDqn, 0);
  const term = M.doubleDqnTargets(2, 0.9, [6, 4], [5, 8], [6, 5], true);
  close(term.yDqn, 2); close(term.yDdqn, 2);
  // DDQN target ≤ DQN target (같은 target net으로 평가하므로 항상 성립)
  for (let i = 0; i < 200; i++) {
    const rng = M.makeRng(i), q = () => Array.from({ length: 4 }, () => rng() * 10);
    const x = M.doubleDqnTargets(0, 0.9, q(), q(), q(), false); assert.ok(x.yDdqn <= x.yDqn + 1e-12);
  }
});

test('L08-25b: 상관된 오차 εA, εB — ρ=1이면 동일, 같은 seed면 재현', () => {
  const a = M.correlatedErrors(6, 1.5, 1, M.makeRng(3));
  a.eA.forEach((x, i) => close(a.eB[i], x));
  assert.deepEqual(M.correlatedErrors(6, 1.5, 0.4, M.makeRng(9)), M.correlatedErrors(6, 1.5, 0.4, M.makeRng(9)));
  const z = M.correlatedErrors(4, 0, 0.3, M.makeRng(1)); z.eA.concat(z.eB).forEach((x) => close(x, 0));
  // 표본 상관 ≈ ρ
  const big = M.correlatedErrors(20000, 1, 0.6, M.makeRng(5));
  const n = big.eA.length, mA = big.eA.reduce((s, x) => s + x, 0) / n, mB = big.eB.reduce((s, x) => s + x, 0) / n;
  let c = 0, vA = 0, vB = 0; for (let i = 0; i < n; i++) { c += (big.eA[i] - mA) * (big.eB[i] - mB); vA += (big.eA[i] - mA) ** 2; vB += (big.eB[i] - mB) ** 2; }
  assert.ok(Math.abs(c / Math.sqrt(vA * vB) - 0.6) < 0.03); assert.ok(Math.abs(vB / n - 1) < 0.05);
});

test('L08-25b: double estimator — A로 고르고 B로 평가', () => {
  const d = M.doubleEstimate([5, 6, 4], [0, 0, 3], [0, 0, -1]);
  assert.equal(d.aStar, 1); assert.equal(d.aSel, 2); close(d.evalA, 7); close(d.evalB, 3); close(d.errA, 1); close(d.errB, -3);
  const q = [5, 6, 5.5, 4, 6.2, 3];
  const ind = M.doubleEstimatorBias(q, 1, 0, 4000, 11), same = M.doubleEstimatorBias(q, 1, 1, 4000, 11);
  assert.ok(ind.meanErrA > 0.3); assert.ok(ind.meanErrB < 0.02); // ρ=0: E[QB(â)] ≤ max Q
  close(same.meanErrA, same.meanErrB); // ρ=1: 효과 사라짐
  const mid = M.doubleEstimatorBias(q, 1, 0.7, 4000, 11);
  assert.ok(mid.meanErrB > ind.meanErrB && mid.meanErrB < same.meanErrB);
  const none = M.doubleEstimatorBias(q, 0, 0.5, 10, 1); close(none.meanErrA, 0); close(none.meanErrB, 0);
});

test('L08-26: Original Double Q-learning 한 쪽 업데이트', () => {
  const A = [6, 8, 3], B = [7.5, 5, 3];
  const a = M.doubleQStep(0, A, B, 1, 0.9, 0.5, false);
  assert.equal(a.aSel, 1); close(a.y, 5.5); close(a.ySingle, 8.2); close(a.newQ, 2.75);
  const b = M.doubleQStep(0, B, A, 1, 0.9, 0.5, false);
  assert.equal(b.aSel, 0); close(b.y, 6.4); close(b.ySingle, 7.75);
  close(M.doubleQStep(3, A, B, 2, 0.9, 1, true).newQ, 2);
});

test('L08-28: target 동기화 — 복사 step에서 DQN = DDQN, κ=1이면 항상 같음', () => {
  const q = [5, 6, 5.5, 4, 6.2];
  const s = M.syncTimeline(q, 200, 25, 0.95, 1, 4);
  s.steps.filter((x) => x.lag === 0).forEach((x) => close(x.errDqn, x.errDdqn));
  s.steps.forEach((x) => { assert.ok(x.errDdqn <= x.errDqn + 1e-12); close(x.corr, 0.95 ** x.lag); assert.ok(x.lag < 25); });
  const frozen = M.syncTimeline(q, 100, 10, 1, 1, 2); frozen.steps.forEach((x) => close(x.errDqn, x.errDdqn));
  assert.deepEqual(M.syncTimeline(q, 50, 7, 0.9, 1, 8), M.syncTimeline(q, 50, 7, 0.9, 1, 8));
  const long = M.syncTimeline(q, 3000, 100, 0.95, 1, 1); assert.ok(long.meanErrDdqn < long.meanErrDqn);
});

test('L08-29: generalized double Q — 선택만 다르고 평가는 target critic', () => {
  const g = M.generalizedDoubleQ(0.5, 0, 0, 1, 0.9);
  close(g.trueMax, 5); close(g.yTrue, 5.5); close(g.ac.err, 0); close(g.dqn.err, 0, 1e-3);
  const h = M.generalizedDoubleQ(0.3, 1, 2, 1, 0.9);
  assert.ok(Math.abs(h.dqn.a - 1.5) < 0.1); assert.ok(h.dqn.err > 1); // target bump 선택
  assert.ok(Math.abs(h.ddqn.a - 0.5) < 0.1); assert.ok(h.ddqn.y <= h.dqn.y + 1e-12);
  close(h.ac.q, M.genQCurves(0.3, 1, 2).tg);
});

test('L08-30: Clipped Double Q — critic 사이의 min', () => {
  const c = M.clippedDoubleQTarget(1, 0.9, 8, 6, 6.5, false);
  close(c.qMin, 6); assert.equal(c.which, 2); close(c.yClip, 6.4); close(c.y1, 8.2); close(c.yTrue, 6.85); close(c.errClip, -0.45);
  close(M.clippedDoubleQTarget(2, 0.9, 8, 6, 1, true).yClip, 2);
  close(M.expectedMinError(0, 1, 1), 0); close(M.expectedMinError(0.5, 1, 0), 0.5 - Math.sqrt(1 / Math.PI));
  const mc = M.clippedMonteCarlo(0.3, 1, 0.2, 40000, 6);
  assert.ok(Math.abs(mc.meanErrMin - M.expectedMinError(0.3, 1, 0.2)) < 0.02); assert.ok(Math.abs(mc.meanErr1 - 0.3) < 0.02);
});

test('L08-31: ε schedule', () => {
  close(M.epsilonSchedule(0, 1, 0.1, 100, 'linear'), 1); close(M.epsilonSchedule(50, 1, 0.1, 100, 'linear'), 0.55);
  close(M.epsilonSchedule(100, 1, 0.1, 100, 'linear'), 0.1); close(M.epsilonSchedule(500, 1, 0.1, 100, 'exp'), 0.1);
  close(M.epsilonSchedule(50, 1, 0.01, 100, 'exp'), 0.1); close(M.epsilonSchedule(99.999999, 1, 0.01, 100, 'exp'), 0.01, 1e-6);
  close(M.epsilonAverage(100, 1, 0.1, 100, 'linear'), 0.55, 1e-9); close(M.epsilonAverage(200, 1, 0.1, 100, 'linear'), 0.325, 1e-3);
  close(M.epsilonSchedule(10, 0.5, 0.5, 0, 'linear'), 0.5);
});

test('L08-30g: 일반 policy target — greedy one-hot이면 max, uniform이면 평균', () => {
  const q = [5, 8, 3];
  close(M.policyTarget(1, 0.9, M.oneHot(3, 1), q, false).y, 8.2);
  close(M.policyTarget(1, 0.9, M.oneHot(3, 0), q, false).y, 5.5);
  close(M.policyTarget(1, 0.9, [1 / 3, 1 / 3, 1 / 3], q, false).expQ, 16 / 3);
  close(M.policyTarget(2, 0.9, [0.5, 0.5, 0], q, true).y, 2);
  const lowT = M.softmaxProbs([6, 4, 3], 0.01); close(M.policyTarget(1, 0.9, lowT, q, false).y, 5.5, 1e-6);
});

test('L08-32: ensemble — 비복원 부분집합, min ≤ 평균, 극값', () => {
  const s = M.sampleWithoutReplacement(10, 4, M.makeRng(2));
  assert.equal(s.length, 4); assert.equal(new Set(s).size, 4); s.forEach((i) => assert.ok(i >= 0 && i < 10));
  assert.deepEqual(M.sampleWithoutReplacement(5, 9, M.makeRng(1)), [0, 1, 2, 3, 4]);
  const t = M.ensembleTrial(10, 3, 5, 0, 1, 0.2, M.makeRng(4));
  assert.equal(t.subset.length, 3); assert.ok(t.minSub <= t.meanSub + 1e-12); assert.ok(t.subset.includes(t.argMin)); close(t.q[t.argMin], t.minSub);
  const z = M.ensembleTrial(6, 2, 5, 0.3, 0, 0.5, M.makeRng(1)); close(z.minSub, 5.3); close(z.errAll, 0.3);
  const one = M.ensembleTrial(6, 6, 5, 0, 1, 1, M.makeRng(3)); one.q.forEach((v) => close(v, one.q[0])); // ρ=1 → 모두 같음
  const b1 = M.ensembleBias(10, 1, 0.5, 1, 0, 4000, 1), b2 = M.ensembleBias(10, 2, 0.5, 1, 0, 4000, 1), b5 = M.ensembleBias(10, 5, 0.5, 1, 0, 4000, 1);
  assert.ok(Math.abs(b1.meanErrMin - 0.5) < 0.05); assert.ok(b2.meanErrMin < b1.meanErrMin && b5.meanErrMin < b2.meanErrMin);
  assert.ok(Math.abs(b2.meanErrMin - (0.5 - 1 / Math.sqrt(Math.PI))) < 0.05); // M=2, ρ=0: E[min] = −σ/√π
  assert.ok(Math.abs(b5.meanErrAll - 0.5) < 0.05);
});

test('L08-34: replay buffer 용량과 지역 다양성', () => {
  assert.deepEqual(M.bufferKept(24, 8), [16, 17, 18, 19, 20, 21, 22, 23]); assert.deepEqual(M.bufferKept(3, 8), [0, 1, 2]); assert.deepEqual(M.bufferKept(0, 8), []);
  assert.equal(M.regionOf(5), 0); assert.equal(M.regionOf(6), 1); assert.equal(M.regionOf(23), 3);
  assert.equal(M.distinctRegions(M.bufferKept(24, 8)), 2); assert.equal(M.distinctRegions(M.bufferKept(24, 24)), 4); assert.equal(M.distinctRegions(M.bufferKept(24, 6)), 1);
  close(M.expectedBatchRegions(24, 6, 4, 100, 1), 1); close(M.expectedBatchRegions(24, 24, 24, 10, 1), 4);
  assert.ok(M.expectedBatchRegions(24, 24, 4, 3000, 2) > M.expectedBatchRegions(24, 12, 4, 3000, 2));
  close(M.expectedBatchRegions(0, 8, 4, 10, 1), 0);
});

test('L08-35: 학습 곡선 (개념) — RL은 보상 발견 전 0, ε이 작으면 발견 못 할 수 있음', () => {
  const sl = M.slLossCurve(200, 2, 0.1, 30, 0, 1); close(sl[0], 2); assert.ok(sl[200] < 0.12); sl.forEach((v, i) => i && assert.ok(v <= sl[i - 1] + 1e-12));
  const rl = M.rlReturnCurve(500, 1, 0.05, 300, 0.02, 40, 60, 0, 3);
  assert.ok(rl.disc >= 0); rl.ret.slice(0, rl.disc).forEach((v) => close(v, 0)); close(rl.ret[500], 1 - 0.5 * 0.05);
  const never = M.rlReturnCurve(500, 0, 0, 300, 0.02, 40, 60, 0, 3); assert.equal(never.disc, -1); never.ret.forEach((v) => close(v, 0)); assert.equal(never.phases, null);
  assert.deepEqual(M.rlReturnCurve(300, 1, 0.05, 200, 0.02, 40, 60, 0.03, 9), M.rlReturnCurve(300, 1, 0.05, 200, 0.02, 40, 60, 0.03, 9));
});

test('L08-36: Huber loss', () => {
  close(M.squaredLoss(3), 4.5); close(M.huberLoss(0.5, 1), 0.125); close(M.huberLoss(3, 1), 2.5); close(M.huberLoss(-3, 1), 2.5);
  close(M.huberLoss(1, 1), 0.5); close(M.huberGrad(3, 1), 1); close(M.huberGrad(-3, 1), -1); close(M.huberGrad(0.4, 1), 0.4);
  // 연속성: κ 양쪽에서 같은 값
  close(M.huberLoss(2 - 1e-9, 2), M.huberLoss(2 + 1e-9, 2), 1e-6);
});

test('L08-37: gradient norm clipping', () => {
  const c = M.clipGradNorm([3, 4], 1); close(c.norm, 5); close(c.scale, 0.2); close(c.g[0], 0.6); close(c.g[1], 0.8); assert.ok(c.clipped); close(c.newNorm, 1);
  const n = M.clipGradNorm([0.3, 0.4], 1); assert.ok(!n.clipped); close(n.g[0], 0.3);
  const z = M.clipGradNorm([0, 0], 1); assert.ok(z.zero); assert.deepEqual(z.g, [0, 0]);
  assert.deepEqual(M.clipGradValue([3, -0.5], 1), [1, -0.5]); // 성분별 clipping은 방향이 바뀜
});

test('L08-38: 여러 seed 곡선과 요약 통계', () => {
  const s = M.seedCurves(5, 500, 10, 0.8, 0.1, 100, 250, 0.02, 4);
  assert.equal(s.curves.length, 5); assert.equal(s.xs.length, 51); s.curves.forEach((c) => assert.equal(c.length, 51));
  const fin = s.curves.map((c) => c[50]); close(s.mean[50], fin.reduce((a, v) => a + v, 0) / 5);
  const st = M.summaryStats([1, 2, 3, 4]); close(st.mean, 2.5); close(st.sd, Math.sqrt(5 / 3)); close(st.max, 4);
  assert.deepEqual(M.seedCurves(5, 100, 10, 0.8, 0.1, 30, 60, 0.02, 7), M.seedCurves(5, 100, 10, 0.8, 0.1, 30, 60, 0.02, 7));
});

test('L08-39: chain regression — target 복사 없이 반복하면 전파가 멈춤', () => {
  const r = [0, 0, 1], g = 0.9;
  let tgt = [0, 0, 0], on = M.chainRegression(tgt, r, g);
  assert.deepEqual(on, [0, 0, 1]);
  close(M.chainRegression(tgt, r, g)[1], 0); // 다시 해도 같음
  tgt = on.slice(); on = M.chainRegression(tgt, r, g); close(on[1], 0.9); close(on[0], 0);
  tgt = on.slice(); on = M.chainRegression(tgt, r, g); close(on[0], 0.81);
});

test('L08-40/41: 연속 action — 격자 max와 random search', () => {
  const g = M.gridMax2d(201), c = M.gridMax2d(3);
  assert.equal(c.evals, 9); assert.ok(g.q >= c.q); assert.ok(Math.abs(g.v - 0.6) < 0.05);
  const gm = M.globalMax1d(1); assert.ok(Math.abs(gm.a - 1.1) < 0.05);
  const r = M.randomSearch1d(10, 2, 3); assert.equal(r.cand.length, 10); r.cand.forEach((x) => assert.ok(x.q <= r.best.q + 1e-12)); assert.ok(r.err >= -1e-9);
  assert.ok(M.randomSearchMeanErr(64, 3, 300, 1) < M.randomSearchMeanErr(4, 3, 300, 1));
  assert.equal(M.samplesForHit(1, 3), 1); assert.equal(M.samplesForHit(0.5, 1), 1); assert.equal(M.samplesForHit(0.1, 1), 7); assert.ok(M.samplesForHit(0.1, 6) > 600000);
});

test('L08-42: CEM — elite 평균·분산으로 갱신, global max로 수렴', () => {
  const f = (a) => -((a - 1) ** 2);
  const r = M.cemRun(f, { N: 30, eliteFrac: 0.2, mean: -1, std: 1, iters: 10, seed: 1 });
  assert.equal(r.iters.length, 10); assert.equal(r.iters[0].elites.length, 6);
  const it = r.iters[0], m = it.elites.reduce((s, e) => s + e.a, 0) / 6; close(it.newMean, m); close(r.iters[1].mean, m);
  it.elites.forEach((e) => assert.ok(e.q >= it.eliteMin)); it.samples.forEach((x) => assert.ok(x.a >= -2 && x.a <= 2));
  assert.ok(Math.abs(r.finalMean - 1) < 0.05); assert.ok(r.finalStd < 0.1);
  assert.deepEqual(M.cemRun(f, { N: 10, eliteFrac: 0.3, mean: 0, std: 1, iters: 3, seed: 4 }), M.cemRun(f, { N: 10, eliteFrac: 0.3, mean: 0, std: 1, iters: 3, seed: 4 }));
  assert.equal(M.cemRun(f, { N: 3, eliteFrac: 0.05, mean: 0, std: 1, iters: 1, seed: 1 }).iters[0].elites.length, 1);
});

test('L08-43: deterministic actor — chain rule dJ/dθ = dQ/da · ∂μ/∂θ', () => {
  const st = M.actorStep(0, 1.5, 0.1, 'quad');
  close(st.a, 0); close(st.dqda, 2); close(st.dmu, 1.5); close(st.grad, 3); close(st.thetaNew, 0.3); close(st.aNew, 0.45);
  for (const sh of ['quad', 'two', 'flat']) { const h = 1e-6, a = 0.37; close(M.criticQ(a, sh).dq, (M.criticQ(a + h, sh).q - M.criticQ(a - h, sh).q) / (2 * h), 1e-5); }
  let th = 0; for (let k = 0; k < 200; k++) th = M.actorStep(th, 1.5, 0.1, 'quad').thetaNew; close(th * 1.5, 1, 1e-6);
  let t2 = -1.6 / 1.5; for (let k = 0; k < 300; k++) t2 = M.actorStep(t2, 1.5, 0.05, 'two').thetaNew; assert.ok(t2 * 1.5 < 0); // local max에 갇힘
});

test('L08-45: L2 vs ∞-norm', () => {
  const n = M.vecNorms([3, -4]); close(n.l2, 5); close(n.inf, 4); close(n.l1, 7);
  const a = M.vecNorms([1, 1]), b = M.vecNorms([1.4, 0]); assert.ok(a.l2 > b.l2 && a.inf < b.inf); // 순위가 바뀜
});

test('L08-46: GridWorld VI contraction', () => {
  const cfg = { goal: 15, obstacles: [5], gamma: 0.9 };
  const Vs = M.gridVStar(cfg);
  close(Vs[14], 1); close(Vs[11], 1); close(Vs[10], 0.9); close(Vs[0], 0.9 ** 5); close(Vs[15], 0); close(Vs[5], 0);
  let V = Array(16).fill(3); V[15] = 0; V[5] = 0;
  const mask = Vs.map((_, i) => i !== 15 && i !== 5);
  let e = M.supDist(V, Vs, mask);
  for (let k = 0; k < 30; k++) { const W = M.gridBackup(V, cfg), e2 = M.supDist(W, Vs, mask); assert.ok(e2 <= 0.9 * e + 1e-12); V = W; e = e2; }
  // 벽으로 막혀 도달 불가한 상태는 V* = 0
  const iso = M.gridVStar({ goal: 15, obstacles: [1, 4], gamma: 0.9 }); close(iso[0], 0);
});

test('L08-47: polynomial least squares projection', () => {
  const xs = [1, 2, 3];
  const l = M.polyFit(xs, [1, 5, 3], 1); close(l.w[1], 1); close(l.w[0], 1); close(l.fit[1], 3); close(l.mse, 2);
  close(l.resid.reduce((s, r) => s + r, 0), 0); // 상수항이 있으면 잔차 합 0
  const c = M.polyFit(xs, [1, 5, 3], 0); close(c.w[0], 3);
  const q = M.polyFit(xs, [1, 5, 3], 2); close(q.mse, 0); q.fit.forEach((v, i) => close(v, [1, 5, 3][i]));
  const lin = M.polyFit(xs, [2, 4, 6], 1); close(lin.mse, 0); // 이미 Ω 안에 있으면 그대로
  assert.deepEqual(M.solveLinear([[2, 0], [0, 4]], [2, 8]), [1, 2]); assert.equal(M.solveLinear([[1, 1], [1, 1]], [1, 2]), null);
});

test('L08-48: projected Bellman 반례 — w′ = 1.2γw', () => {
  const s = M.projectedBellmanStep(1, 0.9);
  assert.deepEqual(s.V, [1, 0.5]); close(s.BV[0], 0.9); close(s.BV[1], 0.9); close(s.wNew, 1.08); close(s.PBV[1], 0.54);
  close(s.errV, 1); close(s.errBV, 0.9); close(s.errPBV, 1.08);
  // BV − ΠBV ⟂ φ (직교 투영)
  close((s.BV[0] - s.PBV[0]) * 1 + (s.BV[1] - s.PBV[1]) * 0.5, 0);
  const d = M.projectedBellmanRun(1, 0.9, 20); close(d[20], 1.08 ** 20, 1e-9);
  const c = M.projectedBellmanRun(1, 0.8, 20); close(c[20], 0.96 ** 20, 1e-12);
  const e = M.projectedBellmanRun(1, 1 / 1.2, 5); close(e[5], 1, 1e-12);
});

test('L08-49: missing samples', () => {
  const g = M.sampleStates(5, 'grid', 1); assert.deepEqual(g, [0, 0.25, 0.5, 0.75, 1]);
  M.sampleStates(10, 'cluster', 3).forEach((s) => assert.ok(s >= 0 && s <= 0.5));
  close(M.approxErr(0.7, 0.7), 0.12 * Math.sin(2 * Math.PI * 2.1) + 0.08 * Math.cos(2 * Math.PI * 3.5 + 1) + 0.9);
});

test('L09-1: GAE — λ=1이면 state baseline 오차가 PG 기댓값에 영향 없음', () => {
  const a1 = M.gaeAnalysis({ gamma: 0.99, lambda: 1, eps: 0.5 });
  close(a1.bias[0], -0.5); close(a1.bias[1], -0.5); close(a1.pgBias, 0); close(a1.pgTrue, 0.5);
  const a0 = M.gaeAnalysis({ gamma: 0.99, lambda: 0, eps: 0.5 });
  close(a0.bias[0], (0.99 - 1) * 0.5); close(a0.bias[1], -(0.99 + 1) * 0.5); close(a0.pgBias, 0.25 * 2 * 0.99 * 0.5); close(a0.var[0], 1);
  const z = M.gaeAnalysis({ gamma: 0.9, lambda: 0.7, eps: 0 }); close(z.pgBias, 0); z.bias.forEach((b) => close(b, 0));
  const v = [0, 0.5, 0.9, 1].map((l) => M.gaeAnalysis({ gamma: 0.99, lambda: l, eps: 0.3 }).var[0]); for (let i = 1; i < 4; i++) assert.ok(v[i] > v[i - 1]);
  close(M.gaeAnalysis({ gamma: 0.99, lambda: 1, eps: 0 }).var[0], Array.from({ length: 10 }, (_, l) => 0.99 ** (2 * l)).reduce((s, x) => s + x, 0));
  const r = M.gaeRollouts(4000, 2, { gamma: 0.99, lambda: 1, eps: 0.5 }); r.mc.forEach((x, i) => close(x, r.gae[i], 1e-9));
  assert.ok(Math.abs(M.meanVar(r.mc).mean - (1 - 0.5)) < 0.15); assert.ok(Math.abs(M.meanVar(r.td).var - 1) < 0.1);
  const h = M.histogram([0, 0.5, 1.5, 9], 0, 2, 2); assert.deepEqual(h.counts, [2, 1]);
});

test('L09-2: vanilla vs multi-step 실행 비용', () => {
  const v = M.pgSchedule({ U: 10, K: 1, B: 1000, H: 100, C: 5 }), m = M.pgSchedule({ U: 10, K: 5, B: 1000, H: 100, C: 5 });
  assert.equal(v.collections, 10); assert.equal(v.transitions, 10000); assert.equal(v.trajectories, 100); assert.equal(v.criticSteps, 50); assert.equal(v.reusedSteps, 0);
  assert.equal(m.collections, 2); assert.equal(m.transitions, 2000); assert.equal(m.reusedSteps, 8); assert.equal(m.events.filter((e) => e.type === 'actor').length, 10);
  assert.equal(M.pgSchedule({ U: 7, K: 3, B: 100, H: 10, C: 1 }).collections, 3);
});

test('L09-3: 분포 불일치 — 행동과 상태 방문', () => {
  close(M.tvDistance([0.8, 0.2], [0.3, 0.7]), 0.5); close(M.klDivergence([0.5, 0.5], [0.5, 0.5]), 0); assert.equal(M.klDivergence([0.5, 0.5], [1, 0]), Infinity);
  const s = M.stateVisitation(0.8, 2); close(s[2], 0.64); close(s[1], 0.32); close(s[0], 0.04); close(s.reduce((a, b) => a + b, 0), 1);
  assert.ok(M.tvDistance(M.stateVisitation(0.8, 3), M.stateVisitation(0.3, 3)) > M.tvDistance([0.8, 0.2], [0.3, 0.7]));
  const c = M.binomialSample(10000, 0.3, M.makeRng(1)); assert.ok(Math.abs(c / 10000 - 0.3) < 0.02);
});

test('L09-4: Gaussian policy — 고정 샘플 surrogate gradient', () => {
  const S = [{ a: 0, A: -5 }, { a: 0.4, A: 1 }];
  const g = M.gaussPolicyGrad(0.2, 0.5, S);
  close(g.gMu, (-5 * (0 - 0.2) + 1 * (0.4 - 0.2)) / 0.25); close(g.gLs, -5 * (0.16 - 1) + (0.16 - 1));
  const h = 1e-6, o = (mu, s) => M.gaussPolicyGrad(mu, s, S).obj;
  close(g.gMu, (o(0.2 + h, 0.5) - o(0.2 - h, 0.5)) / (2 * h), 1e-5);
  close(g.gLs, (o(0.2, 0.5 * Math.exp(h)) - o(0.2, 0.5 * Math.exp(-h))) / (2 * h), 1e-5);
  let mu = 0.2, s = 0.5; for (let k = 0; k < 45; k++) { const st = M.gaussPolicyStep(mu, s, S, 0.002); mu = st.mu; s = st.sigma; }
  assert.ok(mu > 0.4 && s < 0.5); // 좋은 샘플까지 지나쳐 멀어지며 σ 축소
  close(M.gaussLogPdf(0, 0, 1), -0.5 * Math.log(2 * Math.PI));
});

test('L09-5: importance sampling', () => {
  const a = M.isAnalysis(0.8, 0.3, [1, 5]);
  close(a.w[0], 0.375); close(a.w[1], 3.5); close(a.trueNew, 3.8); close(a.naive, 1.8); close(a.isMean, 3.8); assert.ok(a.support);
  close(a.isVarPerSample, 0.8 * 0.375 ** 2 + 0.2 * 17.5 ** 2 - 3.8 ** 2);
  const z = M.isAnalysis(1, 0.3, [1, 5]); assert.ok(!z.support); assert.equal(z.w[1], Infinity); close(z.isMean, 0.3);
  const rep = M.isRepeated(0.8, 0.3, [1, 5], 50, 2000, 3); assert.ok(Math.abs(M.meanVar(rep.is).mean - 3.8) < 0.1); assert.ok(Math.abs(M.meanVar(rep.naive).mean - 1.8) < 0.05);
  const e = M.isSampleEstimates(0.5, 0.5, [1, 5], 40, 1); close(e.naive, e.is); assert.equal(e.nL + e.nR, 40);
});

test('L09-6: trajectory ratio — dynamics와 p(s0) 상쇄', () => {
  const steps = [{ a: 1, slip: false }, { a: 0, slip: true }, { a: 1, slip: false }];
  const a = M.trajectoryProbs(steps, 0, 0.6, 0.3, 0.6, 0.2), b = M.trajectoryProbs(steps, 0, 0.6, 0.3, 0.6, 0.45);
  close(a.ratio, (0.4 / 0.7) * (0.6 / 0.3) * (0.4 / 0.7)); close(a.ratioDirect, a.ratio); close(b.ratio, a.ratio); // dynamics가 바뀌어도 ratio 불변
  assert.ok(Math.abs(a.pOld - b.pOld) > 1e-6); close(a.pOld, 0.6 * 0.7 * 0.8 * 0.3 * 0.2 * 0.7 * 0.8);
  assert.deepEqual(a.rows.map((r) => r.s1), [1, 2, 3]); assert.equal(a.sT, 3);
});

test('L09-7: causality 분해', () => {
  const w = [2, 0.5, 1.5, 1, 0.8, 1.2], r = [1, 0, 2, 1, 0, 3];
  const c = M.causalTerms(w, r, 3, 5);
  close(c.past, 2 * 0.5 * 1.5); close(c.fut, 1 * 0.8); close(c.term, 1.5 * 0.8 * 0); close(c.removedPast, 1);
  close(c.rtgNoFut, 2 + 1 + 0 + 3); close(c.rtgFull, 2 + 1 * 1 + 0 + 3 * 1 * 0.8 * 1.2); close(c.rtgAll, 7);
  const d = M.causalTerms(w, r, 3, 3); close(d.fut, 1); close(d.term, 1.5 * 2);
});

test('L09-8: weight explosion — E[W] = 1, Var = E[w²]^H − 1', () => {
  const m = M.weightMoments(0.5, 0.7, 10); close(m.mean, 1); close(m.var, 1.16 ** 10 - 1); assert.ok(m.medianLog < 0);
  const same = M.weightMoments(0.4, 0.4, 30); close(same.var, 0); close(same.medianLog, 0);
  assert.ok(!M.weightMoments(1, 0.5, 3).support);
  const s = M.sampleTrajWeights(0.5, 0.7, 5, 20000, 3); assert.ok(Math.abs(s.mean - 1) < 0.03); assert.ok(Math.abs(s.var - (1.16 ** 5 - 1)) < 0.1);
  const big = M.sampleTrajWeights(0.5, 0.9, 40, 500, 2); assert.ok(big.ess < 50 && big.maxShare > 0.1);
});

test('L09-9: 2D grid 상태 분포', () => {
  const env = { n: 6, goal: 35, obstacles: [2, 8, 14, 20, 3, 9, 15, 21], H: 20 };
  const pol = M.gridPolicy(0.4, 0.4); close(pol.reduce((a, b) => a + b, 0), 1); close(pol[2], 0.1);
  const g = M.gridMarginals(pol, env); g.marg.forEach((p, t) => { const tot = p.reduce((a, b) => a + b, 0) + g.rew.slice(0, t).reduce((a, b) => a + b, 0); close(tot, 1, 1e-9); });
  close(M.gridApproxJ(pol, g.marg, env), g.J, 1e-12); // 같은 policy면 근사 = 정확
  const pn = M.gridPolicy(0.5, 0.3), gn = M.gridMarginals(pn, env), eps = 0.5 * M.l1(pol, pn);
  for (let t = 0; t <= env.H; t++) assert.ok(M.l1(g.marg[t], gn.marg[t]) <= 2 * (1 - (1 - eps) ** t) + 1e-9);
  const ro = M.gridRollouts(pol, env, 3, 1); assert.equal(ro.length, 3); ro.forEach((p) => p.forEach((s) => assert.ok(!env.obstacles.includes(s))));
  const n = M.gridPolicy(0.8, 0.8); close(n[0], 0.5); close(n[2], 0);
});

test('L09-10: surrogate objective', () => {
  close(M.banditJ(1.5, 1e-9, 1.5, 0.5), 1, 1e-6); close(M.gaussKL(0, 1, 0, 1), 0); close(M.gaussKL(0, 1, 1, 1), 0.5);
  const S = M.banditSamples(0, 1, 1.5, 0.5, 30, 2); close(S.reduce((s, x) => s + x.A, 0), 0);
  const g = M.surrogate(0, 1, 0, 1, S); close(g.L, 0); close(g.rmin, 1); close(g.rmax, 1);
  const h = 1e-6; close(g.gMu, (M.surrogate(h, 1, 0, 1, S).L - M.surrogate(-h, 1, 0, 1, S).L) / (2 * h), 1e-5);
  // θ = θ_old에서 surrogate gradient = (1/N) Σ ∇log π · A (vanilla PG 추정)
  close(g.gMu, S.reduce((s, x) => s + x.A * x.a, 0) / 30);
  // MC 확인: banditJ
  let acc = 0; const rng = M.makeRng(5); for (let i = 0; i < 40000; i++) acc += M.banditR(0.3 + 0.8 * M.randn(rng), 1.5, 0.5); assert.ok(Math.abs(acc / 40000 - M.banditJ(0.3, 0.8, 1.5, 0.5)) < 0.01);
});

test('L09-9: state ratio × action ratio = 정확한 state-action ratio', () => {
  const r = M.stateActionRatio(0.8, 0.4, 0.5, 0.7);
  close(r.sr, 0.5); close(r.ar, 1.4); close(r.jOld, 0.4); close(r.jNew, 0.28); close(r.exact, 0.7); close(r.exact, r.sr * r.ar); close(r.actionOnly, 1.4);
  const s = M.stateActionRatio(0.55, 0.7, 0.5, 0.7); close(s.exact, (0.7 / 0.55) * 1.4);
  assert.equal(M.stateActionRatio(0, 0.4, 0.5, 0.7).sr, Infinity); assert.ok(Number.isNaN(M.stateActionRatio(0, 0, 0.5, 0.7).exact));
  close(M.stateActionRatio(0.6, 0.6, 0.3, 0.9).exact, 3); // 상태 분포가 같으면 action ratio만으로 정확
});

/* ---------- Lecture 9 Part 3: PPO ---------- */
test('L09-P3: 2D Gaussian Cholesky·축·log pdf·gradient (수치 미분)', () => {
  const p = M.chol2FromAxes(0.3, -0.2, 1.2, 0.4, 0.7), ax = M.axes2(p);
  close(ax.s1, 1.2, 1e-9); close(ax.s2, 0.4, 1e-9); close(ax.phi, 0.7, 1e-9);
  const { s11, s12, s22 } = M.cov2(p), det = s11 * s22 - s12 * s12, dx = 0.9 - 0.3, dy = 0.5 + 0.2;
  close(M.gauss2LogPdf(0.9, 0.5, p), -Math.log(2 * Math.PI) - 0.5 * Math.log(det) - 0.5 * (s22 * dx * dx - 2 * s12 * dx * dy + s11 * dy * dy) / det, 1e-9);
  const g = M.gauss2Grad(0.9, 0.5, p).g, keys = ['mx', 'my', 'u1', 'l21', 'u2'], h = 1e-6;
  keys.forEach((k, j) => { const a = { ...p, [k]: p[k] + h }, b = { ...p, [k]: p[k] - h }; close(g[j], (M.gauss2LogPdf(0.9, 0.5, a) - M.gauss2LogPdf(0.9, 0.5, b)) / (2 * h), 1e-5); });
  close(M.mahal2(0.9, 0.5, p), (s22 * dx * dx - 2 * s12 * dx * dy + s11 * dy * dy) / det, 1e-9);
});
test('L09-P3: 2D 보상 기대값 정확식 = Monte Carlo, KL', () => {
  const p = M.chol2FromAxes(0.5, 0, 1, 0.5, 0.4), rw = { x: 1.5, y: 1, sr: 0.8, Rmax: 1, c: 0.2 };
  const xs = M.gauss2Sample(p, 200000, M.makeRng(3)), mc = xs.reduce((s, [a, b]) => s + M.reward2(a, b, rw), 0) / xs.length;
  close(M.reward2J(p, rw), mc, 3e-3);
  close(M.gauss2KL(p, p), 0, 1e-12);
  const q = M.chol2FromAxes(0, 0, 1, 1, 0), r = M.chol2FromAxes(1, 0, 1, 1, 0); close(M.gauss2KL(q, r), 0.5, 1e-12);
});
test('L09-P3: surrogate2 gradient (수치 미분), θ = old에서 L = 0', () => {
  const po = M.chol2FromAxes(0, 0, 1, 1, 0), rw = { x: 1.5, y: 1, sr: 0.8, Rmax: 1, c: 0.2 }, B = M.gauss2Batch(po, rw, 30, 2);
  close(M.surrogate2(po, B).L, 0, 1e-12); // Σ Â = 0, ratio = 1
  const p = M.chol2FromAxes(0.4, 0.2, 0.8, 0.6, 0.3), s = M.surrogate2(p, B), keys = ['mx', 'my', 'u1', 'l21', 'u2'], h = 1e-6;
  keys.forEach((k, j) => { close(s.grad[j], (M.surrogate2({ ...p, [k]: p[k] + h }, B).L - M.surrogate2({ ...p, [k]: p[k] - h }, B).L) / (2 * h), 1e-5); });
});
test('L09-P3: 행동 2개 IS — 이론 분산·ESS·미샘플 확률', () => {
  const t = M.twoActionIS(0.2, 0.8, 2, 10, 10);
  close(t.rhoR, 4); close(t.rhoL, 0.25); close(t.J, 8.4); close(t.mean, 8.4);
  close(t.varTheory, (0.8 * (0.25 * 2) ** 2 + 0.2 * (4 * 10) ** 2 - 8.4 ** 2) / 10);
  close(t.pMissR, 0.8 ** 10); close(t.Ew2, 0.8 * 0.0625 + 0.2 * 16); close(t.essExpected, 10 / t.Ew2);
  const R = M.twoActionRepeat(0.2, 0.8, 2, 10, 10, 20000, 5), mv = M.meanVar(R.map((x) => x.est));
  close(mv.mean, 8.4, 0.1); close(mv.var / t.varTheory, 1, 0.05);
  const z = M.twoActionIS(0, 0.5, 2, 10, 10); close(z.mean, 1); close(z.bias, 1 - 6); // old가 오른쪽을 안 뽑으면 편향
});
test('L09-P3: rollout buffer — θ = old면 ratio 1, gradient는 수치 미분과 일치', () => {
  const th = { w: 0.3, b: -0.2 }, buf = M.bufFreeze(th, M.bufRollout(th, 12, 4), 0.9);
  M.bufEval(th, buf).rows.forEach((r) => close(r.rho, 1, 1e-12));
  close(buf.reduce((s, x) => s + x.A, 0), 0, 1e-12);
  const t2 = { w: 0.8, b: 0.4 }, e = M.bufEval(t2, buf), h = 1e-6;
  close(e.gw, (M.bufEval({ ...t2, w: t2.w + h }, buf).L - M.bufEval({ ...t2, w: t2.w - h }, buf).L) / (2 * h), 1e-6);
  close(e.gb, (M.bufEval({ ...t2, b: t2.b + h }, buf).L - M.bufEval({ ...t2, b: t2.b - h }, buf).L) / (2 * h), 1e-6);
});
test('L09-P3: PPO clip 항과 clip된 gradient', () => {
  close(M.ppoClipTerm(1.5, 1, 0.2), 1.2); close(M.ppoClipTerm(0.5, 1, 0.2), 0.5); close(M.ppoClipTerm(0.5, -1, 0.2), -0.8); close(M.ppoClipTerm(1.5, -1, 0.2), -1.5);
  const S = M.banditSamples(0, 1, 1.5, 0.5, 20, 1), a = M.surrogate(0.3, 0.9, 0, 1, S), b = M.surrogateClip(0.3, 0.9, 0, 1, S, null);
  close(a.L, b.L, 1e-12); close(a.gMu, b.gMu, 1e-12); close(a.gLs, b.gLs, 1e-12);
  const c = M.surrogateClip(0.3, 0.9, 0, 1, S, 0.2), h = 1e-7;
  close(c.gMu, (M.surrogateClip(0.3 + h, 0.9, 0, 1, S, 0.2).L - M.surrogateClip(0.3 - h, 0.9, 0, 1, S, 0.2).L) / (2 * h), 1e-5);
});
test('L09-P3: trainBandit — 수집 횟수, on-policy ratio 1, 재사용 시 KL·ratio 증가', () => {
  const base = { U: 40, N: 20, lr: 0.3, mu0: 0, sd0: 1, aStar: 1.5, w: 0.5, seed: 1 };
  const on = M.trainBandit({ ...base, K: 1 }), re = M.trainBandit({ ...base, K: 40 });
  assert.equal(on.collections, 40); assert.equal(re.collections, 1); assert.equal(on.transitions, 800); assert.equal(re.hist.length, 41);
  close(on.hist[0].rmax, 1, 1e-12); close(re.hist[0].ess, 20, 1e-9);
  assert.ok(re.hist[40].kl > re.hist[1].kl && re.hist[40].ess < 20);
  close(re.hist[0].train, M.banditSamples(0, 1, 1.5, 0.5, 20, 1000).reduce((s, x) => s + x.R, 0) / 20, 1e-12);
});

/* ---------- Lecture 9 Part 4: PPO clipping lab ---------- */
test('L09-P4: clip·세 목적함수·미분, bad trade 예시', () => {
  close(M.clipRatio(3, 0.1), 1.1); close(M.clipRatio(0.5, 0.1), 0.9); close(M.clipRatio(1.05, 0.1), 1.05);
  const g0 = M.objTerms(1.05, 5, 0.1), b0 = M.objTerms(1.1, -5, 0.1), g1 = M.objTerms(1.1, 5, 0.1), b1 = M.objTerms(3, -5, 0.1);
  close(g0.is + b0.is, -0.25); close(g0.simple + b0.simple, -0.25); close(g0.ppo + b0.ppo, -0.25);
  close(g1.is + b1.is, -9.5); close(g1.simple + b1.simple, 0); close(g1.ppo + b1.ppo, -9.5); // simple은 오히려 +0.25 개선
  const h = 1e-6;
  [[0.5, 2], [1.05, 2], [1.5, 2], [0.5, -2], [1.05, -2], [1.5, -2]].forEach(([r, A]) => { const g = M.objGrads(r, A, 0.2);
    ['is', 'simple', 'ppo'].forEach((k) => close(g[k], (M.objTerms(r + h, A, 0.2)[k] - M.objTerms(r - h, A, 0.2)[k]) / (2 * h), 1e-6)); });
});
test('L09-P4: clipped IS 편향·분산 (반복 실험과 일치)', () => {
  const t = M.clippedISAnalysis(0.1, 0.5, 0, 10, 10, 0.2);
  close(t.J, 5); close(t.is.bias, 0); close(t.is.var, 22.5); close(t.clip.mean, 1.2); close(t.clip.bias, -3.8); close(t.clip.var, (14.4 - 1.44) / 10);
  assert.ok(t.clip.mse < t.is.mse);
  const R = M.clippedISRepeat(0.1, 0.5, 0, 10, 10, 0.2, 40000, 3);
  close(R.isStat.mean, 5, 0.1); close(R.clipStat.mean, 1.2, 0.02); close(R.isStat.var / t.is.var, 1, 0.05); close(R.clipStat.var / t.clip.var, 1, 0.05);
});
test('L09-P4: anchoring — 직전 기준은 계속 증가, old 기준은 1+ε 넘으면 멈춤', () => {
  const a = M.anchoring(0.2, 0.05, 20, 0.2);
  a.prev.ratioPrev.slice(1).forEach((r) => close(r, 1.05)); close(a.prev.p[20], 0.2 * 1.05 ** 20);
  const k = a.old.clipped.indexOf(true); assert.ok(k > 0); close(a.old.p[20], a.old.p[k - 1]);
  assert.ok(a.old.ratioOld[20] > 1.2 && a.old.ratioOld[20] < 1.2 * 1.05 + 1e-9);
});
test('L09-P4: GAE target — λ = 0이면 TD, λ = 1이면 MC', () => {
  const r = [0, 0, 1, 0, 2], V = [0.5, 0.8, 1.2, 0.3, 1.5];
  const a = M.gaeTargets(r, V, 0.9, 0), b = M.gaeTargets(r, V, 0.9, 1);
  a.yGAE.forEach((y, t) => close(y, a.yTD[t], 1e-12)); b.yGAE.forEach((y, t) => close(y, b.G[t], 1e-12));
  close(a.G[0], 0.9 ** 2 * 1 + 0.9 ** 4 * 2, 1e-12); close(a.delta[4], 2 - 1.5, 1e-12);
});
test('L09-P4: entropy와 softmax 해', () => {
  close(M.entropyDiscrete([0.25, 0.25, 0.25, 0.25]), Math.log(4)); close(M.entropyDiscrete([1, 0, 0, 0]), 0);
  close(M.entropyGauss(1), 0.5 * Math.log(2 * Math.PI * Math.E)); assert.ok(M.entropyGauss(0.1) < 0);
  const p = M.softmaxTemp([1, 0], 1); close(p[0], Math.E / (Math.E + 1)); assert.deepEqual(M.softmaxTemp([1, 0.5], 0), [1, 0]);
  const q = M.chol2FromAxes(0, 0, 1, 0.5, 0.3); close(M.gauss2Entropy(q), Math.log(2 * Math.PI * Math.E * 0.5));
});
test('L09-P4: 2D 세 목적함수 gradient (수치 미분), IS 모드 = surrogate2', () => {
  const po = M.chol2FromAxes(0, 0, 1, 1, 0), rw = { x: 1.5, y: 1, sr: 0.7, Rmax: 1, c: 0.2 }, B = M.gauss2Batch(po, rw, 20, 500);
  const p = M.chol2FromAxes(0.15, 0.1, 0.95, 0.9, 0.2), keys = ['mx', 'my', 'u1', 'l21', 'u2'], h = 1e-6;
  const s = M.surrogate2Mode(p, B, 'is', 0.2, 0), s0 = M.surrogate2(p, B); close(s.L, s0.L, 1e-12); s.grad.forEach((g, j) => close(g, s0.grad[j], 1e-9));
  ['simple', 'ppo'].forEach((mode) => { const q = M.surrogate2Mode(p, B, mode, 0.2, 0.05);
    keys.forEach((k, j) => close(q.grad[j], (M.surrogate2Mode({ ...p, [k]: p[k] + h }, B, mode, 0.2, 0.05).obj - M.surrogate2Mode({ ...p, [k]: p[k] - h }, B, mode, 0.2, 0.05).obj) / (2 * h), 1e-5)); });
});

/* ---------- Lecture 10 ---------- */
test('L10: 데이터 수집 비용', () => {
  const c = M.dataCost(100, 10, 5); assert.equal(c.on.col, 100); assert.equal(c.re.col, 10); assert.equal(c.re.ep, 50); close(c.reduction, 0.9);
  close(M.dataCost(10, 3, 1).reduction, 1 - 4 / 10);
});
test('L10: 2-step MDP — 세 weight 모두 쓰면 정확한 ∇J(θ′), θ′ = θ면 모든 조합이 같음', () => {
  const thO = [0.2, -0.3, 0.5], thN = [0.9, 0.4, -0.6], h = 1e-6;
  const ex = M.mdp2GradExact(thN);
  ex.forEach((g, j) => { const a = [...thN], b = [...thN]; a[j] += h; b[j] -= h; close(g, (M.mdp2J(a) - M.mdp2J(b)) / (2 * h), 1e-6); });
  const all = M.mdp2GradOff(thO, thN, { state: true, action: true, future: true }); all.forEach((g, j) => close(g, ex[j], 1e-12));
  const ap = M.mdp2GradOff(thO, thN, { state: false, action: true, future: false }); assert.ok(Math.hypot(...ap.map((g, j) => g - ex[j])) > 1e-3);
  for (const st of [false, true]) for (const ac of [false, true]) for (const fu of [false, true]) { const g = M.mdp2GradOff(thO, thO, { state: st, action: ac, future: fu }), e = M.mdp2GradExact(thO); g.forEach((x, j) => close(x, e[j], 1e-12)); }
});
test('L10: 모바일 로봇 surrogate — 상태 분포 같으면 정확, 다르면 오차 = (pL_new − pL_old)(inL − inR)', () => {
  const old = { pL: 0.5, qL: 0.5, qR: 0.5 };
  const n1 = { pL: 0.5, qL: 0.8, qR: 0.2 }, s1 = M.robotSurrogate(old, n1); close(s1.err, 0, 1e-12); close(s1.Jnew, M.robotV(n1).J);
  const n2 = { pL: 0.9, qL: 0.8, qR: 0.2 }, s2 = M.robotSurrogate(old, n2); close(s2.exact, s2.Jnew, 1e-12); close(s2.err, (0.9 - 0.5) * (s2.inL - s2.inR), 1e-12); close(s2.tv, 0.2);
});

test('L10-2: greedy 혼합, telescoping, PDL 로봇', () => {
  const m = M.mixGreedy([0.3, 0.4, 0.3], [10, 4, 0], 0.5);
  close(m.V, 4.6); m.A.forEach((a, i) => close(a, [5.4, -0.6, -4.6][i])); close(m.expA, 2.7); close(m.Vnew - m.V, m.expA); close(m.pn.reduce((a, b) => a + b, 0), 1);
  for (const g of [1, 0.9, 0.5]) { const t = M.telescope([10, 8, 5, 2, 0], g); close(t.diff, 10); close(t.shifted, -10); }
  const t2 = M.telescope([3, -1, 7, 4, 2], 0.8); close(t2.shifted, -3);
  const r = M.pdlRobot(0.5, 0.5, 0.8, 0.9); close(r.V0, 2.5); close(r.V1, 5); close(r.A0[0], 2.5); close(r.A1[1], -5);
  close(r.direct, 4.7); close(r.pdl, r.direct); close(r.oldDist, 2.5 * 0.6 + 0.5 * 4);
  for (const [p, q] of [[0, 0], [1, 1], [0.3, 0.7], [0.5, 0.5]]) { const x = M.pdlRobot(0.5, 0.5, p, q); close(x.pdl, x.direct, 1e-12); }
});

test('L10-3: 상태 분포 bound, coupling, 하한', () => {
  for (const w of ['cliff', 'lane']) for (const e of [0, 0.02, 0.3]) for (const r of M.distBound(e, 60, w).rows) { assert.ok(r.tv <= r.exact + 1e-12 && r.exact <= r.linear + 1e-12); close(r.p.reduce((a, b) => a + b, 0), 1, 1e-12); }
  for (const r of M.distBound(0.02, 50, 'cliff').rows) close(r.tv, r.exact, 1e-12);
  const P = [0.5, 0.3, 0.2], Q = [0.3, 0.4, 0.3], c = M.couplings(P, Q); close(c.tv, 0.2); close(c.maximal, 0.2); close(c.independent, 0.67);
  for (const md of ['maximal', 'cdf']) { const s = M.couplingSegments(P, Q, md); let dis = 0; const m = [0, 0, 0], n = 20000; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, a = M.couplingAct(s.old, u), b = M.couplingAct(s.nw, u); dis += (a !== b) / n; m[b] += 1 / n; } close(dis, c[md], 1e-3); m.forEach((v, i) => close(v, Q[i], 1e-3)); }
  for (const x of [0, 0.01, 0.05, 0.3, 1]) { const r = M.lowerBound(x); close(r.gain, r.exact, 1e-12); assert.ok(r.lowTight <= r.gain + 1e-12 && r.lowWorst <= r.lowTight + 1e-12); if (x > 0) assert.ok(r.lowWorst < 0); }
  assert.ok(M.lowerBound(0.03).lowTight > 0); close(M.lowerBound(0).gain, 0);
});

test('L10-3: KL·TV, PPO-KL, natural gradient, clip·KL·TRPO', () => {
  for (const [m, s] of [[0, 1], [1, 1], [-3, 0.3], [2, 3]]) { const r = M.klTv(m, s); assert.ok(r.tv <= r.pinsker + 1e-6 && r.tv <= 1 + 1e-6); }
  close(M.klTv(1, 1).kl, 0.5); close(M.klTv(1, 1).tv, 0.38292, 1e-4); close(M.klSample(1, 1, 20000, 1).est, 0.5, 0.03);
  const rows = M.ppoKlRun({ eps: 0.05, K: 30, beta0: 1, alpha: 5, adapt: true, iters: 25 });
  for (let i = 1; i < rows.length; i++) { close(rows[i].next, Math.max(0, rows[i].beta + 5 * (rows[i].kl - 0.05)), 1e-12); if (i > 1) close(rows[i].beta, rows[i - 1].next); }
  for (const K of [1, 100]) for (const b of [0, 20]) for (const a of [0, 30]) for (const r of M.ppoKlRun({ eps: 0.01, K, beta0: b, alpha: a, adapt: true, iters: 25 })) assert.ok(Number.isFinite(r.mu) && r.s > 0 && Number.isFinite(r.J));
  for (const [a, b, p, g] of [[5, 0.5, 0.4, 0.7], [0.2, 8, -1, 2], [3, 3, 1, 1]]) { const r = M.natural2d(a, b, p, g, 0.2); close(r.natKL, 0.2, 1e-12); assert.ok(r.gainNat >= r.gainVanScaled - 1e-12); if (a === b) close(r.gainNat, r.gainVanScaled, 1e-12); else assert.ok(Math.abs(r.slideKL - 0.2) > 1e-3); }
  const h = 1e-6, J = (k, s) => M.lqr1(k, s, 0.01, 0.95).J, g = M.lqr1(-1.5, 0.2, 0.01, 0.95).g; close((J(-1.5 + h, 0.2) - J(-1.5 - h, 0.2)) / (2 * h), g[0], 1e-4); close((J(-1.5, 0.2 + h) - J(-1.5, 0.2 - h)) / (2 * h), g[1], 1e-4);
  const ks = M.lqrKstar(0.95), v = M.lqrPath(-1.6, 0.4, 0.01, 0.95, 25, 'vanilla', 0.04).at(-1), n = M.lqrPath(-1.6, 0.4, 0.01, 0.95, 25, 'natural', 0.02).at(-1); assert.ok(Math.abs(n[0] - ks) < 0.05 && Math.abs(v[0] - ks) > 0.5);
  for (const seed of [1, 7, 42]) for (const N of [20, 100]) { const r = M.cmpRun({ K: 100, lr: 0.05, clip: 0.2, beta: 3, eps: 0.05, N, seed }); for (const m of ['none', 'clip', 'kl']) r[m].forEach((q) => assert.ok(Number.isFinite(q.kl) && Number.isFinite(q.J))); assert.ok(r.trpo.kl > 0.02 && r.trpo.kl < 0.1); }
});

test('L11: mixture posterior, pushforward, log 추정의 bias, Jensen', () => {
  for (const [y, w, m, s] of [[-0.3, 0.5, 1, 0.4], [2.5, 0.05, 1.8, 0.2], [0, 0.95, 0, 1], [-2.5, 0.5, 1.8, 0.2]]) { const r = M.treeMixture(y, w, m, s); close(r.post[0] + r.post[1], 1, 1e-12); close(r.joint[0] + r.joint[1], r.p, 1e-12); }
  close(M.treeMixture(0, 0.5, 1, 0.4).post[0], 0.5, 1e-12); close(M.treeMixture(-0.3, 0.5, 1, 0.4).post[0], 0.977, 1e-3); close(M.treeMixture(0.7, 0.3, 0, 0.5).post[0], 0.3, 1e-12);
  const h = M.treeHitProb(0.5, 1, 0.4, 0.3); assert.ok(h.mixture < h.single);
  const xs = Array.from({ length: 401 }, (_, i) => -8 + i * 0.04), lin = M.pushforward(0, 0.3, 0.3, xs), non = M.pushforward(2, 0.3, 0.3, xs);
  assert.equal(lin.peaks, 1); assert.equal(non.peaks, 2); close(non.p.reduce((a, b) => a + b, 0) * 0.04, 1, 1e-4); xs.forEach((x, i) => close(lin.p[i], M.normPdf(x, 0, Math.sqrt(0.18)), 1e-6));
  let prev = -Infinity; for (const N of [1, 5, 20, 100]) { const r = M.logEstimate(1.5, 0.3, N, 2000, 1); assert.ok(r.bias < 0 && r.bias > prev); prev = r.bias; close(r.pMean, r.pTruth, 0.02); }
  const j = M.jensen(1, 9, 0.5); close(j.logE, Math.log(5)); close(j.Elog, Math.log(9) / 2); for (const w of [0, 0.3, 1]) for (const y of [0.2, 4, 10]) assert.ok(M.jensen(y, 3, w).gap >= -1e-12); close(M.jensen(3, 3, 0.4).gap, 0, 1e-12);
});

test('L11: ELBO + KL = log p(x), gradient, entropy 항, q·θ 번갈아 최적화', () => {
  for (const x of [1, 1.4, 1.9]) for (const [m, s] of [[0, 1], [1.5, 0.1], [-3, 1.5], [3, 0.3]]) { const r = M.armElbo(x, m, s); assert.ok(r.klDirect >= -1e-9 && r.elbo <= r.logp + 1e-9); close(r.elbo + r.klDirect, r.logp, 1e-6); }
  const e = 1e-5, g = M.armElbo(1.4, 0.7, 0.5), E = (m, ls) => M.armElbo(1.4, m, Math.exp(ls)).elbo, l = Math.log(0.5);
  close((E(0.7 + e, l) - E(0.7 - e, l)) / (2 * e), g.gMu, 1e-4); close((E(0.7, l + e) - E(0.7, l - e)) / (2 * e), g.gLs, 1e-4);
  const P = M.armPosterior(1.4); close(P.post.reduce((a, b) => a + b, 0) * 0.01, 1, 1e-6); close(M.armReach(0), 2); close(M.armReach(Math.PI), 0, 1e-12);
  const on = M.armFitQ(1.4, 0.6, 0.8, 1, 300, { lr: 0.04, floor: 0.04 }).at(-1), off = M.armFitQ(1.4, 0.6, 0.8, 0, 300, { lr: 0.04, floor: 0.04 }).at(-1);
  close(on.sd, 0.321, 1e-3); close(on.kl, 0.733, 1e-3); assert.ok(off.sd < 0.07 && off.kl > on.kl);
  const D = [-1.6, -1.3, -1.1, -0.9, -0.6, -0.2, 0.3, 0.7, 0.9, 1.1, 1.4, 1.7]; let th = [-0.2, 0.4], q = D.map(() => 0.5), a = M.altEval(D, th, q, 0.5);
  const bad = M.altEval(D, M.altThetaStep(D, th, q), q, 0.5); assert.ok(bad.L > a.L && bad.logp < a.logp); // 느슨한 bound: ℒ↑인데 log p↓
  for (let i = 0; i < 6; i++) { q = M.altQStep(D, th, q, 0.5, 1); const b = M.altEval(D, th, q, 0.5); close(b.kl, 0, 1e-9); close(b.logp, a.logp, 1e-12); th = M.altThetaStep(D, th, q); a = M.altEval(D, th, q, 0.5); assert.ok(a.L >= b.L - 1e-12 && a.logp >= b.logp - 1e-12 && a.kl >= -1e-12); }
});

test('L12: amortized q, PG vs reparam, VAE 계산 그래프', () => {
  const D = [-2, -1.2, -0.5, 0.3, 0.9, 1.8], h = 1e-5;
  for (const x of [-2, 0.3, 2.5]) { const p = M.lgPosterior(x, 0.5), e = M.lgElbo(x, p.mean, p.sd, 0.5); close(e.elbo, e.logp, 1e-12); for (const [m, s] of [[0, 1], [1, 0.2], [-2, 1.5]]) { const r = M.lgElbo(x, m, s, 0.5); close(r.gap, M.gaussKL(m, s, p.mean, p.sd), 1e-10); close(r.elbo, r.rec - r.klPrior, 1e-12); } }
  const each = M.amortFit(D, 0.5, 'each', 0), sh = M.amortFit(D, 0.5, 'shared', 0), en = M.amortFit(D, 0.5, 'encoder', 100);
  close(each.gap, 0, 1e-12); assert.equal(each.params, 12); assert.equal(sh.params, 2); assert.equal(en.params, 3); close(sh.gap, 2.6, 1e-3); close(en.gap, 0, 1e-3); close(en.phi.w, 0.8, 1e-3);
  const m0 = sh.rows[0].mu, s0 = sh.rows[0].sd, J = (m, s) => D.reduce((a, x) => a + M.lgElbo(x, m, s, 0.5).elbo, 0); for (const [m, s] of [[m0 + 0.05, s0], [m0 - 0.05, s0], [m0, s0 * 1.05], [m0, s0 * 0.95]]) assert.ok(J(m, s) < J(m0, s0)); // 공유 q의 최적성
  for (const n of [3, 60]) for (const K of [0, 7, 100]) assert.ok(Number.isFinite(M.amortFit(Array.from({ length: n }, (_, i) => -3 + (6 * i) / (n - 1)), 0.5, 'encoder', K).elbo));
  for (const [mu, sd] of [[0, 0.5], [1, 0.3], [-2, 1]]) for (const b of [false, true]) { const r = M.gradCompare({ x: 1.5, s: 0.5, mu, sd, M: 1, R: 60000, seed: 3, baseline: b }); close(r.pgS.mean, r.truth, 4 * r.sdPg / Math.sqrt(60000)); close(r.rpS.mean, r.truth, 0.05); close(r.pgS.sd / r.sdPg, 1, 0.05); close(r.rpS.sd / r.sdRp, 1, 0.02); }
  const g = M.gradCompare({ x: 1.5, s: 0.5, mu: 0, sd: 0.5, M: 1, R: 10, seed: 1, baseline: false }); close(g.truth, 6); close(g.sdRp, 2.5); close(g.sdPg, 17.537, 1e-3);
  const o = { x: 1.5, w: 0.8, sd: 0.5, eps: -0.4, a: 1, s: 0.5 }, v = M.vaeGraph(o), L = (k, d) => M.vaeGraph({ ...o, [k]: o[k] + d }).elbo;
  close(v.elbo, -1.764, 1e-3); close(v.dW, (L('w', h) - L('w', -h)) / (2 * h), 1e-6); close(v.dSd, (L('sd', h) - L('sd', -h)) / (2 * h), 1e-6); close(v.dA, (L('a', h) - L('a', -h)) / (2 * h), 1e-6);
  const rng = M.makeRng(9); let s = 0; for (let i = 0; i < 40000; i++) s += M.vaeGraph({ ...o, eps: M.randn(rng) }).elbo / 40000; close(s, v.elboExact, 0.02); assert.ok(v.elboExact <= v.logp);
});

test('L12: KL 항과 prior sampling, conditional VAE, diffusion', () => {
  const r1 = M.vae5Train(1), r0 = M.vae5Train(0), r6 = M.vae5Train(6); assert.ok(r0.hole > 0.2 && r1.hole < 0.02 && r6.hole < 0.01); assert.ok(r0.rmse < r1.rmse && r1.rmse < r6.rmse && r0.kl > r1.kl && r1.kl > r6.kl); assert.ok(r1.elbo > r0.elbo && r1.elbo > r6.elbo);
  const a = M.vae5Eval([-1, -0.5, 0, 0.5, 1], [0.4, 0.4, 0.4, 0.4, 0.4], 1); close(a.agg.reduce((x, y) => x + y, 0) * 0.04, 1, 1e-6);
  const e = 1e-4, mu = [-1, -0.5, 0.1, 0.5, 1], sd = [0.4, 0.3, 0.5, 0.4, 0.4], b = M.vae5Eval(mu, sd, 0.7), up = mu.slice(), dn = mu.slice(); up[1] += e; dn[1] -= e; close((M.vae5Eval(up, sd, 0.7).obj - M.vae5Eval(dn, sd, 0.7).obj) / (2 * e), b.gMu[1] / 5, 1e-3); // decoder가 최적이라 포락선 정리로 일치
  for (const y of [-1.8, -1, 0, 0.3, 1.8]) { const q = M.cvEncode('tree', y); assert.ok(q.elbo <= q.logp + 1e-9 && q.kl >= -1e-9); } close(M.cvEncode('tree', -1).mu, -M.cvEncode('tree', 1).mu, 0.02);
  const op = M.cvEncode('open', 0.3); close(op.kl, 0, 1e-6); close(op.elbo, op.logp, 1e-6); close(M.cvHit('tree'), 0.103, 1e-3); close(M.cvSingle('tree').hit, 0.24, 1e-3);
  const S = M.cvSamples('tree', 40000, 2); close(S.filter((q) => Math.abs(q.y) < 0.3).length / 40000, M.cvHit('tree'), 0.01);
  const d1 = M.diffRun(1, 2000, 1), d10 = M.diffRun(10, 2000, 1), d50 = M.diffRun(50, 4000, 1); assert.equal(d1.hit, 1); assert.ok(d10.hit < 0.01); close(d50.left, 0.5, 0.04); close(Math.sqrt(M.meanVar(d50.end.filter((x) => x > 0)).var), 0.15, 0.03);
  close(M.diffAbar(0), 1); assert.ok(M.diffAbar(1) < 1e-3); close(M.diffDenoise(1.1, 1 - 1e-9), 1.1, 1e-3);
});

test('L12: 경로의 확률, backward·forward message가 전수 나열과 같다', () => {
  for (const w of [M.LANE, { ...M.LANE, k: 0.3, tree: 3, goal: 1 }, { ...M.LANE, k: 0 }, { m: 3, T: 8, tt: 4, tree: 2, move: 0.5, goal: 1, start: 1, k: 1 }]) {
    const e = M.laneTrajs(w), b = M.laneBackward(w, true), g = M.laneMarginal(w); close(e.trajs.reduce((s, x) => s + x.prob, 0), 1, 1e-9); close(b.V[1][w.start + w.m], e.logZ, 1e-9);
    for (let t = 1; t <= w.T; t++) { const p = Array(2 * w.m + 1).fill(0); e.trajs.forEach((x) => { p[x.p[t - 1] + w.m] += x.prob; }); p.forEach((v, i) => close(v, g.P[t][i], 1e-9)); }
    const x = e.trajs[5]; let pr = 1; for (let t = 1; t < w.T; t++) pr *= M.lanePolicy(b.Q[t][x.p[t - 1] + w.m], true)[x.p[t] - x.p[t - 1] + 1]; close(pr, x.prob, 1e-9); // policy의 곱 = 경로 확률
    const hd = M.laneBackward(w, false); close(hd.V[1][w.start + w.m], e.trajs[0].R, 1e-9); for (let t = 1; t <= w.T; t++) hd.V[t].forEach((v, i) => assert.ok(b.V[t][i] >= v - 1e-12));
  }
  const e = M.laneTrajs(M.LANE); assert.equal(e.trajs.length, 517); close(e.trajs[0].prob, 0.0377, 1e-4); close(M.laneBackward(M.LANE, true).V[1][2], 1.279, 1e-3); close(M.laneBackward(M.LANE, false).V[1][2], -2, 1e-12);
  const W = { m: 6, T: 13, tt: 0, tree: 0, move: 0.5, goal: 5, start: 0, k: 1 }, s = M.laneMarginal(W).sd; assert.equal(s.indexOf(Math.max(...s.slice(1))), 7); close(s[1], 0); close(s[7], 1.316, 1e-3);
});

test('L12: soft max, 낙관적 transition, action prior', () => {
  for (const q of [[1, 2, 3], [-5, 5, 0], [1000, 2000, 3000], [0, 0, 0]]) for (const al of [0.02, 0.1, 1, 5]) { const r = M.softValue(q, al); close(r.pi.reduce((a, b) => a + b, 0), 1, 1e-6); assert.ok(r.V >= r.max - 1e-9 && r.V <= r.max + al * Math.log(3) + 1e-9); }
  close(M.softValue([1, 2, 3], 1).V, 3.408, 1e-3); assert.ok(M.softValue([1000, 2000, 3000], 1).naiveOverflow); close(M.softValue([1, 2, 3], 5).V, 7.56, 1e-2);
  for (const p of [0, 0.05, 0.5, 1]) for (const b of [-30, -1, 0]) { const r = M.optimistic(p, 0, b, -2); assert.ok(r.opt >= r.mean - 1e-12); if (p === 0 || p === 1 || b === 0) close(r.opt, r.mean, 1e-12); } close(M.optimistic(0.5, 0, -20, -2).opt, Math.log(0.5), 1e-6);
  for (const w of [0.4, 1, 5, Infinity]) { const r = M.actionPrior([-1, -0.5, -0.8, 0, 0.2], w); close(r.V, r.Vt, 1e-12); r.piPrior.forEach((p, i) => close(p, r.piFold[i], 1e-12)); close(r.piFold.reduce((a, b) => a + b, 0), 1, 1e-12); if (w === Infinity) { r.piFold.forEach((p, i) => close(p, r.piNone[i], 1e-12)); close(r.V0 - r.V, Math.log(5), 1e-12); } }
});

test('L10 (4): setProb, maximal coupling, bound 단계, drift·coupled rollout, trust region', () => {
  for (const P of [[0.6, 0.3, 0.1], [1, 0, 0], [0.2, 0.2, 0.3, 0.3]]) for (const v of [0, 0.25, 0.9, 1]) { const r = M.setProb(P, 1, v); close(r.reduce((a, b) => a + b, 0), 1, 1e-12); close(r[1], v); }
  const d = M.maximalJoint([0.7, 0.3], [0.8, 0.2]); close(d.J[0][0], 0.7); close(d.J[0][1], 0); close(d.J[1][0], 0.1); close(d.J[1][1], 0.2); close(d.disagree, 0.1); close(d.tv, 0.1);
  for (const [P, Q] of [[[0.5, 0.3, 0.2], [0.3, 0.4, 0.3]], [[1, 0, 0], [0, 0.5, 0.5]], [[0.25, 0.25, 0.25, 0.25], [0.1, 0.2, 0.3, 0.4]], [[0.4, 0.6], [0.4, 0.6]]]) {
    for (const r of [M.maximalJoint(P, Q), M.independentJoint(P, Q)]) { r.rows.forEach((x, i) => close(x, P[i], 1e-12)); r.cols.forEach((x, j) => close(x, Q[j], 1e-12)); r.J.flat().forEach((x) => assert.ok(x >= -1e-12)); }
    close(M.maximalJoint(P, Q).disagree, M.tvDistance(P, Q), 1e-12); assert.ok(M.independentJoint(P, Q).disagree >= M.tvDistance(P, Q) - 1e-12);
  }
  close(M.independentJoint([0.4, 0.6], [0.4, 0.6]).disagree, 0.48); close(M.tvDistance([0.6, 0.3, 0.1], [0.3, 0.4, 0.3]), 0.3); close(M.tvDistance([1, 0, 0], [0, 0.5, 0.5]), 1);
  for (const [e, t, D] of [[0.05, 10, 1], [0.1, 30, 0.4], [0, 20, 0.7], [0.2, 50, 0.9], [0.03, 0, 1]]) { const b = M.boundSteps(e, t, D); close(b.D, D, 1e-12); close(b.actual, b.c * D, 1e-12); assert.ok(b.actual <= b.exp + 1e-12 && b.exp <= b.lin + 1e-12); assert.ok(b.pow >= b.bern - 1e-12); }
  const p = M.driftPaths(0.05, 30, 4000, 3); close(p.frac[30], 1 - Math.pow(0.95, 30), 0.03); p.paths.forEach((q) => { if (q.first < 0) assert.ok(q.xs.every((x) => x === 0)); });
  const c = M.coupledRollouts(0.1, 20, 5000, 2); close(c[20].frac, 1 - Math.pow(0.9, 20), 0.025); c.forEach((r) => assert.ok(r.exact <= r.lin + 1e-12));
  const a = M.trustRegion(0.6), u = M.trustRegion(3); close(a.xc, 0.6); close(a.Jc, 1 + 0.72 - 0.324); close(u.xu, 3); close(u.Ju, -3.5); close(M.TR.L(0), M.TR.J(0)); close(M.trustRegion(5).xc, 3); assert.ok(a.Jc > a.J0 && u.Jc < u.J0);
  for (const x of [-0.5, 0.3, 1, 2.5]) assert.ok(M.TR.L(x) - M.TR.C * x * x <= M.TR.J(x) + 1e-12); // L − Cx²는 J의 하한
});

test('L10 (5): Bernoulli 독립 샘플링 vs maximal coupling', () => {
  close(M.bernoulliCouplings(0.5, 0.5).ind, 0.5); close(M.bernoulliCouplings(0.5, 0.5).max, 0); close(M.bernoulliCouplings(0.7, 0.8).ind, 0.38); close(M.bernoulliCouplings(0.7, 0.8).max, 0.1);
  for (const p of [0, 0.2, 0.5, 0.9, 1]) for (const q of [0, 0.3, 0.5, 1]) { const r = M.bernoulliCouplings(p, q); assert.ok(r.ind >= r.max - 1e-12); close(r.max, M.tvDistance([p, 1 - p], [q, 1 - q]), 1e-12); close(r.max, M.maximalJoint([p, 1 - p], [q, 1 - q]).disagree, 1e-12); }
  const s = M.bernoulliPairs(0.7, 0.8, 20000, 4); close(s.indRate, 0.38, 0.015); close(s.shRate, 0.1, 0.01);
  assert.equal(M.bernoulliPairs(0.5, 0.5, 500, 1).shRate, 0);
});

test('L10 (6): objective bound', () => {
  const e = M.expBound([0.5, 0.4, 0.1], [0.45, 0.4, 0.15], [2, 5, 10]); close(e.tv, 0.05); close(e.Ep, 4); close(e.Eq, 4.4); close(e.diff, 0.4); close(e.C, 10); close(e.bound, 1);
  close(M.expBound([0.5, 0.4, 0.1], [0.45, 0.4, 0.15], [2, 5, 200]).diff, 0.05 * 198);
  for (let k = 0; k < 200; k++) { const r = M.makeRng(k), n = 4, raw = () => Array.from({ length: n }, () => r()), nz = (a) => { const s = a.reduce((x, y) => x + y, 0); return a.map((x) => x / s); }; const P = nz(raw()), Q = nz(raw()), F = raw().map((x) => 20 * x - 10), b = M.expBound(P, Q, F); assert.ok(b.Eq >= b.lbTerm - 1e-12 && b.lbTerm >= b.lbC - 1e-12); }
  close(M.normCdf(0), 0.5, 1e-7); close(M.normCdf(1.96), 0.975, 1e-4); close(M.normCdf(-1), 0.158655, 1e-6);
  const s = M.speedTV(0.5, 0.51, 0.05, 10); close(s.eps, 2 * M.normCdf(0.1) - 1, 1e-9); close(s.posDiff, 0.1); assert.ok(s.posTV < s.bound); close(M.speedTV(0.5, 0.51, 0.05, 100).bound, 1);
  close(M.cBound(1, 50, 0, false).signed, 100); close(M.cBound(1, 0, 0.99, true).nonneg, 100, 1e-9);
  const h = M.horizonBound(0.01, 20, 5); close(h.sum, h.closed, 1e-9); close(h.closed, 0.01 * 5 * 20 * 19);
  const d = M.discSums(0.9, 3000); close(d.rows[3000].sumW, 10, 1e-6); close(d.rows[3000].sumTW, 90, 1e-6); close(M.discBound(0.01, 1, 0.9), 0.02 * 90, 1e-9);
  const tr = M.tradeoff(4); close(tr.xl, 0.5); close(tr.Lmax, 0.5); close(tr.xs, 1); close(M.tradeoff(7).xl, 0); close(M.tradeoff(1).xl, 1);
  const rb = M.robotBound(0.55, 0.6); close(rb.dJ, 0.8); close(rb.A, 0.75); close(rb.err, 0.05); close(rb.B, 1); close(rb.L, -0.25);
  for (const p of [0, 0.2, 0.5, 0.7, 1]) for (const q of [0, 0.4, 0.5, 0.9, 1]) { const r = M.robotBound(p, q); assert.ok(r.err <= r.B + 1e-12 && r.dJ >= r.L - 1e-12 && r.L <= 1e-12); close(r.err, Math.abs(10 * (p - 0.5) * (q - 0.5)), 1e-12); }
  const a = M.advIS(0.8, 0.5, [5, -5]); close(a.direct, 3); close(a.is, 3); close(a.ratio[0], 1.6);
});

test('L10 (7): TV 제약 최적화, ε² bound, 두 행동 KL', () => {
  const P = [0.3, 0.4, 0.3], A = [5.4, -0.6, -4.6];
  close(P.reduce((s, p, i) => s + p * A[i], 0), 0, 1e-12);
  const r = M.tvConstrainedOpt(P, A, 0.2); close(r.Q[0], 0.5); close(r.Q[2], 0.1); close(r.Q[1], 0.4); close(r.tv, 0.2); close(r.value, 2);
  const r2 = M.tvConstrainedOpt(P, A, 0.5); close(r2.Q[0], 0.8); close(r2.Q[1], 0.2); close(r2.Q[2], 0); close(r2.value, 3 + 0.2 * 6);
  const r3 = M.tvConstrainedOpt(P, A, 0.7); close(r3.Q[0], 1); close(r3.tvToGreedy, 0); close(r3.value, 5.4);
  for (let k = 0; k <= 70; k++) { const e = k / 100, q = M.tvConstrainedOpt(P, A, e); close(q.Q.reduce((a, b) => a + b, 0), 1, 1e-12); q.Q.forEach((x) => assert.ok(x >= -1e-12)); assert.ok(q.tv <= e + 1e-12);
    for (let j = 0; j < 30; j++) { const rng = M.makeRng(k * 100 + j), d = [rng() - 0.5, rng() - 0.5, rng() - 0.5], m = d.reduce((a, b) => a + b, 0) / 3, D = d.map((x) => x - m), s = M.tvDistance([0, 0, 0], D) || 1, sc = e / s; const X = P.map((p, i) => p + D[i] * sc); if (X.every((x) => x >= 0)) assert.ok(X.reduce((t, x, i) => t + x * A[i], 0) <= q.value + 1e-9); } }
  const b = M.quadBound(0.1, 5, 0.9); close(b.fmax, 1); close(b.B, 4 * 0.9 * 0.01 * 5 / 0.01);
  const tr = M.quadTradeoff(3, 4); close(tr.zero, 0.75); close(tr.xmax, 0.375); close(tr.Lmax, 9 / 16);
  const d = M.binaryDiv(0.7, 0.8); close(d.tv, 0.1); close(d.kpq, 0.7 * Math.log(0.7 / 0.8) + 0.3 * Math.log(0.3 / 0.2)); assert.ok(Math.abs(d.kpq - d.kqp) > 1e-3);
  for (const p of [0.05, 0.3, 0.5, 0.9]) for (const q of [0.01, 0.4, 0.5, 0.99]) { const x = M.binaryDiv(p, q); assert.ok(x.tv <= x.pinPQ + 1e-12 && x.tv <= x.pinQP + 1e-12); }
});
