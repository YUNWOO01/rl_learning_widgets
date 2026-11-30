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
