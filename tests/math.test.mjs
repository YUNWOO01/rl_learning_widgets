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
