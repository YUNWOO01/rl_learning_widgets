/*
 * math-utils.js — 위젯에서 사용하는 순수 계산 함수 모음.
 *
 * 규칙
 *  - DOM에 의존하지 않는다. (Node 테스트에서 그대로 require 가능)
 *  - 모든 위젯의 수식 표시와 시각화는 이 함수들의 반환값 하나만 참조한다.
 *  - 브라우저에서는 window.RLMath, Node에서는 module.exports로 노출된다.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RLMath = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 1e-9;

  /** 부동소수점 오차를 고려한 비교 */
  function nearlyEqual(a, b, eps = EPS) {
    return Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
  }

  /** 유한한 숫자인지 확인 (NaN, ±Infinity 제외) */
  function isFiniteNumber(x) {
    return typeof x === 'number' && Number.isFinite(x);
  }

  function clamp(x, lo, hi) {
    return Math.min(hi, Math.max(lo, x));
  }

  /* ------------------------------------------------------------------
   * Widget 01 — Bellman Optimality: max operator
   *   Q(a) = r(a) + γ · V(s'_a)        (deterministic transition 가정)
   *   V(s) ← max_a Q(a),  greedy action = argmax_a Q(a)
   * ------------------------------------------------------------------ */

  /**
   * @param {{name:string, reward:number, nextValue:number}[]} actions
   * @param {number} gamma
   * @returns {{q:{name:string,value:number}[], max:number, argmax:string[], isTie:boolean}}
   */
  function bellmanMaxBackup(actions, gamma) {
    const q = actions.map((a) => ({ name: a.name, value: a.reward + gamma * a.nextValue }));
    const max = Math.max(...q.map((e) => e.value));
    const argmax = q.filter((e) => nearlyEqual(e.value, max)).map((e) => e.name);
    return { q, max, argmax, isTie: argmax.length > 1 };
  }

  /* ------------------------------------------------------------------
   * Widget 02 — Bellman Expectation
   *   E[V(s')] = Σ_{s'} P(s'|s,a) V(s')
   *   Q(s,a)   = r + γ E[V(s')]
   * ------------------------------------------------------------------ */

  function expectation(probs, values) {
    if (probs.length !== values.length) throw new Error('length mismatch');
    const terms = probs.map((p, i) => p * values[i]);
    return { terms, value: terms.reduce((s, t) => s + t, 0) };
  }

  function qFromExpectation(reward, gamma, probs, values) {
    const e = expectation(probs, values);
    return { ...e, expected: e.value, q: reward + gamma * e.value };
  }

  /**
   * i번째 확률을 newValue로 바꾸고, 나머지 확률을 기존 비율대로 재조정하여
   * 합이 정확히 1이 되도록 한다. 나머지가 모두 0이면 남은 질량을 균등 분배한다.
   * 마지막 원소에서 반올림 오차를 흡수하여 Σp = 1 을 보장한다.
   */
  function setProbability(probs, index, newValue, decimals = 4) {
    const n = probs.length;
    const p = clamp(newValue, 0, 1);
    const rest = 1 - p;
    const others = probs.map((v, i) => (i === index ? 0 : Math.max(0, v)));
    const otherSum = others.reduce((s, v) => s + v, 0);
    const scale = 10 ** decimals;
    const round = (v) => Math.round(v * scale) / scale;

    const out = new Array(n);
    out[index] = round(p);
    const otherIdx = [];
    for (let i = 0; i < n; i++) if (i !== index) otherIdx.push(i);
    otherIdx.forEach((i) => {
      out[i] = otherSum > EPS ? round((others[i] / otherSum) * rest) : round(rest / otherIdx.length);
    });
    // 반올림 오차 흡수: 0이 아닌 마지막 "다른" 원소에 보정 (음수가 되지 않게)
    let diff = round(1 - out.reduce((s, v) => s + v, 0));
    for (let k = otherIdx.length - 1; k >= 0 && Math.abs(diff) > EPS; k--) {
      const i = otherIdx[k];
      const adjusted = round(out[i] + diff);
      if (adjusted >= 0) { out[i] = adjusted; diff = 0; }
    }
    return out;
  }

  /* ------------------------------------------------------------------
   * Widget 03 — Discount factor and convergence
   *   V_{k+1} = r + γ V_k   (자기 자신으로 돌아오는 단일 state 가정)
   *   γ < 1  : fixed point V∞ = r / (1-γ),  V_k = V∞ + γ^k (V_0 - V∞)
   *   γ = 1  : V_k = V_0 + k r  (r ≠ 0 이면 발산, r = 0 이면 V_0 유지)
   * ------------------------------------------------------------------ */

  function discountIterate(r, gamma, v0, K) {
    const values = [v0];
    for (let k = 0; k < K; k++) values.push(r + gamma * values[k]);
    return values;
  }

  /** 이론적 극한. 정의되지 않으면 null */
  function discountFixedPoint(r, gamma) {
    if (gamma >= 1 - EPS) return null;
    return r / (1 - gamma);
  }

  function discountClosedForm(r, gamma, v0, k) {
    const fp = discountFixedPoint(r, gamma);
    if (fp === null) return v0 + k * r;
    return fp + gamma ** k * (v0 - fp);
  }

  /**
   * |V_k - V∞| ≤ eps 가 되는 최소 k (γ<1). 이미 만족하면 0, 정의 불가면 null.
   */
  function iterationsToTolerance(r, gamma, v0, eps) {
    const fp = discountFixedPoint(r, gamma);
    if (fp === null) return null;
    const e0 = Math.abs(v0 - fp);
    if (e0 <= eps) return 0;
    if (gamma <= EPS) return 1;
    return Math.ceil(Math.log(eps / e0) / Math.log(gamma));
  }

  /** 수렴/발산 상태 분류 (γ ∈ [0,1] 범위 가정) */
  function classifyDiscount(r, gamma) {
    if (gamma < 1 - EPS) return 'converges';
    if (Math.abs(r) <= EPS) return 'constant';
    return 'diverges';
  }

  /* ------------------------------------------------------------------
   * Widget 04 — Bootstrapping on a 1-D chain (fixed deterministic policy: →)
   *   states s_0 … s_{N-1}, terminal G = s_N,  V(G) = 0 고정
   *   r(s_i → s_{i+1}) = 1 if s_{i+1} = G else 0
   *   synchronous update: V_{k+1}(s_i) = r_i + γ V_k(s_{i+1})
   * ------------------------------------------------------------------ */

  function chainRewards(n, goalReward = 1) {
    // rewards[i] = s_i에서 오른쪽으로 이동할 때 받는 reward
    return Array.from({ length: n }, (_, i) => (i === n - 1 ? goalReward : 0));
  }

  /**
   * @returns {number[][]} history[k] = 길이 n+1 배열 (마지막 원소는 terminal G, 항상 0)
   */
  function chainHistory(n, gamma, K, goalReward = 1) {
    const rewards = chainRewards(n, goalReward);
    const history = [new Array(n + 1).fill(0)];
    for (let k = 0; k < K; k++) {
      const prev = history[k];
      const next = new Array(n + 1).fill(0);
      for (let i = 0; i < n; i++) next[i] = rewards[i] + gamma * prev[i + 1];
      next[n] = 0; // terminal
      history.push(next);
    }
    return history;
  }

  /** 고정 policy의 참값 V^π(s_i) = γ^{d-1}·R, d = N - i (goal까지 거리) */
  function chainTrueValue(n, gamma, goalReward = 1) {
    const v = Array.from({ length: n }, (_, i) => goalReward * gamma ** (n - 1 - i));
    v.push(0);
    return v;
  }

  /* ------------------------------------------------------------------
   * max / argmax (일반)
   * ------------------------------------------------------------------ */

  /** @returns {{max:number, argmax:number[]}} argmax는 동률인 모든 index */
  function maxArgmax(values) {
    const max = Math.max(...values);
    const argmax = [];
    values.forEach((v, i) => { if (nearlyEqual(v, max)) argmax.push(i); });
    return { max, argmax };
  }

  /** f(x) = −(x − a)² + b,  max = b,  argmax = a */
  function quadratic(a, b, x) {
    return -((x - a) ** 2) + b;
  }

  /* ------------------------------------------------------------------
   * GridWorld value iteration (deterministic)
   *   Q_k(s,a)   = r(s,a) + γ V_k(s')
   *   V_{k+1}(s) = max_a Q_k(s,a)         (synchronous)
   *   π_k(s)     = argmax_a Q_k(s,a)
   *   - goal은 terminal: V(goal) = 0 고정, action 없음
   *   - goal에 진입하는 transition만 reward +1
   *   - 경계 밖 이동은 제자리 (reward 0)
   * ------------------------------------------------------------------ */

  const GRID_ACTIONS = [
    { name: 'Up', dr: -1, dc: 0, arrow: '↑' },
    { name: 'Down', dr: 1, dc: 0, arrow: '↓' },
    { name: 'Left', dr: 0, dc: -1, arrow: '←' },
    { name: 'Right', dr: 0, dc: 1, arrow: '→' },
  ];

  function makeGrid(rows, cols, goal, goalReward = 1) {
    const n = rows * cols;
    const goalIdx = goal ? goal[0] * cols + goal[1] : n - 1; // 기본: 오른쪽 아래
    const next = [], reward = [];
    for (let s = 0; s < n; s++) {
      const r = Math.floor(s / cols), c = s % cols;
      next.push(GRID_ACTIONS.map((a) => {
        const nr = r + a.dr, nc = c + a.dc;
        return nr < 0 || nr >= rows || nc < 0 || nc >= cols ? s : nr * cols + nc;
      }));
      reward.push(next[s].map((sp) => (s !== goalIdx && sp === goalIdx ? goalReward : 0)));
    }
    return { rows, cols, n, goal: goalIdx, next, reward, actions: GRID_ACTIONS };
  }

  /** V가 주어졌을 때 모든 state의 Q(s,·). terminal은 null */
  function gridQ(grid, V, gamma) {
    return V.map((_, s) => (s === grid.goal ? null : grid.next[s].map((sp, a) => grid.reward[s][a] + gamma * V[sp])));
  }

  /** @returns {{V:number[][], Q:(number[]|null)[][], policy:(number[]|null)[][], delta:number[]}}
   *  V[k]: k번째 iteration의 value, Q[k]/policy[k]: V[k]로 계산한 Q_k와 greedy action들,
   *  delta[k] = max_s |V[k] − V[k−1]| (delta[0] = null) */
  function gridValueIteration(grid, gamma, K) {
    const V = [new Array(grid.n).fill(0)], Q = [], policy = [], delta = [null];
    for (let k = 0; k <= K; k++) {
      const q = gridQ(grid, V[k], gamma);
      Q.push(q);
      policy.push(q.map((row) => (row === null ? null : maxArgmax(row).argmax)));
      if (k === K) break;
      const nextV = q.map((row) => (row === null ? 0 : Math.max(...row)));
      delta.push(Math.max(...nextV.map((v, s) => Math.abs(v - V[k][s]))));
      V.push(nextV);
    }
    return { V, Q, policy, delta };
  }

  /* ------------------------------------------------------------------
   * Curse of dimensionality: |S| = m^d 를 log10으로 다룬다 (overflow 방지)
   * ------------------------------------------------------------------ */

  function stateSpaceLog10(m, d) {
    return d * Math.log10(m);
  }

  /** log10 값 → { mantissa, exponent } (mantissa ∈ [1,10)) */
  function sciFromLog10(l) {
    let exponent = Math.floor(l + 1e-12);
    let mantissa = 10 ** (l - exponent);
    if (mantissa >= 9.995) { mantissa = Math.max(1, mantissa / 10); exponent += 1; } // 표시 반올림으로 "10.00 × 10^k"가 되는 것 방지
    return { mantissa, exponent };
  }

  /** 정확한 정수(BigInt) — 자릿수가 maxDigits 이하일 때만, 아니면 null */
  function exactPow(m, d, maxDigits = 40) {
    if (stateSpaceLog10(m, d) >= maxDigits) return null;
    return BigInt(m) ** BigInt(d);
  }

  /* ------------------------------------------------------------------
   * Function approximation: 최소제곱 선형 회귀 V(s) = w s + b
   * ------------------------------------------------------------------ */

  function linearRegression(xs, ys) {
    const n = xs.length;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
    const w = sxx > EPS ? sxy / sxx : 0;
    const b = my - w * mx;
    const pred = xs.map((x) => w * x + b);
    const mse = pred.reduce((s, p, i) => s + (p - ys[i]) ** 2, 0) / n;
    return { w, b, pred, mse };
  }

  /* ------------------------------------------------------------------
   * Bellman target regression: L(θ) = ½(θ − y)²
   * ------------------------------------------------------------------ */

  function regressionLoss(theta, y) { return 0.5 * (theta - y) ** 2; }

  /** θ_0 … θ_steps (gradient descent, target y 고정) */
  function gradientDescentPath(theta0, y, alpha, steps) {
    const path = [theta0];
    for (let t = 0; t < steps; t++) path.push(path[t] - alpha * (path[t] - y));
    return path;
  }

  /** 문자열 포매팅: NaN/Infinity를 안전하게 표시 */
  function fmt(x, digits = 2) {
    if (x === null || x === undefined) return '—';
    if (Number.isNaN(x)) return 'NaN';
    if (x === Infinity) return '∞';
    if (x === -Infinity) return '−∞';
    let s = Number(x).toFixed(digits);
    if (/^-0\.?0*$/.test(s)) s = s.slice(1); // "-0.00" → "0.00"
    return s.replace('-', '−');
  }

  return {
    EPS, nearlyEqual, isFiniteNumber, clamp, fmt,
    bellmanMaxBackup,
    expectation, qFromExpectation, setProbability,
    discountIterate, discountFixedPoint, discountClosedForm, iterationsToTolerance, classifyDiscount,
    chainRewards, chainHistory, chainTrueValue,
    maxArgmax, quadratic,
    GRID_ACTIONS, makeGrid, gridQ, gridValueIteration,
    stateSpaceLog10, sciFromLog10, exactPow,
    linearRegression, regressionLoss, gradientDescentPath,
  };
});
