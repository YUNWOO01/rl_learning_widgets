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

  /* ------------------------------------------------------------------
   * Shared parameters: V_θ(s) = θ s  vs  tabular V[s]
   *   exact fit:  θ_new = y / s_i
   *   GD:         θ_new = θ − α (θ s_i − y) s_i       (L = ½(θ s_i − y)²)
   *   tabular GD: V_i ← V_i − α (V_i − y)              (L = ½(V_i − y)²)
   * ------------------------------------------------------------------ */

  function fitSharedTheta(theta, s, y, method, alpha) {
    if (method === 'exact') return s !== 0 ? y / s : theta; // s = 0이면 θ로 맞출 수 없음
    return theta - alpha * (theta * s - y) * s;
  }

  function fitTabular(values, i, y, method, alpha) {
    const out = values.slice();
    out[i] = method === 'exact' ? y : values[i] - alpha * (values[i] - y);
    return out;
  }

  /* ------------------------------------------------------------------
   * Exact vs approximate Bellman update (single state, r = reward)
   *   exact:        V_{k+1} = r + γ V_k
   *   none:         ε_k = 0
   *   constant:     ε_k = ε
   *   alternating:  ε_k = (−1)^k ε
   *   proportional: ε_k = ε Ṽ_k   ⇒ Ṽ_{k+1} = r + (γ + ε) Ṽ_k
   * ------------------------------------------------------------------ */

  function approxError(mode, eps, k, v) {
    if (mode === 'constant') return eps;
    if (mode === 'alternating') return (k % 2 === 0 ? 1 : -1) * eps;
    if (mode === 'proportional') return eps * v;
    return 0;
  }

  function approxBellmanPath(mode, r, gamma, eps, v0, K) {
    const out = [v0];
    for (let k = 0; k < K; k++) out.push(r + gamma * out[k] + approxError(mode, eps, k, out[k]));
    return out;
  }

  /**
   * 이론적 분석 (r > 0, 0 ≤ γ < 1, ε ≥ 0 가정)
   * @returns {{status:string, fp:number|null, low?:number, high?:number, width?:number, c:number, bias:number|null}}
   *   status: 'convergent' | 'biased' | 'oscillating' | 'linear' | 'divergent'
   */
  function approxBellmanAnalysis(mode, r, gamma, eps) {
    const exactFp = r / (1 - gamma);
    const zero = Math.abs(eps) <= EPS;
    if (mode === 'none' || zero) return { status: 'convergent', fp: exactFp, c: gamma, bias: 0 };
    if (mode === 'constant') {
      const fp = (r + eps) / (1 - gamma);
      return { status: 'biased', fp, c: gamma, bias: fp - exactFp };
    }
    if (mode === 'alternating') {
      // 짝수 k → low, 홀수 k → high 로 수렴하는 2-cycle
      const half = eps / (1 + gamma);
      return { status: 'oscillating', fp: null, low: exactFp - half, high: exactFp + half, width: 2 * half, c: gamma, bias: null };
    }
    const c = gamma + eps; // proportional
    if (c < 1 - EPS) { const fp = r / (1 - c); return { status: 'biased', fp, c, bias: fp - exactFp }; }
    if (Math.abs(c - 1) <= EPS) return { status: 'linear', fp: null, c, bias: null };
    return { status: 'divergent', fp: null, c, bias: null };
  }

  /* ------------------------------------------------------------------
   * Q-network: argmax with explicit tie-breaking (첫 번째 index, np.argmax와 같은 규칙)
   * ------------------------------------------------------------------ */

  function greedyFromQ(q) {
    const { max, argmax } = maxArgmax(q);
    return { max, candidates: argmax, chosen: argmax[0] };
  }

  /* ------------------------------------------------------------------
   * Seeded RNG (mulberry32) — 확률적 실험의 재현성
   * ------------------------------------------------------------------ */

  function makeRng(seed) {
    let a = (Math.floor(Number(seed)) >>> 0) || 0x9e3779b9;
    return function rng() {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** 확률 벡터에서 index 하나를 뽑는다 */
  function sampleIndex(probs, rng) {
    const u = rng();
    let acc = 0;
    for (let i = 0; i < probs.length; i++) { acc += probs[i]; if (u < acc) return i; }
    for (let i = probs.length - 1; i >= 0; i--) if (probs[i] > 0) return i; // 반올림 오차 대비
    return probs.length - 1;
  }

  /* ------------------------------------------------------------------
   * Exploration policies
   *   greedy: argmax (동률이면 첫 번째 index)
   *   ε-greedy 'exclude' (강의 방식): greedy 1−ε, 나머지 각 ε/(|A|−1)
   *   ε-greedy 'include' (흔한 구현):  greedy 1−ε+ε/|A|, 나머지 각 ε/|A|
   *   Boltzmann: p_i = exp((Q_i − max Q)/T) / Σ_j exp((Q_j − max Q)/T)
   * ------------------------------------------------------------------ */

  function greedyProbs(q) {
    const g = maxArgmax(q).argmax[0];
    return q.map((_, i) => (i === g ? 1 : 0));
  }

  function epsGreedyProbs(q, eps, mode) {
    const n = q.length, g = maxArgmax(q).argmax[0];
    if (n === 1) return [1];
    if (mode === 'include') return q.map((_, i) => (i === g ? 1 - eps + eps / n : eps / n));
    return q.map((_, i) => (i === g ? 1 - eps : eps / (n - 1)));
  }

  function softmaxProbs(q, T) {
    const m = Math.max(...q);
    const e = q.map((v) => Math.exp((v - m) / T)); // 최댓값 항은 exp(0) = 1 → overflow 없음
    const z = e.reduce((s, v) => s + v, 0);
    return e.map((v) => v / z);
  }

  /** ε-greedy 한 번 선택: { action, explored } */
  function epsGreedyAct(q, eps, mode, rng) {
    const g = maxArgmax(q).argmax[0];
    const probs = epsGreedyProbs(q, eps, mode);
    const a = sampleIndex(probs, rng);
    return { action: a, explored: a !== g };
  }

  /* ------------------------------------------------------------------
   * Q-learning (Watkins) / TD update
   *   y = r + γ (1 − done) max_a' Q(s',a'),  δ = y − Q,  Q_new = Q + α δ
   * ------------------------------------------------------------------ */

  function bellmanTarget(r, gamma, maxNextQ, done) {
    return r + gamma * (done ? 0 : 1) * maxNextQ;
  }

  function tdUpdate(q, r, gamma, maxNextQ, alpha, done) {
    const y = bellmanTarget(r, gamma, maxNextQ, done);
    const delta = y - q;
    return { y, delta, qNew: q + alpha * delta };
  }

  /** 1-step 환경의 MSE와 greedy policy 성능 (동률이면 첫 action) */
  function bellmanErrorPerformance(qPred, qTrue) {
    const mse = 0.5 * qPred.reduce((s, v, i) => s + (v - qTrue[i]) ** 2, 0);
    const chosen = maxArgmax(qPred).argmax[0];
    const optimal = Math.max(...qTrue);
    return { mse, chosen, ret: qTrue[chosen], optimal, gap: optimal - qTrue[chosen] };
  }

  /* ------------------------------------------------------------------
   * Long-horizon exploration: 특정 action sequence를 균등 랜덤으로 맞출 확률
   *   P = (1/N)^H,  E[trials] = N^H,  P(≥1 success in M) = 1 − (1 − P)^M
   * ------------------------------------------------------------------ */

  function sequenceProbLog10(N, H) { return -H * Math.log10(N); }

  /** 1 − (1 − p)^M 를 p가 매우 작아도 정확하게 계산 */
  function atLeastOneSuccess(p, M) {
    if (p >= 1) return 1;
    if (p <= 0 || M <= 0) return 0;
    return -Math.expm1(M * Math.log1p(-p));
  }

  /** 한 번의 시도: 맞춘 길이(앞에서부터)와 성공 여부. 틀리는 순간 종료 */
  function randomSequenceTrial(target, N, rng) {
    for (let h = 0; h < target.length; h++) {
      const a = Math.floor(rng() * N);
      if (a !== target[h]) return { success: false, matched: h, wrong: a };
    }
    return { success: true, matched: target.length, wrong: null };
  }

  /* ------------------------------------------------------------------
   * Replay buffer: 고정 용량 FIFO + 비복원 uniform mini-batch sampling
   * ------------------------------------------------------------------ */

  function createReplayBuffer(capacity) {
    return { capacity, items: [], evicted: [] };
  }

  /** 새 transition 추가, 가득 차 있으면 가장 오래된 것 제거. 제거된 것 반환 */
  function replayPush(buf, tr) {
    buf.items.push(tr);
    const removed = [];
    while (buf.items.length > buf.capacity) removed.push(buf.items.shift());
    buf.evicted.push(...removed);
    return removed;
  }

  /** 용량 변경: 줄이면 가장 최근 transition을 남긴다 */
  function replaySetCapacity(buf, capacity) {
    buf.capacity = capacity;
    const removed = [];
    while (buf.items.length > capacity) removed.push(buf.items.shift());
    buf.evicted.push(...removed);
    return removed;
  }

  /** 비복원 uniform sampling (partial Fisher–Yates). 저장된 수보다 많으면 저장된 수만큼 */
  function replaySample(buf, B, rng) {
    const idx = buf.items.map((_, i) => i);
    const k = Math.min(B, idx.length);
    for (let i = 0; i < k; i++) {
      const j = i + Math.floor(rng() * (idx.length - i));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    return idx.slice(0, k).map((i) => buf.items[i]);
  }

  /* ------------------------------------------------------------------
   * Lecture 8 — Target network, DQN
   * ------------------------------------------------------------------ */

  /**
   * L08 W1: 단일 state self-loop(reward r)에서 Q를 파라미터 하나로 학습.
   * targetEvery 번의 gradient step마다 Bellman target y = r + γQ를 다시 계산한다.
   *   targetEvery = 1  → online Q-learning (매 step target이 바뀜, moving target)
   *   targetEvery = M  → fitted Q-iteration (M step 동안 target 고정, regression)
   * @returns {{q:number[], y:number[], recompute:boolean[]}}
   *   q[i]: i번째 gradient step 후의 Q (q[0] = q0)
   *   y[i]: (i+1)번째 gradient step에서 사용한 target, recompute[i]: 그 직전에 target을 새로 계산했는지
   */
  function fittedScalarRun(r, gamma, alpha, q0, steps, targetEvery) {
    const M = Math.max(1, Math.floor(targetEvery));
    const q = [q0], y = [], recompute = [];
    let target = r + gamma * q0;
    for (let i = 0; i < steps; i++) {
      const fresh = i === 0 || i % M === 0;
      if (fresh) target = r + gamma * q[i];
      y.push(target); recompute.push(fresh);
      q.push(q[i] - alpha * (q[i] - target));
    }
    return { q, y, recompute };
  }

  /**
   * L08 W2: Online Q와 target network Q를 분리한 스칼라 시뮬레이션.
   *   y_t = r + γ Q_target(t),  Q(t+1) = Q(t) + α(y_t − Q(t)),  (t+1)이 N의 배수면 Q_target ← Q
   * @returns {{q:number[], qt:number[], y:number[], copies:number[]}}
   *   index t = t번의 training step 후. y[t]는 다음(t+1번째) step에서 쓰일 Bellman target.
   */
  function targetNetworkRun(r, gamma, alpha, N, T, q0 = 0, qt0 = 0) {
    const n = Math.max(1, Math.floor(N));
    const q = [q0], qt = [qt0], y = [r + gamma * qt0], copies = [];
    for (let t = 0; t < T; t++) {
      const qNext = q[t] + alpha * (y[t] - q[t]);
      const copy = (t + 1) % n === 0;
      q.push(qNext);
      qt.push(copy ? qNext : qt[t]);
      if (copy) copies.push(t + 1);
      y.push(r + gamma * qt[t + 1]);
    }
    return { q, qt, y, copies };
  }

  /**
   * L08 W3: S1 → S2 → … → Goal 결정론적 chain (state마다 action 하나).
   * rewards[i]: state i에서 다음으로 이동할 때의 reward. 마지막 state 다음은 terminal(Goal, value 0).
   */
  function chainTargets(rewards, gamma, targetQ) {
    return rewards.map((r, i) => r + (i + 1 < rewards.length ? gamma * targetQ[i + 1] : 0));
  }
  /** 고정된 target network에 대해 regression을 끝까지 수행(tabular라 정확히 target과 같아짐) */
  function chainRegress(state, rewards, gamma) {
    return { online: chainTargets(rewards, gamma, state.target), target: state.target.slice() };
  }
  /** target network 복사 φ ← θ */
  function chainCopy(state) {
    return { online: state.online.slice(), target: state.online.slice() };
  }

  /**
   * L08 W5: Generalized DQN loop의 위치 계산.
   * 한 iteration = transition 수집 1회 + gradient update K회. N iteration마다 target 복사.
   * @param {number} iters 지금까지 끝난 iteration 수
   */
  function dqnLoopPosition(iters, K, N) {
    const k = Math.max(1, Math.floor(K)), n = Math.max(1, Math.floor(N)), it = Math.max(0, Math.floor(iters));
    const copies = Math.floor(it / n);
    return {
      iters: it, grads: it * k, copies,
      inCycle: it - copies * n,            // 현재 사이클에서 끝난 iteration 수 (0 … N−1)
      untilCopy: n - (it - copies * n),     // 다음 복사까지 남은 iteration
      gradsPerCopy: k * n,
      nextCopyAtGrad: (copies + 1) * k * n, // 다음 복사 직전까지의 누적 gradient update 수
    };
  }

  /* --- Lecture 8 · Chapter 5: target network alternatives (hard vs soft update) --- */

  /** 설명용 가상 online 파라미터 궤적 θ_k (실제 학습 결과 아님): 천천히 수렴 + 작은 진동 */
  function synthTheta(k) {
    return 5 * (1 - Math.pow(0.97, k)) + 0.6 * Math.sin(0.25 * k);
  }

  /**
   * Hard update: step t에서 online이 θ_t로 바뀐 뒤, t가 N의 배수면 θ̄ ← θ_t.
   * @param {number[]} theta θ_0 … θ_T
   * @returns {{bar:number[], src:number[], lag:number[]}} src[t]: θ̄_t가 복사해 온 online의 step, lag[t] = t − src[t]
   */
  function hardTargetRun(theta, N) {
    const n = Math.max(1, Math.floor(N));
    const bar = [theta[0]], src = [0], lag = [0];
    for (let t = 1; t < theta.length; t++) {
      if (t % n === 0) { bar.push(theta[t]); src.push(t); }
      else { bar.push(bar[t - 1]); src.push(src[t - 1]); }
      lag.push(t - src[t]);
    }
    return { bar, src, lag };
  }

  /** Soft update (강의 정의): θ̄_t = τ θ̄_{t−1} + (1−τ) θ_t, θ̄_0 = bar0 */
  function softTargetRun(theta, tau, bar0 = theta[0]) {
    const bar = [bar0];
    for (let t = 1; t < theta.length; t++) bar.push(tau * bar[t - 1] + (1 - tau) * theta[t]);
    return bar;
  }

  /**
   * Polyak averaging 펼친 형태의 가중치: θ̄_t = τ^t θ̄_0 + (1−τ) Σ_{k=1..t} τ^{t−k} θ_k
   * @returns {{w0:number, w:number[]}} w[k−1] = θ_k의 가중치 (k = 1 … t)
   */
  function polyakWeights(t, tau) {
    const w = [];
    for (let k = 1; k <= t; k++) w.push((1 - tau) * Math.pow(tau, t - k));
    return { w0: Math.pow(tau, t), w };
  }

  /** 초기 target 파라미터의 잔존 가중치 τ^t (큰 t에서도 안정적으로 exp(t·ln τ)) */
  function polyakResidual(tau, t) {
    return t === 0 ? 1 : Math.exp(t * Math.log(tau));
  }

  /* --- Lecture 8 · Chapter 6–7: efficiency, processes, value propagation --- */

  /**
   * UTD(update-to-data) 계산. 수집과 학습을 같은 시간 축에서 순차로 본다고 가정.
   * @param {number} hz 환경 transition 수집 주기(Hz)  @param {number} msPerUpdate gradient update 1회 시간(ms)
   * @param {number} utd 목표 UTD  @param {number} B mini-batch 크기  @param {number} seconds 관찰 시간(s)
   */
  function utdStats(hz, msPerUpdate, utd, B, seconds) {
    const intervalMs = 1000 / hz;
    const trainMs = utd * msPerUpdate;
    const maxUtd = Math.floor(intervalMs / msPerUpdate + 1e-9);
    const transitions = Math.floor(hz * seconds + 1e-9);
    const updates = utd * transitions;
    return { intervalMs, trainMs, maxUtd, feasible: trainMs <= intervalMs + 1e-9, transitions, updates, samples: updates * B, overrunMs: Math.max(0, trainMs - intervalMs) };
  }

  /**
   * n-step Bellman target (한 trajectory 위에서).
   * rewards[j]: j번째 transition의 reward (j = 0 … T−1), 마지막 transition 뒤 terminal.
   * qmax[j]: state j에서의 max_a Q_target(s_j, a) (j = 0 … T−1; terminal은 0)
   * y_t = Σ_{k=0}^{m−1} γ^k r_{t+k} + [t+n < T] γ^n qmax[t+n],  m = min(n, T − t)
   */
  function nStepTarget(rewards, qmax, t, n, gamma) {
    const T = rewards.length, m = Math.min(n, T - t);
    let ret = 0;
    const terms = [];
    for (let k = 0; k < m; k++) { const v = Math.pow(gamma, k) * rewards[t + k]; ret += v; terms.push({ k, r: rewards[t + k], v }); }
    const boot = t + n < T ? { state: t + n, q: qmax[t + n], v: Math.pow(gamma, n) * qmax[t + n] } : null;
    return { y: ret + (boot ? boot.v : 0), ret, terms, boot, terminal: !boot };
  }

  /**
   * 1차원 chain (state 0 … L−1, 오른쪽 이동만, 마지막 state에서 Goal 도달 시 reward 1, Goal terminal).
   * target network Q로 계산한 n-step Bellman target.
   */
  function chainNStepTargets(L, gamma, n, targetQ) {
    const rewards = Array.from({ length: L }, (_, j) => (j === L - 1 ? 1 : 0));
    return rewards.map((_, i) => nStepTarget(rewards, targetQ, i, n, gamma).y);
  }

  /**
   * K, N, n, B, H 관계 (이상적인 chain, exact regression 가정)
   * intervals = ceil(H/n): 시작 state까지 양수 target이 닿는 데 필요한 학습 구간(= target 고정 구간) 수
   */
  function dqnKnnStats(K, N, n, B, H) {
    const intervals = Math.ceil(H / n);
    return { perCopyTransitions: N, perCopyUpdates: K * N, perCopySamples: K * N * B, intervals, minCopiesBefore: intervals - 1, envSteps: intervals * N };
  }

  /** 선형 Q(s) = w·φ(s)에서 한 state에 대한 SGD 1회: w ← w + α(y − w·φ)φ  (공유 파라미터 예시) */
  function linearSgdStep(w, phi, y, alpha) {
    const q = w.reduce((a, wi, i) => a + wi * phi[i], 0);
    return w.map((wi, i) => wi + alpha * (y - q) * phi[i]);
  }
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

  /* ------------------------------------------------------------------
   * Lecture 8 — Overestimation bias & Double DQN
   * ------------------------------------------------------------------ */

  /** G = Σ_t γ^t r_t */
  function discountedReturn(rewards, gamma) {
    return rewards.reduce((s, r, t) => s + gamma ** t * r, 0);
  }

  /**
   * m개 action의 참값이 모두 mu이고, 각 추정이 독립적으로 +d 또는 −d (확률 ½씩)일 때
   * 2^m 경우를 모두 열거해 E[max]를 정확히 계산한다. (m ≤ 16)
   * closed form: E[max] = mu + d(1 − 2^(1−m))
   */
  function expectationOfMaxPM(mu, d, m) {
    const n = 2 ** m;
    let sum = 0, allMinus = 0;
    for (let mask = 0; mask < n; mask++) {
      // bit = 1 → +d, 0 → −d
      const mx = mask === 0 ? mu - d : mu + d;
      if (mask === 0) allMinus += 1;
      sum += mx;
    }
    return { mean: sum / n, cases: n, allMinus, closedForm: mu + d * (1 - 2 ** (1 - m)) };
  }

  /** 예측 Q = 참값 + 오차. maximization error = max(예측) − max(참값) */
  function maximizationBias(trueQ, errors) {
    const pred = trueQ.map((q, i) => q + errors[i]);
    const tm = maxArgmax(trueQ), pm = maxArgmax(pred);
    const chosen = pm.argmax[0];
    return {
      pred, trueMax: tm.max, predMax: pm.max, chosen, trueBest: tm.argmax[0],
      meanError: errors.reduce((a, b) => a + b, 0) / errors.length,
      maxError: pm.max - tm.max, chosenTrue: trueQ[chosen], regret: tm.max - trueQ[chosen],
    };
  }

  /* --- Pong (개념 설명용 heuristic) ---
   * 경기장 [0, W] × [0, H], agent paddle은 오른쪽 x = W − 6.
   * 공은 위·아래 벽에서 반사. 공이 agent 쪽으로 오지 않으면 intercept 없음. */
  function pongIntercept(bx, by, vx, vy, W, H, paddleX) {
    const pts = [[bx, by]];
    if (vx <= 0) return { y: null, t: Infinity, pts };
    let x = bx, y = by, dy = vy, t = 0;
    for (let guard = 0; guard < 50; guard++) {
      const tWall = dy > 0 ? (H - y) / dy : dy < 0 ? -y / dy : Infinity;
      const tPad = (paddleX - x) / vx;
      if (tPad <= tWall) { y += dy * tPad; x = paddleX; t += tPad; pts.push([x, y]); return { y, t, pts }; }
      x += vx * tWall; y = dy > 0 ? H : 0; t += tWall; dy = -dy; pts.push([x, y]);
    }
    return { y, t, pts };
  }

  /**
   * 각 action(NO-OP, UP, DOWN)을 한 번 한 뒤의 "놓칠 거리"로 만든 가상의 Q:
   *   paddle 위치 p' = p + Δ_a (Δ: 0, −step, +step, 화면 좌표에서 위가 −),
   *   남은 시간 동안 움직일 수 있는 거리 R = speed·max(0, T − 1),
   *   d_a = max(0, |y_int − p'| − R − half)    (도달하지 못하는 거리)
   *   Q(a) = γ^T · (2·exp(−(d_a/σ)²) − 1)   (+1 hit, −1 miss의 기댓값처럼)
   */
  function pongQ(p, yInt, T, opt) {
    const { step, speed, half, sigma, gamma } = opt;
    const deltas = [0, -step, step];
    if (yInt === null) return { q: [0, 0, 0], d: [0, 0, 0] };
    const R = speed * Math.max(0, T - 1);
    const d = deltas.map((dl) => Math.max(0, Math.abs(yInt - (p + dl)) - R - half));
    const disc = gamma ** T;
    return { q: d.map((x) => disc * (2 * Math.exp(-((x / sigma) ** 2)) - 1)), d };
  }

  /* --- Noisy Q-function over a 1-D action axis --- */
  function trueQCurve(a) {
    return 5 + 3 * Math.exp(-(((a - 12) / 4) ** 2)) + 1.2 * Math.exp(-(((a - 4) / 2) ** 2));
  }

  /** pattern: 'random' | 'sine' | 'spike' | 'negative'.  actions: 0..nA−1 */
  function noisyQ(nA, eps, pattern, seed) {
    const rng = makeRng(seed);
    const tq = [], nq = [], err = [];
    for (let a = 0; a < nA; a++) {
      const q = trueQCurve(a);
      let e;
      if (pattern === 'random') e = (rng() * 2 - 1) * eps;
      else if (pattern === 'sine') e = eps * Math.sin(1.7 * a + 0.5);
      else if (pattern === 'spike') e = a === 4 ? eps : 0;
      else e = -rng() * eps; // negative
      tq.push(q); err.push(e); nq.push(q + e);
    }
    return { trueQ: tq, noisy: nq, err, ...maximizationBias(tq, err) };
  }

  /* --- Overestimation propagation on a chain S0 → … → S_{n−1} ---
   * 중간 reward 0, 마지막 state의 값만 주어진다. k번 synchronous backup 후 S_i의 값. */
  function chainBackupValues(n, gamma, finalValue, k) {
    return Array.from({ length: n }, (_, i) => {
      const dist = n - 1 - i;
      return dist === 0 ? finalValue : dist <= k ? gamma ** dist * finalValue : 0;
    });
  }

  /* --- DQN vs Double DQN target ---
   * DQN:  a* = argmax_a Q_target(s′,a),  y = r + γ Q_target(s′, a*)
   * DDQN: a* = argmax_a Q_online(s′,a),  y = r + γ Q_target(s′, a*)
   * 참 target: r + γ max_a Q_true(s′,a) */
  function doubleDqnTargets(r, gamma, qOnline, qTarget, qTrue, done) {
    const g = done ? 0 : gamma;
    const aDqn = maxArgmax(qTarget).argmax[0];
    const aDdqn = maxArgmax(qOnline).argmax[0];
    const trueY = r + g * Math.max(...qTrue);
    const yDqn = r + g * qTarget[aDqn];
    const yDdqn = r + g * qTarget[aDdqn];
    return { aDqn, aDdqn, aTrue: maxArgmax(qTrue).argmax[0], yDqn, yDdqn, trueY, errDqn: yDqn - trueY, errDdqn: yDdqn - trueY };
  }

  /* ---------- Lecture 8: Double Q-learning, Clipped Double Q, ε decay ---------- */
  const argmax0 = (v) => maxArgmax(v).argmax[0];
  /** 표준정규 난수 (Box–Muller) */
  function randn(rng) {
    let u = 0;
    while (u <= 1e-12) u = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  }
  /** εA = σZ1, εB = σ(ρZ1 + √(1−ρ²)Z2). ρ가 달라도 같은 seed면 같은 Z1, Z2를 쓴다. */
  function correlatedErrors(n, sigma, rho, rng) {
    const r = clamp(rho, -1, 1), s = Math.sqrt(Math.max(0, 1 - r * r));
    const eA = [], eB = [];
    for (let i = 0; i < n; i++) {
      const z1 = randn(rng), z2 = randn(rng);
      eA.push(sigma * z1); eB.push(sigma * (r * z1 + s * z2));
    }
    return { eA, eB };
  }
  /** A로 argmax를 고르고 A와 B로 각각 평가. 오차는 참 최댓값 max Q 기준 */
  function doubleEstimate(trueQ, eA, eB) {
    const qA = trueQ.map((q, i) => q + eA[i]), qB = trueQ.map((q, i) => q + eB[i]);
    const aStar = argmax0(trueQ), aSel = argmax0(qA), trueMax = trueQ[aStar];
    const evalA = qA[aSel], evalB = qB[aSel];
    return { qA, qB, aStar, aSel, trueMax, trueSel: trueQ[aSel], evalA, evalB, errA: evalA - trueMax, errB: evalB - trueMax };
  }
  function doubleEstimatorBias(trueQ, sigma, rho, trials, seed) {
    const rng = makeRng(seed);
    let sA = 0, sB = 0, sSel = 0, wrong = 0;
    for (let k = 0; k < trials; k++) {
      const { eA, eB } = correlatedErrors(trueQ.length, sigma, rho, rng);
      const d = doubleEstimate(trueQ, eA, eB);
      sA += d.errA; sB += d.errB; sSel += d.trueSel - d.trueMax; if (d.aSel !== d.aStar) wrong++;
    }
    return { meanErrA: sA / trials, meanErrB: sB / trials, meanSelLoss: sSel / trials, wrongRate: wrong / trials };
  }
  /** Original Double Q-learning의 한 쪽 업데이트: 자기 자신으로 고르고 상대로 평가 */
  function doubleQStep(qSA, selfNext, otherNext, r, gamma, alpha, done) {
    const g = done ? 0 : gamma;
    const aSel = argmax0(selfNext);
    const y = r + g * otherNext[aSel];
    return { aSel, evalOther: otherNext[aSel], y, ySingle: r + g * selfNext[aSel], td: y - qSA, newQ: qSA + alpha * (y - qSA) };
  }
  /**
   * Target network 동기화 개념 모델: online 오차 e_t는 AR(1)(지속성 κ, 정상분산 σ²)로 천천히 변하고,
   * target은 N step마다 그 순간의 online을 복사한다. lag k에서 두 오차의 상관 = κ^k.
   * 오차는 s′에서 평가값 − max Q_true (γ를 곱하기 전).
   */
  function syncTimeline(trueQ, T, N, kappa, sigma, seed) {
    const rng = makeRng(seed), trueMax = Math.max(...trueQ);
    const k = clamp(kappa, 0, 1), s = Math.sqrt(Math.max(0, 1 - k * k));
    let e = trueQ.map(() => sigma * randn(rng)), eT = e.slice(), last = 0;
    const steps = [];
    let sD = 0, sDD = 0;
    for (let t = 0; t <= T; t++) {
      if (t > 0) e = e.map((x) => k * x + s * sigma * randn(rng));
      if (t % N === 0) { eT = e.slice(); last = t; }
      const on = trueQ.map((q, i) => q + e[i]), tg = trueQ.map((q, i) => q + eT[i]);
      const aDqn = argmax0(tg), aDdqn = argmax0(on);
      const st = { t, lag: t - last, online: on, target: tg, aDqn, aDdqn, errDqn: tg[aDqn] - trueMax, errDdqn: tg[aDdqn] - trueMax, corr: Math.pow(k, t - last) };
      sD += st.errDqn; sDD += st.errDdqn; steps.push(st);
    }
    return { steps, meanErrDqn: sD / (T + 1), meanErrDdqn: sDD / (T + 1) };
  }
  /** 연속 action a∈[−2,2]의 개념용 Q 곡선: 참 Q는 a=0.5에서 최대 5, online/target은 서로 다른 곳에 오차 봉우리 */
  function genQCurves(a, hOn, hTg) {
    const t = 5 - 0.8 * (a - 0.5) ** 2;
    return { t, on: t + hOn * Math.exp(-(((a + 1.2) / 0.35) ** 2)), tg: t + hTg * Math.exp(-(((a - 1.5) / 0.35) ** 2)) };
  }
  function generalizedDoubleQ(mu, hOn, hTg, r, gamma, grid = 401) {
    let aOn = -2, aTg = -2, bOn = -Infinity, bTg = -Infinity, bT = -Infinity;
    for (let i = 0; i < grid; i++) {
      const a = -2 + (4 * i) / (grid - 1), c = genQCurves(a, hOn, hTg);
      if (c.on > bOn) { bOn = c.on; aOn = a; }
      if (c.tg > bTg) { bTg = c.tg; aTg = a; }
      if (c.t > bT) bT = c.t;
    }
    const tg = (a) => genQCurves(a, hOn, hTg).tg, yTrue = r + gamma * bT;
    const mk = (a) => ({ a, q: tg(a), y: r + gamma * tg(a), err: r + gamma * tg(a) - yTrue });
    return { yTrue, trueMax: bT, dqn: mk(aTg), ddqn: mk(aOn), ac: mk(clamp(mu, -2, 2)) };
  }
  /** Clipped Double Q: 같은 action a′에 대한 두 critic 값 중 작은 쪽으로 target */
  function clippedDoubleQTarget(r, gamma, q1, q2, qTrue, done) {
    const g = done ? 0 : gamma, qMin = Math.min(q1, q2), yTrue = r + g * qTrue;
    const y1 = r + g * q1, y2 = r + g * q2, yClip = r + g * qMin;
    return { qMin, which: q1 <= q2 ? 1 : 2, y1, y2, yClip, yTrue, err1: y1 - yTrue, err2: y2 - yTrue, errClip: yClip - yTrue };
  }
  /** Q_i = Q + b + σ·(상관 ρ인 정규오차) 일 때 E[min(Q1,Q2)] − Q = b − σ√((1−ρ)/π) */
  function expectedMinError(bias, sigma, rho) { return bias - sigma * Math.sqrt(Math.max(0, 1 - clamp(rho, -1, 1)) / Math.PI); }
  function clippedMonteCarlo(bias, sigma, rho, trials, seed) {
    const rng = makeRng(seed);
    let s1 = 0, sMin = 0;
    for (let k = 0; k < trials; k++) {
      const { eA, eB } = correlatedErrors(1, sigma, rho, rng);
      s1 += bias + eA[0]; sMin += bias + Math.min(eA[0], eB[0]);
    }
    return { meanErr1: s1 / trials, meanErrMin: sMin / trials };
  }
  /** ε schedule: linear 또는 exponential(기하 보간, T에서 정확히 εf). t ≥ T이면 εf */
  function epsilonSchedule(t, eps0, epsF, T, kind) {
    if (T <= 0 || t >= T) return epsF;
    const f = Math.max(0, t) / T;
    if (kind === 'exp' && eps0 > 0 && epsF > 0) return eps0 * Math.pow(epsF / eps0, f);
    return eps0 + (epsF - eps0) * f;
  }
  /** 일반 policy π(a′|s′)에 대한 target: y = r + γ Σ π(a′) Q(s′,a′) (terminal이면 r) */
  function policyTarget(r, gamma, pi, q, done) {
    const e = pi.reduce((s, p, i) => s + p * q[i], 0);
    return { expQ: e, y: r + (done ? 0 : gamma) * e };
  }
  const oneHot = (n, i) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
  /** rng로 0..n-1 중 서로 다른 m개 (부분 Fisher–Yates) */
  function sampleWithoutReplacement(n, m, rng) {
    const a = Array.from({ length: n }, (_, i) => i), k = Math.min(n, Math.max(0, m));
    for (let i = 0; i < k; i++) { const j = i + Math.floor(rng() * (n - i)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, k).sort((x, y) => x - y);
  }
  /** critic ensemble 한 번: Q_i = Q + b + σ(√ρ Z0 + √(1−ρ) Z_i), 무작위 부분집합 M개의 min */
  function ensembleTrial(N, M, qTrue, bias, sigma, rho, rng) {
    const r = clamp(rho, 0, 1), z0 = randn(rng);
    const q = [];
    for (let i = 0; i < N; i++) q.push(qTrue + bias + sigma * (Math.sqrt(r) * z0 + Math.sqrt(1 - r) * randn(rng)));
    const subset = sampleWithoutReplacement(N, M, rng);
    const sub = subset.map((i) => q[i]);
    const minSub = Math.min(...sub), argMin = subset[sub.indexOf(minSub)];
    const meanAll = q.reduce((s, v) => s + v, 0) / N, meanSub = sub.reduce((s, v) => s + v, 0) / sub.length;
    return { q, subset, argMin, meanAll, meanSub, minSub, errAll: meanAll - qTrue, errMeanSub: meanSub - qTrue, errMin: minSub - qTrue };
  }
  function ensembleBias(N, M, bias, sigma, rho, trials, seed) {
    const rng = makeRng(seed);
    let a = 0, b = 0, c = 0, c2 = 0;
    for (let k = 0; k < trials; k++) { const t = ensembleTrial(N, M, 0, bias, sigma, rho, rng); a += t.errAll; b += t.errMeanSub; c += t.errMin; c2 += t.errMin * t.errMin; }
    const mMin = c / trials;
    return { meanErrAll: a / trials, meanErrMeanSub: b / trials, meanErrMin: mMin, sdMin: Math.sqrt(Math.max(0, c2 / trials - mMin * mMin)) };
  }
  /** transition 0..t-1을 수집한 FIFO buffer(용량 C)에 남은 index */
  function bufferKept(t, capacity) {
    const lo = Math.max(0, t - capacity), out = [];
    for (let i = lo; i < t; i++) out.push(i);
    return out;
  }
  /** 고정 예시: 4개 지역을 순서대로 6개씩 방문 (index 0..23) */
  const regionOf = (i, per = 6) => Math.floor(i / per);
  function distinctRegions(idx, per = 6) { return new Set(idx.map((i) => regionOf(i, per))).size; }
  function expectedBatchRegions(t, capacity, batch, trials, seed, per = 6) {
    const rng = makeRng(seed), kept = bufferKept(t, capacity);
    if (!kept.length) return 0;
    let s = 0;
    for (let k = 0; k < trials; k++) s += distinctRegions(sampleWithoutReplacement(kept.length, batch, rng).map((j) => kept[j]), per);
    return s / trials;
  }
  /** 지도학습 loss 곡선 (개념) */
  function slLossCurve(E, L0, Linf, tau, noise, seed) {
    const rng = makeRng(seed), out = [];
    for (let k = 0; k <= E; k++) out.push(Math.max(0, Linf + (L0 - Linf) * Math.exp(-k / tau) + noise * randn(rng) * (0.3 + Math.exp(-k / tau))));
    return out;
  }
  /**
   * RL return 곡선 (개념): 매 episode 무작위 탐색으로 보상을 발견할 확률 = difficulty·ε_k.
   * 발견 후 propLen 동안 value propagation(완만), impLen 동안 policy improvement(가파름), 이후 plateau.
   */
  function rlReturnCurve(E, eps0, epsF, T, difficulty, propLen, impLen, noise, seed) {
    const rng = makeRng(seed), ret = [], eps = [];
    let disc = -1;
    for (let k = 0; k <= E; k++) {
      const e = epsilonSchedule(k, eps0, epsF, T, 'linear');
      eps.push(e);
      if (disc < 0 && rng() < difficulty * e) disc = k;
      let v;
      if (disc < 0 || k < disc) v = 0;
      else if (k < disc + propLen) v = 0.12 * (k - disc) / propLen;
      else if (k < disc + propLen + impLen) { const u = (k - disc - propLen) / impLen; v = 0.12 + (1 - 0.5 * e - 0.12) * (u * u * (3 - 2 * u)); }
      else v = 1 - 0.5 * e;
      ret.push(clamp(v + noise * randn(rng) * (v > 0 ? 1 : 0.3), 0, 1));
    }
    return { ret, eps, disc, phases: disc < 0 ? null : { prop: [disc, Math.min(E, disc + propLen)], imp: [Math.min(E, disc + propLen), Math.min(E, disc + propLen + impLen)], plateau: Math.min(E, disc + propLen + impLen) } };
  }
  /** Huber loss와 δ에 대한 미분 */
  function squaredLoss(d) { return 0.5 * d * d; }
  function huberLoss(d, k) { const a = Math.abs(d); return a <= k ? 0.5 * d * d : k * (a - 0.5 * k); }
  function huberGrad(d, k) { return clamp(d, -k, k); }
  /** gradient norm clipping: g · min(1, c/‖g‖), ‖g‖ = 0이면 그대로 */
  function clipGradNorm(g, c) {
    const n = Math.hypot(...g);
    if (n === 0) return { g: g.slice(), norm: 0, scale: 1, clipped: false, zero: true };
    const s = Math.min(1, c / n);
    return { g: g.map((v) => v * s), norm: n, scale: s, clipped: s < 1, zero: false, newNorm: n * s };
  }
  function clipGradValue(g, c) { return g.map((v) => clamp(v, -c, c)); }
  /** 여러 seed의 학습 곡선 (개념): 각 seed는 상승 시점·최종 수준이 다름 */
  function seedCurves(nSeeds, E, step, finalMean, finalSd, riseLo, riseHi, noise, seed) {
    const rng = makeRng(seed), xs = [], curves = [];
    for (let k = 0; k <= E; k += step) xs.push(k);
    for (let s = 0; s < nSeeds; s++) {
      const fin = clamp(finalMean + finalSd * randn(rng), 0.02, 1.2), rise = riseLo + (riseHi - riseLo) * rng(), w = 25 + 25 * rng();
      curves.push(xs.map((x) => Math.max(0, fin / (1 + Math.exp(-(x - rise) / w)) + noise * randn(rng))));
    }
    const mean = xs.map((_, i) => curves.reduce((a, c) => a + c[i], 0) / nSeeds);
    const sd = xs.map((_, i) => Math.sqrt(curves.reduce((a, c) => a + (c[i] - mean[i]) ** 2, 0) / Math.max(1, nSeeds - 1)));
    return { xs, curves, mean, sd };
  }
  function summaryStats(v) {
    const n = v.length, m = v.reduce((a, x) => a + x, 0) / n;
    return { mean: m, sd: n > 1 ? Math.sqrt(v.reduce((a, x) => a + (x - m) ** 2, 0) / (n - 1)) : 0, max: Math.max(...v), min: Math.min(...v) };
  }
  /** chain S0→…→Goal의 regression: online(s) ← r(s) + γ·target(s+1), Goal은 terminal(0) */
  function chainRegression(target, rewards, gamma) {
    return target.map((_, i) => rewards[i] + (i + 1 < target.length ? gamma * target[i + 1] : 0));
  }
  /* ---------- Lecture 8 Ch.14–15: continuous actions & convergence ---------- */
  /** 개념용 2D Q(v, ω): v, ω ∈ [−1, 1] */
  function q2d(v, w) {
    return 3 * Math.exp(-((v - 0.6) ** 2 / 0.08 + (w + 0.3) ** 2 / 0.15)) + 1.5 * Math.exp(-((v + 0.5) ** 2 / 0.05 + (w - 0.6) ** 2 / 0.05)) + 0.3 * v;
  }
  /** m×m 격자에서의 max (격자점 포함 −1..1) */
  function gridMax2d(m) {
    let best = -Infinity, bv = 0, bw = 0;
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) {
      const v = m === 1 ? 0 : -1 + (2 * i) / (m - 1), w = m === 1 ? 0 : -1 + (2 * j) / (m - 1), q = q2d(v, w);
      if (q > best) { best = q; bv = v; bw = w; }
    }
    return { q: best, v: bv, w: bw, evals: m * m };
  }
  /** 개념용 1D Q(a), a ∈ [−2, 2]. 복잡도 c(1–5): 넓은 local 봉우리 + c가 클수록 좁아지는 global 봉우리 + 잔물결 */
  function q1d(a, c) {
    const w = 0.6 / c;
    return 1.6 * Math.exp(-(((a + 0.8) / 0.7) ** 2)) + 2.0 * Math.exp(-(((a - 1.1) / w) ** 2)) + 0.15 * (c - 1) * Math.sin(4 * c * a);
  }
  function globalMax1d(c, n = 8001) {
    let best = -Infinity, ba = 0;
    for (let i = 0; i < n; i++) { const a = -2 + (4 * i) / (n - 1), q = q1d(a, c); if (q > best) { best = q; ba = a; } }
    return { a: ba, q: best };
  }
  function randomSearch1d(N, c, seed) {
    const rng = makeRng(seed), cand = [];
    for (let i = 0; i < N; i++) { const a = -2 + 4 * rng(); cand.push({ a, q: q1d(a, c) }); }
    let b = cand[0];
    cand.forEach((x) => { if (x.q > b.q) b = x; });
    const g = globalMax1d(c);
    return { cand, best: b, global: g, err: g.q - b.q };
  }
  function randomSearchMeanErr(N, c, trials, seed) {
    const g = globalMax1d(c), rng = makeRng(seed);
    let s = 0;
    for (let t = 0; t < trials; t++) { let b = -Infinity; for (let i = 0; i < N; i++) b = Math.max(b, q1d(-2 + 4 * rng(), c)); s += g.q - b; }
    return s / trials;
  }
  /** 폭 비율 p인 목표 영역에 d차원 균등 샘플이 하나 이상 들어갈 확률 50%에 필요한 N */
  function samplesForHit(p, d, prob = 0.5) {
    const q = Math.pow(p, d);
    if (q >= 1) return 1;
    return Math.ceil(Math.log(1 - prob) / Math.log(1 - q));
  }
  /** Cross-Entropy Method (1D, Gaussian). 표준편차 하한 minStd, action은 [−2, 2]로 clip */
  function cemRun(fn, { N, eliteFrac, mean, std, iters, seed, minStd = 1e-3 }) {
    const rng = makeRng(seed), out = [];
    let mu = mean, sd = std;
    for (let k = 0; k < iters; k++) {
      const samples = [];
      for (let i = 0; i < N; i++) { const a = clamp(mu + sd * randn(rng), -2, 2); samples.push({ a, q: fn(a) }); }
      const nE = Math.max(1, Math.round(eliteFrac * N));
      const sorted = samples.slice().sort((x, y) => y.q - x.q), elites = sorted.slice(0, nE);
      const m = elites.reduce((s, e) => s + e.a, 0) / nE;
      const v = elites.reduce((s, e) => s + (e.a - m) ** 2, 0) / nE;
      out.push({ k: k + 1, mean: mu, std: sd, samples, elites, eliteMin: elites[nE - 1].q, best: sorted[0], newMean: m, newStd: Math.max(minStd, Math.sqrt(v)) });
      mu = m; sd = Math.max(minStd, Math.sqrt(v));
    }
    return { iters: out, finalMean: mu, finalStd: sd };
  }
  /** 고정 critic Q(s, a)의 모양별 값과 dQ/da (s는 고정) */
  function criticQ(a, shape) {
    if (shape === 'two') {
      const g1 = 2.5 * Math.exp(-((a - 1.2) ** 2) / 0.3), g2 = 1.8 * Math.exp(-((a + 1.2) ** 2) / 0.3);
      return { q: g1 + g2, dq: g1 * (-2 * (a - 1.2) / 0.3) + g2 * (-2 * (a + 1.2) / 0.3) };
    }
    if (shape === 'flat') { const t = Math.tanh(1.5 * (a - 0.5)); return { q: 2 + t - 0.15 * a * a, dq: 1.5 * (1 - t * t) - 0.3 * a }; }
    return { q: 3 - (a - 1) ** 2, dq: -2 * (a - 1) };
  }
  /** deterministic actor μ_θ(s) = θ·s 의 gradient ascent 한 step: dJ/dθ = dQ/da · ∂μ/∂θ */
  function actorStep(theta, s, alpha, shape) {
    const a = theta * s, c = criticQ(a, shape), dmu = s, g = c.dq * dmu;
    return { a, q: c.q, dqda: c.dq, dmu, grad: g, thetaNew: theta + alpha * g, aNew: (theta + alpha * g) * s };
  }
  function vecNorms(v) { return { l2: Math.hypot(...v), inf: Math.max(...v.map(Math.abs)), l1: v.reduce((s, x) => s + Math.abs(x), 0) }; }
  /**
   * 4×4 GridWorld: 결정적 4방향 이동, 벽·장애물에 부딪히면 제자리. goal로 '들어가는' 전이에서 reward 1,
   * goal은 terminal (V = 0 고정). 장애물은 상태가 아님.
   */
  function gridBackup(V, { n = 4, goal, obstacles, gamma }) {
    const obs = new Set(obstacles), out = V.slice();
    for (let s = 0; s < n * n; s++) {
      if (s === goal || obs.has(s)) { out[s] = 0; continue; }
      const r = Math.floor(s / n), c = s % n;
      let best = -Infinity;
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        let nr = r + dr, nc = c + dc;
        let ns = nr * n + nc;
        if (nr < 0 || nr >= n || nc < 0 || nc >= n || obs.has(ns)) ns = s;
        const q = ns === goal ? 1 : gamma * V[ns];
        if (q > best) best = q;
      }
      out[s] = best;
    }
    return out;
  }
  function gridVStar(cfg) {
    let V = Array(cfg.n * cfg.n || 16).fill(0);
    for (let k = 0; k < 20000; k++) { const W = gridBackup(V, cfg); if (Math.max(...W.map((x, i) => Math.abs(x - V[i]))) < 1e-13) return W; V = W; }
    return V;
  }
  function supDist(a, b, mask) { let m = 0; for (let i = 0; i < a.length; i++) if (!mask || mask[i]) m = Math.max(m, Math.abs(a[i] - b[i])); return m; }
  /** 작은 선형계 Ax = b (가우스 소거, 부분 피벗) */
  function solveLinear(A, b) {
    const n = b.length, M2 = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M2[r][c]) > Math.abs(M2[p][c])) p = r;
      if (Math.abs(M2[p][c]) < 1e-12) return null;
      [M2[c], M2[p]] = [M2[p], M2[c]];
      for (let r = 0; r < n; r++) if (r !== c) { const f = M2[r][c] / M2[c][c]; for (let k = c; k <= n; k++) M2[r][k] -= f * M2[c][k]; }
    }
    return M2.map((r, i) => r[n] / r[i]);
  }
  /** 다항식(차수 d) least squares: 상태 xs의 target ys를 투영 → {w, fit, resid, mse} */
  function polyFit(xs, ys, d) {
    const P = xs.map((x) => Array.from({ length: d + 1 }, (_, j) => x ** j));
    const A = Array.from({ length: d + 1 }, (_, i) => Array.from({ length: d + 1 }, (_, j) => P.reduce((s, r) => s + r[i] * r[j], 0)));
    const b = Array.from({ length: d + 1 }, (_, i) => P.reduce((s, r, k) => s + r[i] * ys[k], 0));
    const w = solveLinear(A, b);
    const f = (x) => w.reduce((s, c, j) => s + c * x ** j, 0);
    const fit = xs.map(f), resid = ys.map((y, i) => fit[i] - y);
    return { w, f, fit, resid, mse: resid.reduce((s, r) => s + r * r, 0) / xs.length };
  }
  /** 반례: V(w) = (w, 0.5w), 두 상태 모두 다음 상태 1, reward 0 → BV = (γw, γw), Π: w′ = 1.2γw */
  function projectedBellmanStep(w, gamma) {
    const V = [w, 0.5 * w], BV = [gamma * w, gamma * w], phi = [1, 0.5];
    const wNew = (BV[0] * phi[0] + BV[1] * phi[1]) / (phi[0] ** 2 + phi[1] ** 2);
    return { V, BV, wNew, PBV: [wNew, 0.5 * wNew], errV: Math.max(Math.abs(V[0]), Math.abs(V[1])), errBV: Math.max(Math.abs(BV[0]), Math.abs(BV[1])), errPBV: Math.max(Math.abs(wNew), Math.abs(0.5 * wNew)) };
  }
  function projectedBellmanRun(w0, gamma, K) { const ws = [w0]; for (let k = 0; k < K; k++) ws.push(projectedBellmanStep(ws[k], gamma).wNew); return ws; }
  /** 개념용 근사 오차 함수 e(s), s ∈ [0, 1], 좁은 spike 위치 p */
  function approxErr(s, p) { return 0.12 * Math.sin(2 * Math.PI * 3 * s) + 0.08 * Math.cos(2 * Math.PI * 5 * s + 1) + 0.9 * Math.exp(-(((s - p) / 0.025) ** 2)); }
  function sampleStates(n, mode, seed) {
    const rng = makeRng(seed), out = [];
    for (let i = 0; i < n; i++) {
      if (mode === 'grid') out.push(n === 1 ? 0.5 : i / (n - 1));
      else if (mode === 'cluster') out.push(0.5 * rng());
      else out.push(rng());
    }
    return out.sort((a, b) => a - b);
  }
  /* ---------- Lecture 9: policy gradient, GAE, importance sampling ---------- */
  /**
   * GAE 개념 MDP: s0에서 action good/bad (π(good) = p). good이면 r0 평균 +1, bad면 −1.
   * 이후 branch(good/bad)마다 T−1 step, reward 평균 0. 모든 reward에 noise σ_r. γ, λ.
   * critic 오차: V̂(s0) = V(s0) + ε, good branch V̂ = V + ε, bad branch V̂ = V − ε, terminal V̂ = 0.
   * 반환: action별 advantage 추정의 기댓값·분산, policy gradient(θ = logit p)의 bias·variance.
   */
  function gaeAnalysis({ gamma, lambda, eps, T = 10, sigmaR = 1, p = 0.5 }) {
    const gl = gamma * lambda;
    const advTrue = [2 * (1 - p), -2 * p];
    const out = { A: advTrue, mean: [], bias: [], var: [] };
    [1, -1].forEach((sgn, ai) => {
      const e = (l) => (l === 0 ? eps : l >= T ? 0 : sgn * eps);
      let b = 0, v = 0;
      for (let l = 0; l < T; l++) { b += gl ** l * (gamma * e(l + 1) - e(l)); v += gl ** (2 * l); }
      out.bias.push(b); out.mean.push(advTrue[ai] + b); out.var.push(sigmaR * sigmaR * v);
    });
    const psi = [1 - p, -p], pi = [p, 1 - p];
    const pgTrue = 2 * p * (1 - p);
    const pgMean = pi.reduce((s, q, i) => s + q * psi[i] * out.mean[i], 0);
    const eg2 = pi.reduce((s, q, i) => s + q * psi[i] ** 2 * (out.mean[i] ** 2 + out.var[i]), 0);
    return { ...out, pgTrue, pgMean, pgBias: pgMean - pgTrue, pgVar: eg2 - pgMean * pgMean, psi, pi };
  }
  /** 위 MDP에서 action good으로 시작한 rollout N개의 MC/TD/GAE advantage 추정 (같은 noise 공유) */
  function gaeRollouts(N, seed, { gamma, lambda, eps, T = 10, sigmaR = 1, p = 0.5 }) {
    const rng = makeRng(seed), mc = [], td = [], gae = [];
    const Vs0 = 2 * p - 1;
    const Vhat = (l) => (l === 0 ? Vs0 + eps : l >= T ? 0 : eps);
    for (let k = 0; k < N; k++) {
      const r = []; for (let l = 0; l < T; l++) r.push((l === 0 ? 1 : 0) + sigmaR * randn(rng));
      const d = r.map((x, l) => x + gamma * Vhat(l + 1) - Vhat(l));
      let G = 0; for (let l = T - 1; l >= 0; l--) G = r[l] + gamma * G;
      let a = 0; for (let l = T - 1; l >= 0; l--) a = d[l] + gamma * lambda * a;
      mc.push(G - Vhat(0)); td.push(d[0]); gae.push(a);
    }
    return { mc, td, gae, trueA: 2 * (1 - p) };
  }
  function histogram(xs, lo, hi, bins) {
    const c = Array(bins).fill(0), w = (hi - lo) / bins;
    xs.forEach((x) => { const i = Math.floor((x - lo) / w); if (i >= 0 && i < bins) c[i]++; });
    return { counts: c, lo, hi, w };
  }
  function meanVar(xs) { const n = xs.length, m = xs.reduce((s, x) => s + x, 0) / n; return { mean: m, var: n > 1 ? xs.reduce((s, x) => s + (x - m) ** 2, 0) / (n - 1) : 0 }; }
  /** Vanilla(K = 1) vs multi-step(K회 재사용) 실행 순서와 비용 */
  function pgSchedule({ U, K, B, H, C }) {
    const iters = Math.ceil(U / K), events = [];
    let actor = 0;
    for (let it = 0; it < iters; it++) {
      events.push({ type: 'collect', it }); events.push({ type: 'critic', it });
      for (let k = 0; k < K && actor < U; k++) { events.push({ type: 'actor', it, k, reuse: k > 0 }); actor++; }
    }
    return { iters, events, collections: iters, trajectories: iters * Math.max(1, Math.round(B / H)), transitions: iters * B, criticSteps: iters * C, actorSteps: U, reusedSteps: U - iters };
  }
  function binomialSample(n, p, rng) { let c = 0; for (let i = 0; i < n; i++) if (rng() < p) c++; return c; }
  /** 같은 policy(왼쪽 확률 pL)를 depth step 반복할 때 왼쪽 횟수별 상태 방문 확률 (0..depth) */
  function stateVisitation(pL, depth) {
    const out = []; const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
    for (let k = 0; k <= depth; k++) out.push(C(depth, k) * pL ** k * (1 - pL) ** (depth - k));
    return out;
  }
  function tvDistance(P, Q) { return 0.5 * P.reduce((s, p, i) => s + Math.abs(p - Q[i]), 0); }
  function klDivergence(P, Q) { let s = 0; for (let i = 0; i < P.length; i++) { if (P[i] === 0) continue; if (Q[i] === 0) return Infinity; s += P[i] * Math.log(P[i] / Q[i]); } return s; }
  /** Gaussian policy N(μ, σ²)에서 고정 샘플 (a_i, A_i)로 surrogate Σ A_i log π(a_i) 의 gradient ascent (σ는 log σ로 업데이트) */
  function gaussLogPdf(a, mu, sigma) { return -0.5 * Math.log(2 * Math.PI) - Math.log(sigma) - ((a - mu) ** 2) / (2 * sigma * sigma); }
  function gaussPolicyGrad(mu, sigma, samples) {
    let gMu = 0, gLs = 0, obj = 0;
    samples.forEach(({ a, A }) => { const z = (a - mu) / sigma; gMu += (A * (a - mu)) / (sigma * sigma); gLs += A * (z * z - 1); obj += A * gaussLogPdf(a, mu, sigma); });
    return { gMu, gLs, obj };
  }
  function gaussPolicyStep(mu, sigma, samples, lr) {
    const g = gaussPolicyGrad(mu, sigma, samples);
    return { ...g, mu: mu + lr * g.gMu, sigma: sigma * Math.exp(lr * g.gLs) };
  }
  /** importance sampling: 행동 2개(L, R), old에서 N개 샘플 */
  function isAnalysis(pOld, pNew, f) {
    const po = [pOld, 1 - pOld], pn = [pNew, 1 - pNew];
    const w = po.map((q, i) => (q > 0 ? pn[i] / q : pn[i] > 0 ? Infinity : 0));
    const trueNew = pn[0] * f[0] + pn[1] * f[1], naive = po[0] * f[0] + po[1] * f[1];
    const support = pn.every((q, i) => q === 0 || po[i] > 0);
    const isMean = po.reduce((s, q, i) => s + (q > 0 ? q * w[i] * f[i] : 0), 0);
    const e2 = po.reduce((s, q, i) => s + (q > 0 ? q * (w[i] * f[i]) ** 2 : 0), 0);
    return { po, pn, w, trueNew, naive, isMean, isVarPerSample: e2 - isMean * isMean, naiveVarPerSample: po.reduce((s, q, i) => s + q * f[i] ** 2, 0) - naive * naive, support };
  }
  function isSampleEstimates(pOld, pNew, f, N, seed) {
    const rng = makeRng(seed), xs = [];
    for (let i = 0; i < N; i++) xs.push(rng() < pOld ? 0 : 1);
    const a = isAnalysis(pOld, pNew, f);
    const naive = xs.reduce((s, i) => s + f[i], 0) / N;
    const is = xs.reduce((s, i) => s + a.w[i] * f[i], 0) / N;
    const nL = xs.filter((i) => i === 0).length;
    return { xs, nL, nR: N - nL, naive, is };
  }
  function isRepeated(pOld, pNew, f, N, M, seed) {
    const rng = makeRng(seed), a = isAnalysis(pOld, pNew, f), nv = [], iv = [];
    for (let m = 0; m < M; m++) { let s1 = 0, s2 = 0; for (let i = 0; i < N; i++) { const k = rng() < pOld ? 0 : 1; s1 += f[k]; s2 += a.w[k] * f[k]; } nv.push(s1 / N); iv.push(s2 / N); }
    return { naive: nv, is: iv };
  }
  /* ---------- Lecture 9 (2): trajectory ratio, causality, weight explosion, state mismatch, surrogate ---------- */
  /**
   * 1D 복도 trajectory 확률. 상태 = 위치, action L/R(−1/+1), slip 확률로 반대로 이동.
   * steps: [{a: 0(L)|1(R), slip: bool}], s0: 시작 위치, p0: P(s0).
   */
  function trajectoryProbs(steps, s0, p0, pOldL, pNewL, slip) {
    let s = s0, pOld = p0, pNew = p0, dyn = p0, ratio = 1;
    const rows = [];
    steps.forEach(({ a, slip: sl }) => {
      const po = a === 0 ? pOldL : 1 - pOldL, pn = a === 0 ? pNewL : 1 - pNewL, pt = sl ? slip : 1 - slip;
      const s1 = s + (a === 1 ? 1 : -1) * (sl ? -1 : 1);
      rows.push({ s, a, s1, po, pn, pt, w: po > 0 ? pn / po : (pn > 0 ? Infinity : NaN) });
      pOld *= po * pt; pNew *= pn * pt; dyn *= pt; ratio *= po > 0 ? pn / po : NaN; s = s1;
    });
    return { rows, pOld, pNew, dyn, ratio, ratioDirect: pOld > 0 ? pNew / pOld : NaN, sT: s };
  }
  /** causality 분해: 길이 T trajectory의 step별 ratio w_t, reward r_t. t, k는 1-based */
  function causalTerms(w, r, t, k) {
    const prod = (a, b) => { let p = 1; for (let i = a; i <= b; i++) p *= w[i - 1]; return p; };
    const past = prod(1, t), fut = k > t ? prod(t + 1, k) : 1;
    let rtgFull = 0, rtgNoFut = 0, rtgAll = 0;
    for (let j = t; j <= r.length; j++) { rtgFull += r[j - 1] * (j > t ? prod(t + 1, j) : 1); rtgNoFut += r[j - 1]; }
    for (let j = 1; j <= r.length; j++) rtgAll += r[j - 1];
    return { past, fut, term: past * fut * r[k - 1], rtgFull, rtgNoFut, rtgAll, removedPast: r.slice(0, t - 1).reduce((s, x) => s + x, 0) };
  }
  /** trajectory 하나의 weight Π w_t (행동 2개, 같은 policy 모든 step) 통계 */
  function weightMoments(pOldL, pNewL, H) {
    const po = [pOldL, 1 - pOldL], pn = [pNewL, 1 - pNewL];
    const support = pn.every((q, i) => q === 0 || po[i] > 0);
    let e1 = 0, e2 = 0, elog = 0;
    po.forEach((q, i) => { if (q > 0) { const w = pn[i] / q; e1 += q * w; e2 += q * w * w; if (pn[i] > 0) elog += q * Math.log(w); else elog = -Infinity; } });
    const v = Math.pow(e2, H) - Math.pow(e1, 2 * H);
    return { mean: Math.pow(e1, H), var: Math.abs(v) < 1e-12 ? 0 : v, e2step: e2, elogStep: elog, medianLog: H * elog, support };
  }
  function sampleTrajWeights(pOldL, pNewL, H, M, seed) {
    const rng = makeRng(seed), out = [];
    const wL = pOldL > 0 ? pNewL / pOldL : 0, wR = pOldL < 1 ? (1 - pNewL) / (1 - pOldL) : 0;
    for (let m = 0; m < M; m++) { let lw = 0, zero = false; for (let t = 0; t < H; t++) { const w = rng() < pOldL ? wL : wR; if (w === 0) zero = true; else lw += Math.log(w); } out.push(zero ? 0 : Math.exp(lw)); }
    const s = out.reduce((a, b) => a + b, 0), s2 = out.reduce((a, b) => a + b * b, 0);
    return { w: out, mean: s / M, var: s2 / M - (s / M) ** 2, ess: s2 > 0 ? (s * s) / s2 : 0, maxShare: s > 0 ? Math.max(...out) / s : 0 };
  }
  /**
   * 2D grid 로봇: n×n, 시작 (0,0), goal 칸, 장애물 칸. action 0:→ 1:↑ 2:← 3:↓, 막히면 제자리.
   * policy는 상태와 무관한 확률 [p→, p↑, p←, p↓]. goal 진입 시 reward 1, goal은 흡수(종료).
   */
  function gridPolicy(pR, pU) { let a = Math.max(0, pR), b = Math.max(0, pU); if (a + b > 1) { const z = a + b; a /= z; b /= z; } const q = (1 - a - b) / 2; return [a, b, q, q]; }
  function gridMarginals(pol, { n, goal, obstacles, H }) {
    const obs = new Set(obstacles), N = n * n, D = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // [dx, dy] → , ↑, ←, ↓
    let p = Array(N).fill(0); p[0] = 1;
    const marg = [p.slice()], rew = [];
    const nxt = (s, a) => { const x = s % n, y = Math.floor(s / n), nx = x + D[a][0], ny = y + D[a][1]; if (nx < 0 || ny < 0 || nx >= n || ny >= n) return s; const ns = ny * n + nx; return obs.has(ns) ? s : ns; };
    for (let t = 0; t < H; t++) {
      const q = Array(N).fill(0); let r = 0;
      for (let s = 0; s < N; s++) { if (!p[s] || s === goal) continue; for (let a = 0; a < 4; a++) { const ns = nxt(s, a), m = p[s] * pol[a]; if (ns === goal) r += m; else q[ns] += m; } }
      rew.push(r); p = q; marg.push(p.slice());
    }
    return { marg, rew, J: rew.reduce((a, b) => a + b, 0), next: nxt };
  }
  /** 상태 보정 없이 old 상태 분포 + new 행동 확률로 근사한 J */
  function gridApproxJ(polNew, margOld, env) {
    const { n, goal } = env, N = n * n; const tmp = gridMarginals(polNew, env); let J = 0;
    for (let t = 0; t < env.H; t++) for (let s = 0; s < N; s++) { if (!margOld[t][s] || s === goal) continue; for (let a = 0; a < 4; a++) if (tmp.next(s, a) === goal) J += margOld[t][s] * polNew[a]; }
    return J;
  }
  function l1(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s; }
  function gridRollouts(pol, env, K, seed) {
    const rng = makeRng(seed), out = [], g = gridMarginals(pol, { ...env, H: 0 });
    for (let k = 0; k < K; k++) { let s = 0; const path = [0]; for (let t = 0; t < env.H && s !== env.goal; t++) { let u = rng(), a = 0; while (a < 3 && u >= pol[a]) { u -= pol[a]; a++; } s = g.next(s, a); path.push(s); } out.push(path); }
    return out;
  }
  /** 1-step bandit: R(a) = exp(−(a − a*)²/(2w²)), π = 𝒩(μ, σ²) → J = w/√(w²+σ²) exp(−(μ−a*)²/(2(w²+σ²))) */
  function banditJ(mu, sigma, aStar, w) { const v = w * w + sigma * sigma; return (w / Math.sqrt(v)) * Math.exp(-((mu - aStar) ** 2) / (2 * v)); }
  function banditR(a, aStar, w) { return Math.exp(-((a - aStar) ** 2) / (2 * w * w)); }
  function gaussKL(m1, s1, m2, s2) { return Math.log(s2 / s1) + (s1 * s1 + (m1 - m2) ** 2) / (2 * s2 * s2) - 0.5; }
  /** ratio surrogate L(θ) = (1/N) Σ π_θ(a_i)/π_old(a_i) · A_i 와 (μ, log σ) gradient */
  function surrogate(mu, sigma, muOld, sigOld, samples) {
    let L = 0, gMu = 0, gLs = 0, rmin = Infinity, rmax = 0;
    samples.forEach(({ a, A }) => {
      const r = Math.exp(gaussLogPdf(a, mu, sigma) - gaussLogPdf(a, muOld, sigOld)), z = (a - mu) / sigma;
      L += r * A; gMu += (r * A * (a - mu)) / (sigma * sigma); gLs += r * A * (z * z - 1); rmin = Math.min(rmin, r); rmax = Math.max(rmax, r);
    });
    const n = samples.length;
    return { L: L / n, gMu: gMu / n, gLs: gLs / n, rmin, rmax };
  }
  function banditSamples(muOld, sigOld, aStar, w, N, seed, noise = 0) {
    const rng = makeRng(seed), xs = [];
    for (let i = 0; i < N; i++) { const a = muOld + sigOld * randn(rng); xs.push({ a, R: banditR(a, aStar, w) + noise * randn(rng) }); }
    const b = xs.reduce((s, x) => s + x.R, 0) / N;
    return xs.map((x) => ({ ...x, A: x.R - b }));
  }
  /** 상태 S 방문 확률 d와 S에서 행동 a 확률 p로 state ratio, action ratio, 정확한 state-action ratio */
  function stateActionRatio(dOld, dNew, pOld, pNew) {
    const sr = dOld > 0 ? dNew / dOld : (dNew > 0 ? Infinity : NaN), ar = pOld > 0 ? pNew / pOld : (pNew > 0 ? Infinity : NaN);
    const jOld = dOld * pOld, jNew = dNew * pNew;
    return { sr, ar, jOld, jNew, exact: jOld > 0 ? jNew / jOld : (jNew > 0 ? Infinity : NaN), actionOnly: ar };
  }
  /* ---------- Lecture 9 Part 3: PPO 개발 ---------- */
  /** 2D Gaussian: θ = {mx, my, u1, l21, u2}, Cholesky L = [[e^u1, 0], [l21, e^u2]] → Σ = L Lᵀ (항상 양의 정부호) */
  function chol2FromAxes(mx, my, s1, s2, phi) {
    const c = Math.cos(phi), s = Math.sin(phi);
    const a = s1 * s1 * c * c + s2 * s2 * s * s, d = s1 * s1 * s * s + s2 * s2 * c * c, b = (s1 * s1 - s2 * s2) * c * s;
    const l11 = Math.sqrt(a), l21 = b / l11, l22 = Math.sqrt(Math.max(1e-12, d - l21 * l21));
    return { mx, my, u1: Math.log(l11), l21, u2: Math.log(l22) };
  }
  function cov2(p) { const l11 = Math.exp(p.u1), l22 = Math.exp(p.u2); return { s11: l11 * l11, s12: l11 * p.l21, s22: p.l21 * p.l21 + l22 * l22 }; }
  /** 공분산의 주축: 표준편차 s1 ≥ s2, 장축 각도 phi (rad) */
  function axes2(p) {
    const { s11, s12, s22 } = cov2(p), tr = s11 + s22, det = s11 * s22 - s12 * s12, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det));
    const e1 = tr / 2 + disc, e2 = Math.max(0, tr / 2 - disc);
    return { s1: Math.sqrt(e1), s2: Math.sqrt(e2), phi: 0.5 * Math.atan2(2 * s12, s11 - s22) };
  }
  /** log π(a) 와 θ = (mx, my, u1, l21, u2)에 대한 gradient */
  function gauss2Grad(ax, ay, p) {
    const l11 = Math.exp(p.u1), l22 = Math.exp(p.u2), d1 = ax - p.mx, d2 = ay - p.my;
    const z1 = d1 / l11, z2 = (d2 - p.l21 * z1) / l22;
    const lp = -Math.log(2 * Math.PI) - p.u1 - p.u2 - 0.5 * (z1 * z1 + z2 * z2);
    const g2 = z2 / l22, g1 = (z1 - p.l21 * g2) / l11;
    return { lp, g: [g1, g2, -1 + z1 * z1 - (z1 * z2 * p.l21) / l22, (z1 * z2) / l22, -1 + z2 * z2] };
  }
  function gauss2LogPdf(ax, ay, p) { return gauss2Grad(ax, ay, p).lp; }
  /** r(a) = Rmax·exp(−‖a − a*‖² / (2σ_r²)) − c */
  function reward2(ax, ay, rw) { return rw.Rmax * Math.exp(-((ax - rw.x) ** 2 + (ay - rw.y) ** 2) / (2 * rw.sr * rw.sr)) - rw.c; }
  /** 정확한 J = E_{a~N(μ,Σ)}[r(a)] = Rmax·σ_r² / √det(Σ + σ_r² I) · exp(−½ (μ − a*)ᵀ (Σ + σ_r² I)⁻¹ (μ − a*)) − c */
  function reward2J(p, rw) {
    const { s11, s12, s22 } = cov2(p), v = rw.sr * rw.sr, a = s11 + v, b = s12, d = s22 + v, det = a * d - b * b;
    const x = p.mx - rw.x, y = p.my - rw.y, q = (d * x * x - 2 * b * x * y + a * y * y) / det;
    return (rw.Rmax * v / Math.sqrt(det)) * Math.exp(-0.5 * q) - rw.c;
  }
  function gauss2Sample(p, n, rng) {
    const l11 = Math.exp(p.u1), l22 = Math.exp(p.u2), out = [];
    for (let i = 0; i < n; i++) { const z1 = randn(rng), z2 = randn(rng); out.push([p.mx + l11 * z1, p.my + p.l21 * z1 + l22 * z2]); }
    return out;
  }
  /** KL(π_old ‖ π_new) for 2D Gaussians */
  function gauss2KL(po, pn) {
    const A = cov2(po), B = cov2(pn), detA = A.s11 * A.s22 - A.s12 ** 2, detB = B.s11 * B.s22 - B.s12 ** 2;
    const i11 = B.s22 / detB, i12 = -B.s12 / detB, i22 = B.s11 / detB, dx = pn.mx - po.mx, dy = pn.my - po.my;
    const tr = i11 * A.s11 + 2 * i12 * A.s12 + i22 * A.s22, q = i11 * dx * dx + 2 * i12 * dx * dy + i22 * dy * dy;
    return 0.5 * (tr + q - 2 + Math.log(detB / detA));
  }
  /** old policy 샘플 (보상, baseline = 평균 보상인 advantage, old log 확률) */
  function gauss2Batch(pOld, rw, N, seed) {
    const xs = gauss2Sample(pOld, N, makeRng(seed)).map(([ax, ay]) => ({ ax, ay, r: reward2(ax, ay, rw), lpOld: gauss2LogPdf(ax, ay, pOld) }));
    const b = xs.reduce((s, x) => s + x.r, 0) / N;
    return xs.map((x) => ({ ...x, A: x.r - b }));
  }
  /** L^IS(θ') = (1/N) Σ ρ_i Â_i, ρ_i = exp(log π_θ'(a_i) − log π_old(a_i)) 와 gradient */
  function surrogate2(p, batch) {
    const n = batch.length, g = [0, 0, 0, 0, 0], ratios = [];
    let L = 0;
    batch.forEach((x) => { const r = gauss2Grad(x.ax, x.ay, p), rho = Math.exp(r.lp - x.lpOld); ratios.push(rho); L += rho * x.A; for (let j = 0; j < 5; j++) g[j] += rho * x.A * r.g[j]; });
    return { L: L / n, grad: g.map((v) => v / n), ratios };
  }
  /** gradient ascent 1 step. gradient norm을 maxNorm으로 자르고 주축 표준편차의 log는 ≥ log(1e-3) */
  function surrogate2Step(p, batch, lr, maxNorm = 5) {
    const s = surrogate2(p, batch), nrm = Math.hypot(...s.grad), f = nrm > maxNorm ? maxNorm / nrm : 1, k = ['mx', 'my', 'u1', 'l21', 'u2'];
    const q = { ...p }; k.forEach((key, j) => { q[key] += lr * f * s.grad[j]; });
    q.u1 = Math.max(Math.log(1e-3), q.u1); q.u2 = Math.max(Math.log(1e-3), q.u2);
    return { p: k.every((key) => Number.isFinite(q[key])) ? q : p, gnorm: nrm };
  }
  /** 마할라노비스 거리² (a − μ)ᵀ Σ⁻¹ (a − μ) */
  function mahal2(ax, ay, p) { const l11 = Math.exp(p.u1), l22 = Math.exp(p.u2), z1 = (ax - p.mx) / l11, z2 = (ay - p.my - p.l21 * z1) / l22; return z1 * z1 + z2 * z2; }

  /** 행동 2개 IS: old/new에서 오른쪽 확률 qo, qn, 보상 rL, rR, batch N */
  function twoActionIS(qo, qn, rL, rR, N) {
    const rhoL = qo < 1 ? (1 - qn) / (1 - qo) : (qn < 1 ? Infinity : NaN), rhoR = qo > 0 ? qn / qo : (qn > 0 ? Infinity : NaN);
    const J = (1 - qn) * rL + qn * rR, Jold = (1 - qo) * rL + qo * rR;
    const m2 = (qo < 1 ? (1 - qo) * (rhoL * rL) ** 2 : 0) + (qo > 0 ? qo * (rhoR * rR) ** 2 : 0);
    const Ew2 = (qo < 1 ? (1 - qo) * rhoL * rhoL : 0) + (qo > 0 ? qo * rhoR * rhoR : 0);
    const mean = (qo < 1 ? (1 - qn) * rL : 0) + (qo > 0 ? qn * rR : 0); // IS 추정량의 기댓값 (old가 덮는 행동만)
    return { rhoL, rhoR, J, Jold, mean, bias: mean - J, varTheory: (m2 - mean * mean) / N, pMissL: qo ** N, pMissR: (1 - qo) ** N, essExpected: N / Ew2, Ew2 };
  }
  function twoActionBatch(qo, qn, rL, rR, N, rng) {
    const t = twoActionIS(qo, qn, rL, rR, N); let nR = 0;
    for (let i = 0; i < N; i++) if (rng() < qo) nR++;
    const nL = N - nR, wL = nL ? t.rhoL : 0, wR = nR ? t.rhoR : 0, sw = nL * wL + nR * wR, sw2 = nL * wL * wL + nR * wR * wR;
    return { nL, nR, est: (nL * wL * rL + nR * wR * rR) / N, naive: (nL * rL + nR * rR) / N, ess: sw2 > 0 ? (sw * sw) / sw2 : 0, sumW: sw, shareL: sw > 0 ? (nL * wL) / sw : 0, shareR: sw > 0 ? (nR * wR) / sw : 0 };
  }
  function twoActionRepeat(qo, qn, rL, rR, N, M, seed) { const rng = makeRng(seed), out = []; for (let m = 0; m < M; m++) out.push(twoActionBatch(qo, qn, rL, rR, N, rng)); return out; }

  /** Rollout buffer 예제: 1D 통로 0..5, 시작 2, 5 도착 시 +1 후 2로 리셋, 그 외 step −0.1. π(→|s) = σ(w·x + b), x = (s − 2.5)/2.5 */
  const BUF = { start: 2, goal: 5, stepR: -0.1, goalR: 1 };
  function bufP(th, s) { return 1 / (1 + Math.exp(-(th.w * ((s - 2.5) / 2.5) + th.b))); }
  function bufLogP(th, s, a) { const p = bufP(th, s); return Math.log(a === 1 ? p : 1 - p); }
  function bufRollout(th, T, seed) {
    const rng = makeRng(seed), out = []; let s = BUF.start;
    for (let t = 0; t < T; t++) {
      const a = rng() < bufP(th, s) ? 1 : 0, s2 = Math.max(0, s + (a ? 1 : -1)), done = s2 === BUF.goal;
      out.push({ s, a, r: done ? BUF.goalR : BUF.stepR, done }); s = done ? BUF.start : s2;
    }
    return out;
  }
  /** 고정 데이터: old log 확률, discounted reward-to-go (episode 경계에서 끊음), advantage = G − 평균 G */
  function bufFreeze(th, tr, gamma) {
    const G = Array(tr.length); let g = 0;
    for (let t = tr.length - 1; t >= 0; t--) { g = tr[t].r + (tr[t].done ? 0 : gamma * g); G[t] = g; }
    const b = G.reduce((s, x) => s + x, 0) / G.length;
    return tr.map((x, t) => ({ ...x, lpOld: bufLogP(th, x.s, x.a), G: G[t], A: G[t] - b }));
  }
  /** 현재 θ로 new log 확률, ratio, gradient (1/T) Σ ρ_t A_t ∇log π */
  function bufEval(th, buf) {
    let gw = 0, gb = 0, L = 0;
    const rows = buf.map((x) => { const lp = bufLogP(th, x.s, x.a), rho = Math.exp(lp - x.lpOld), d = x.a - bufP(th, x.s), xx = (x.s - 2.5) / 2.5; gw += rho * x.A * d * xx; gb += rho * x.A * d; L += rho * x.A; return { ...x, lpNew: lp, rho, rhoA: rho * x.A }; });
    const T = buf.length;
    return { rows, L: L / T, gw: gw / T, gb: gb / T };
  }

  /** PPO clipped 항 min(ρA, clip(ρ, 1−ε, 1+ε)A) */
  function ppoClipTerm(rho, A, eps) { return Math.min(rho * A, Math.min(Math.max(rho, 1 - eps), 1 + eps) * A); }
  /** 1D Gaussian bandit surrogate. eps = null이면 clipping 없음. clip된 항은 gradient 0 */
  function surrogateClip(mu, sigma, muOld, sigOld, samples, eps) {
    let L = 0, gMu = 0, gLs = 0, clipped = 0; const ratios = [];
    samples.forEach(({ a, A }) => {
      const r = Math.exp(gaussLogPdf(a, mu, sigma) - gaussLogPdf(a, muOld, sigOld)), z = (a - mu) / sigma; ratios.push(r);
      const active = eps == null || !((A > 0 && r > 1 + eps) || (A < 0 && r < 1 - eps));
      L += eps == null ? r * A : ppoClipTerm(r, A, eps);
      if (active) { gMu += (r * A * (a - mu)) / (sigma * sigma); gLs += r * A * (z * z - 1); } else clipped++;
    });
    const n = samples.length;
    return { L: L / n, gMu: gMu / n, gLs: gLs / n, ratios, clipFrac: clipped / n };
  }
  function ratioStats(ratios) {
    const n = ratios.length, m = ratios.reduce((s, x) => s + x, 0) / n, v = ratios.reduce((s, x) => s + (x - m) ** 2, 0) / n, s2 = ratios.reduce((s, x) => s + x * x, 0);
    return { mean: m, max: Math.max(...ratios), min: Math.min(...ratios), var: v, ess: s2 > 0 ? (n * m) ** 2 / s2 : 0 };
  }
  /** 1D Gaussian bandit 학습: K번 actor 업데이트마다 새 batch N개 수집 (K = 1이면 on-policy vanilla).
      기록: 실제 J(정확), training surrogate(batch 평균 R + L), 독립 평가(새 샘플 evalM개 평균 보상), ratio 통계, ESS, KL(batch를 모은 policy ‖ 현재) */
  function trainBandit({ U, K, N, lr, mu0, sd0, aStar, w, seed, evalM = 200, eps = null, noise = 0, maxNorm = Infinity }) {
    let mu = mu0, sd = sd0, batch = null, mo = mu0, so = sd0, col = 0;
    const evalRng = makeRng(seed * 7919 + 13), hist = [];
    const rec = (k) => {
      const s = surrogateClip(mu, sd, mo, so, batch, eps), st = ratioStats(s.ratios), mR = batch.reduce((q, x) => q + x.R, 0) / batch.length;
      let ev = 0; for (let i = 0; i < evalM; i++) ev += banditR(mu + sd * randn(evalRng), aStar, w);
      hist.push({ k, mu, sd, J: banditJ(mu, sd, aStar, w), train: mR + s.L, evalJ: ev / evalM, rmean: st.mean, rmax: st.max, rmin: st.min, rvar: st.var, ess: st.ess, kl: gaussKL(mo, so, mu, sd), col, clipFrac: s.clipFrac });
    };
    for (let u = 0; u < U; u++) {
      if (u % K === 0) { mo = mu; so = sd; batch = banditSamples(mu, sd, aStar, w, N, seed * 1000 + col, noise); col++; }
      if (u === 0) rec(0);
      const s = surrogateClip(mu, sd, mo, so, batch, eps), gn = Math.hypot(s.gMu, s.gLs), f = gn > maxNorm ? maxNorm / gn : 1;
      const m2 = mu + lr * f * s.gMu, s2 = Math.max(1e-3, sd * Math.exp(Math.max(-20, Math.min(20, lr * f * s.gLs))));
      if (Number.isFinite(m2) && Number.isFinite(s2)) { mu = m2; sd = s2; }
      rec(u + 1);
    }
    return { hist, collections: col, transitions: col * N };
  }

  /* ---------- Lecture 9 Part 4: PPO clipping lab ---------- */
  function clipRatio(r, eps) { return Math.min(Math.max(r, 1 - eps), 1 + eps); }
  /** 행동 하나의 세 목적함수 값: IS ρA, simple clip(ρ)A, PPO min(ρA, clip(ρ)A) */
  function objTerms(rho, A, eps) { const c = clipRatio(rho, eps) * A, u = rho * A; return { is: u, simple: c, ppo: Math.min(u, c), ppoClipped: c < u }; }
  /** ρ에 대한 미분: IS = A, simple = A (1−ε < ρ < 1+ε) 아니면 0, PPO = clip 항이 선택되면 0 아니면 A */
  function objGrads(rho, A, eps) {
    const inside = rho > 1 - eps && rho < 1 + eps, ppoZero = (A > 0 && rho > 1 + eps) || (A < 0 && rho < 1 - eps);
    return { is: A, simple: inside ? A : 0, ppo: ppoZero ? 0 : A };
  }
  /** 행동 2개 clipped IS: Ĵ_c = (1/N) Σ clip(ρ_i) r_i 의 이론적 평균·편향·분산·MSE (일반 IS와 비교) */
  function clippedISAnalysis(qo, qn, rL, rR, N, eps) {
    const rhoL = (1 - qn) / (1 - qo), rhoR = qn / qo, J = (1 - qn) * rL + qn * rR, cL = clipRatio(rhoL, eps), cR = clipRatio(rhoR, eps);
    const mIS = (1 - qo) * rhoL * rL + qo * rhoR * rR, m2IS = (1 - qo) * (rhoL * rL) ** 2 + qo * (rhoR * rR) ** 2;
    const mC = (1 - qo) * cL * rL + qo * cR * rR, m2C = (1 - qo) * (cL * rL) ** 2 + qo * (cR * rR) ** 2;
    const vIS = (m2IS - mIS * mIS) / N, vC = (m2C - mC * mC) / N;
    return { rhoL, rhoR, cL, cR, J, is: { mean: mIS, bias: mIS - J, var: vIS, mse: (mIS - J) ** 2 + vIS }, clip: { mean: mC, bias: mC - J, var: vC, mse: (mC - J) ** 2 + vC } };
  }
  function clippedISRepeat(qo, qn, rL, rR, N, eps, M, seed) {
    const t = clippedISAnalysis(qo, qn, rL, rR, N, eps), rng = makeRng(seed), is = [], cl = [];
    for (let m = 0; m < M; m++) { let nR = 0; for (let i = 0; i < N; i++) if (rng() < qo) nR++; const nL = N - nR; is.push((nL * t.rhoL * rL + nR * t.rhoR * rR) / N); cl.push((nL * t.cL * rL + nR * t.cR * rR) / N); }
    const st = (a) => { const m = a.reduce((s, x) => s + x, 0) / a.length, v = a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length; return { mean: m, bias: m - t.J, var: v, mse: a.reduce((s, x) => s + (x - t.J) ** 2, 0) / a.length }; };
    return { is, clip: cl, isStat: st(is), clipStat: st(cl) };
  }
  /** Old policy anchoring (설명용 규칙): 좋은 행동 확률을 매 step (1 + c)배 올리려 하고, 기준 policy 대비 ratio > 1 + ε면 그 step의 gradient = 0 */
  function anchoring(p0, c, T, eps) {
    const run = (anchorOld) => {
      const p = [p0], ratioPrev = [1], ratioOld = [1], clipped = [false];
      for (let t = 1; t <= T; t++) {
        const cur = p[t - 1], ref = anchorOld ? p0 : cur, rho = cur / ref; // 이번 step의 gradient를 계산하는 시점의 ratio
        const zero = rho > 1 + eps, next = zero ? cur : Math.min(0.999, cur * (1 + c));
        p.push(next); ratioPrev.push(next / cur); ratioOld.push(next / p0); clipped.push(zero);
      }
      return { p, ratioPrev, ratioOld, clipped };
    };
    return { prev: run(false), old: run(true), free: Array.from({ length: T + 1 }, (_, t) => Math.min(0.999, p0 * (1 + c) ** t)) };
  }
  /** GAE: rewards r[0..H−1], 값 V[0..H−1], 마지막 다음 상태는 terminal (V = 0) */
  function gaeTargets(r, V, gamma, lambda) {
    const H = r.length, Vn = (t) => (t + 1 < H ? V[t + 1] : 0), delta = r.map((x, t) => x + gamma * Vn(t) - V[t]);
    const A = Array(H), G = Array(H); let a = 0, g = 0;
    for (let t = H - 1; t >= 0; t--) { a = delta[t] + gamma * lambda * a; A[t] = a; g = r[t] + gamma * g; G[t] = g; }
    const yTD = r.map((x, t) => x + gamma * Vn(t)), yGAE = A.map((x, t) => x + V[t]), mse = (y) => y.reduce((s, x, t) => s + (V[t] - x) ** 2, 0) / H;
    return { delta, A, G, yTD, yGAE, yMC: G, loss: { td: mse(yTD), gae: mse(yGAE), mc: mse(G) } };
  }
  function entropyDiscrete(p) { return -p.reduce((s, x) => s + (x > 0 ? x * Math.log(x) : 0), 0); }
  function entropyGauss(sigma) { return 0.5 * Math.log(2 * Math.PI * Math.E * sigma * sigma); }
  /** max_p Σ p r + β H(p) 의 해 p = softmax(r / β) (β → 0이면 argmax) */
  function softmaxTemp(r, beta) {
    if (beta <= 1e-9) { const m = Math.max(...r), k = r.filter((x) => x === m).length; return r.map((x) => (x === m ? 1 / k : 0)); }
    const m = Math.max(...r), e = r.map((x) => Math.exp((x - m) / beta)), s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s);
  }
  /** 2D Gaussian 세 목적함수(mode: 'is' | 'simple' | 'ppo') + entropy 보너스 β·H, H = log(2πe) + u1 + u2 */
  function gauss2Entropy(p) { return Math.log(2 * Math.PI * Math.E) + p.u1 + p.u2; }
  function surrogate2Mode(p, batch, mode, eps, beta = 0) {
    const n = batch.length, g = [0, 0, 0, 0, 0], ratios = []; let L = 0, nz = 0;
    batch.forEach((x) => {
      const r = gauss2Grad(x.ax, x.ay, p), rho = Math.exp(r.lp - x.lpOld); ratios.push(rho);
      const o = objTerms(rho, x.A, eps), gr = objGrads(rho, x.A, eps), term = mode === 'is' ? o.is : mode === 'simple' ? o.simple : o.ppo, dr = mode === 'is' ? gr.is : mode === 'simple' ? gr.simple : gr.ppo;
      L += term; if (dr === 0) nz++; else for (let j = 0; j < 5; j++) g[j] += dr * rho * r.g[j]; // dL/dθ = (dL/dρ)·ρ·∇log π
    });
    const grad = g.map((v) => v / n); grad[2] += beta; grad[4] += beta;
    return { L: L / n, obj: L / n + beta * gauss2Entropy(p), grad, ratios, zeroFrac: nz / n };
  }
  function surrogate2ModeStep(p, batch, mode, eps, beta, lr, maxNorm = 1) {
    const s = surrogate2Mode(p, batch, mode, eps, beta), nrm = Math.hypot(...s.grad), f = nrm > maxNorm ? maxNorm / nrm : 1, k = ['mx', 'my', 'u1', 'l21', 'u2'];
    const q = { ...p }; k.forEach((key, j) => { q[key] += lr * f * s.grad[j]; });
    q.u1 = Math.max(Math.log(1e-3), q.u1); q.u2 = Math.max(Math.log(1e-3), q.u2);
    return k.every((key) => Number.isFinite(q[key])) ? q : p;
  }

  /* ---------- Lecture 10: off-policy policy gradient의 이론적 정당화 ---------- */
  /** 데이터 수집 비용: 전체 gradient step S, batch당 step K, batch당 episode E */
  function dataCost(S, K, E) { const cOn = S, cRe = Math.ceil(S / K); return { on: { col: cOn, ep: cOn * E }, re: { col: cRe, ep: cRe * E }, reduction: 1 - cRe / cOn }; }
  /** 2-step MDP: s0에서 a0 ∈ {0 왼쪽, 1 오른쪽} → s1 = a0 (sL, sR), 보상 r0[a0]; s1에서 a1 → 보상 r1[s1][a1], 끝.
      π(1|s) = σ(θ_s), θ = [θ0, θL, θR] */
  const MDP2 = { r0: [0.1, 0], r1: [[0.2, 1.0], [0.6, 0.3]] };
  function sig(x) { return 1 / (1 + Math.exp(-x)); }
  function mdp2Trajs(th) {
    const out = [];
    for (const a0 of [0, 1]) for (const a1 of [0, 1]) {
      const p0 = a0 ? sig(th[0]) : 1 - sig(th[0]), s1 = a0, q = sig(th[1 + s1]), p1 = a1 ? q : 1 - q;
      out.push({ a0, a1, s1, p: p0 * p1, pi: [p0, p1], r: [MDP2.r0[a0], MDP2.r1[s1][a1]] });
    }
    return out;
  }
  function mdp2J(th) { return mdp2Trajs(th).reduce((s, x) => s + x.p * (x.r[0] + x.r[1]), 0); }
  /** ∇log π(a_t|s_t)를 θ 3차원으로 */
  function mdp2GradLog(th, x, t) { const g = [0, 0, 0]; if (t === 0) g[0] = x.a0 - sig(th[0]); else g[1 + x.s1] = x.a1 - sig(th[1 + x.s1]); return g; }
  /** 정확한 ∇J(θ′) (θ′의 분포로 열거) */
  function mdp2GradExact(thN) {
    const g = [0, 0, 0];
    mdp2Trajs(thN).forEach((x) => { for (let t = 0; t < 2; t++) { const gl = mdp2GradLog(thN, x, t), rtg = x.r.slice(t).reduce((a, b) => a + b, 0); for (let j = 0; j < 3; j++) g[j] += x.p * gl[j] * rtg; } });
    return g;
  }
  /** old 데이터(θ의 분포)로 계산한 off-policy gradient. on = {state, action, future}: 각 importance weight를 쓸지 */
  function mdp2GradOff(thO, thN, on) {
    const g = [0, 0, 0], tN = mdp2Trajs(thN);
    mdp2Trajs(thO).forEach((x, i) => {
      const rho = [tN[i].pi[0] / x.pi[0], tN[i].pi[1] / x.pi[1]];
      for (let t = 0; t < 2; t++) {
        const gl = mdp2GradLog(thN, x, t), ws = on.state ? rho.slice(0, t).reduce((a, b) => a * b, 1) : 1, wa = on.action ? rho[t] : 1;
        let fut = 0; for (let tp = t; tp < 2; tp++) fut += x.r[tp] * (on.future ? rho.slice(t + 1, tp + 1).reduce((a, b) => a * b, 1) : 1);
        for (let j = 0; j < 3; j++) g[j] += x.p * gl[j] * ws * wa * fut;
      }
    });
    return g;
  }
  /** 장애물 앞 모바일 로봇: S에서 왼쪽(pL)/오른쪽 → L1/R1에서 빠르게(q)/천천히 → 보상, 끝.
      보상: L1 빠르게 1.0, 천천히 0.6 / R1 빠르게 0.2, 천천히 0.5. 상태 분포 d는 시점 평균 (t = 0: S, t = 1: L1 또는 R1) */
  const ROBOT = { rL: [0.6, 1.0], rR: [0.5, 0.2] };
  function robotV(pi) { const vL = pi.qL * ROBOT.rL[1] + (1 - pi.qL) * ROBOT.rL[0], vR = pi.qR * ROBOT.rR[1] + (1 - pi.qR) * ROBOT.rR[0]; return { vL, vR, J: pi.pL * vL + (1 - pi.pL) * vR }; }
  function robotSurrogate(old, nw) {
    const Vo = robotV(old), Vn = robotV(nw);
    // A^old(S, 왼/오) = V_old(L1/R1) − J_old,  A^old(L1, a) = r(L1, a) − V_old(L1)
    const aS = [Vo.vL - Vo.J, Vo.vR - Vo.J], aL = [ROBOT.rL[0] - Vo.vL, ROBOT.rL[1] - Vo.vL], aR = [ROBOT.rR[0] - Vo.vR, ROBOT.rR[1] - Vo.vR];
    const termS = nw.pL * aS[0] + (1 - nw.pL) * aS[1];
    const inL = (1 - nw.qL) * aL[0] + nw.qL * aL[1], inR = (1 - nw.qR) * aR[0] + nw.qR * aR[1];
    const Lold = Vo.J + termS + old.pL * inL + (1 - old.pL) * inR, exactViaNew = Vo.J + termS + nw.pL * inL + (1 - nw.pL) * inR;
    return { Jold: Vo.J, Jnew: Vn.J, L: Lold, exact: exactViaNew, err: Vn.J - Lold, tv: Math.abs(nw.pL - old.pL) / 2, inL, inR, aS, aL, aR };
  }

  /* ---------- Lecture 10 (2): policy iteration 관점과 performance difference lemma ---------- */
  /** π′ = (1 − β)π + β·greedy, 기대 advantage E_{a~π′}[A^π] */
  function mixGreedy(pi, Q, beta) {
    const V = pi.reduce((s, p, i) => s + p * Q[i], 0), A = Q.map((q) => q - V), g = Q.indexOf(Math.max(...Q));
    const pn = pi.map((p, i) => (1 - beta) * p + (i === g ? beta : 0));
    return { V, A, pn, expA: pn.reduce((s, p, i) => s + p * A[i], 0), Vnew: pn.reduce((s, p, i) => s + p * Q[i], 0) };
  }
  /** telescoping: V[0..n−1], 이후는 종료(0). 두 합과 연속 차이 표현 */
  function telescope(V, g) {
    const n = V.length, Vx = (t) => (t < n ? V[t] : 0);
    let s1 = 0, s2 = 0, s3 = 0; const terms = [];
    for (let t = 0; t < n; t++) { s1 += g ** t * Vx(t); if (t >= 1) s2 += g ** t * Vx(t); const d = g ** t * (g * Vx(t + 1) - Vx(t)); s3 += d; terms.push(d); }
    return { sum0: s1, sum1: s2, diff: s1 - s2, shifted: s3, terms };
  }
  /** 접근·파지 로봇 (γ = 1): s0에서 접근 p → s1, 포기 → 0 끝. s1에서 파지 q → 10 끝, 포기 → 0 끝 */
  function pdlRobot(pO, qO, pN, qN) {
    const V1 = 10 * qO, V0 = pO * V1, A0 = [V1 - V0, 0 - V0], A1 = [10 - V1, 0 - V1]; // [접근, 포기], [파지, 포기]
    const Jo = V0, Jn = 10 * pN * qN, e0 = pN * A0[0] + (1 - pN) * A0[1], e1 = qN * A1[0] + (1 - qN) * A1[1];
    return { V0, V1, A0, A1, Jo, Jn, direct: Jn - Jo, e0, e1, pdl: e0 + pN * e1, noVisit: e0 + e1, oldDist: e0 + pO * e1, visitNew: pN, visitOld: pO };
  }

  /** 0..t 구간의 평균 ε (사다리꼴 적분) */
  function epsilonAverage(t, eps0, epsF, T, kind, n = 400) {
    if (t <= 0) return epsilonSchedule(0, eps0, epsF, T, kind);
    let s = 0;
    for (let i = 0; i <= n; i++) s += (i === 0 || i === n ? 0.5 : 1) * epsilonSchedule((t * i) / n, eps0, epsF, T, kind);
    return s / n;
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

  /* ================================================================ Lecture 10 (3): bound, KL, PPO-KL, natural gradient, TRPO */
  /** 상태 분포 bound (슬라이드 11). old는 deterministic, new는 확률 eps로 다른 행동.
   *  world 'cliff': 한 번 벗어나면 돌아오지 못함 / 'lane': 차선 유지, old가 중앙으로 되돌림 (offset −3..3) */
  function distBound(eps, H, world) {
    const n = 7, c = 3; let p = Array(n).fill(0); p[c] = 1;
    const old = p.slice(), rows = [];
    for (let t = 0; t <= H; t++) {
      rows.push({ t, tv: tvDistance(p, old), exact: 1 - Math.pow(1 - eps, t), linear: eps * t, p: p.slice() });
      const q = Array(n).fill(0);
      p.forEach((m, i) => {
        if (i === c) { q[c] += m * (1 - eps); q[c - 1] += (m * eps) / 2; q[c + 1] += (m * eps) / 2; return; }
        const s = Math.sign(i - c), out = clamp(i + s, 0, n - 1);
        if (world === 'cliff') { q[out] += m; return; }
        q[i - s] += m * (1 - eps); q[out] += m * eps;
      });
      p = q;
    }
    return { rows, old, n, c };
  }

  /** 두 이산 분포를 seed로 정렬하는 세 방법의 불일치 확률 (슬라이드 12) */
  function couplings(P, Q) {
    const tv = tvDistance(P, Q), agreeInd = P.reduce((s, p, i) => s + p * Q[i], 0);
    const cum = (v) => { let a = 0; return v.map((x) => [a, (a += x)]); };
    const cp = cum(P), cq = cum(Q);
    const agreeCdf = P.reduce((s, _, i) => s + Math.max(0, Math.min(cp[i][1], cq[i][1]) - Math.max(cp[i][0], cq[i][0])), 0);
    return { tv, independent: 1 - agreeInd, cdf: 1 - agreeCdf, maximal: tv };
  }
  /** 정렬 방법별 (old 행동, new 행동) 구간: [{u0,u1,a}] — 'cdf'와 'maximal'은 같은 seed u를 공유한다 */
  function couplingSegments(P, Q, method) {
    const seg = (v) => { let a = 0; return v.map((x, i) => ({ a: i, u0: a, u1: (a += x) })); };
    if (method !== 'maximal') return { old: seg(P), nw: seg(Q) };
    const m = P.map((p, i) => Math.min(p, Q[i])), common = seg(m), base = m.reduce((a, b) => a + b, 0);
    const rest = (v) => { let a = base; return v.map((x, i) => ({ a: i, u0: a, u1: (a += x - m[i]) })); };
    return { old: common.concat(rest(P)).filter((s) => s.u1 - s.u0 > 1e-12), nw: common.concat(rest(Q)).filter((s) => s.u1 - s.u0 > 1e-12) };
  }
  function couplingAct(segs, u) { for (const s of segs) if (u < s.u1) return s.a; return segs[segs.length - 1].a; }

  /** 목적함수 하한 (슬라이드 13): 5-state 복도, 오른쪽 끝 보상 1. new = (1−x)·old + x·target */
  const LB = { nS: 5, H: 8, rmax: 1, slip: 0.1, old: 0.5, target: 1 };
  function lbStep(s, a) { const g = a === 1 ? Math.min(LB.nS - 1, s + 1) : Math.max(0, s - 1); return [[g, 1 - LB.slip], [s, LB.slip]]; }
  function lbReward(s) { return s === LB.nS - 1 ? 1 : 0; }
  function lbSolve(pr) {
    const { nS, H } = LB, V = Array.from({ length: H + 1 }, () => Array(nS).fill(0)), Q = [];
    for (let t = H - 1; t >= 0; t--) { Q[t] = []; for (let s = 0; s < nS; s++) { Q[t][s] = [0, 1].map((a) => lbReward(s) + lbStep(s, a).reduce((z, [g, p]) => z + p * V[t + 1][g], 0)); V[t][s] = pr * Q[t][s][1] + (1 - pr) * Q[t][s][0]; } }
    const d = [Array(nS).fill(0)]; d[0][0] = 1;
    for (let t = 0; t < H - 1; t++) { const q = Array(nS).fill(0); d[t].forEach((m, s) => [[0, 1 - pr], [1, pr]].forEach(([a, w]) => lbStep(s, a).forEach(([g, p]) => { q[g] += m * w * p; }))); d.push(q); }
    return { V, Q, d, J: V[0][0] };
  }
  const LB_OLD = lbSolve(LB.old);
  function lowerBound(x) {
    const { nS, H, rmax } = LB, pr = (1 - x) * LB.old + x * LB.target, nw = lbSolve(pr), o = LB_OLD, eps = Math.abs(pr - LB.old);
    let abar = 0, exact = 0, penTight = 0, penWorst = 0;
    for (let t = 0; t < H; t++) {
      const f = []; for (let s = 0; s < nS; s++) f.push(pr * o.Q[t][s][1] + (1 - pr) * o.Q[t][s][0] - o.V[t][s]);
      abar += dot(o.d[t], f); exact += dot(nw.d[t], f);
      penTight += 2 * eps * t * Math.max(...f.map(Math.abs)); penWorst += 2 * eps * t * H * rmax;
    }
    return { x, eps, gain: nw.J - o.J, exact, abar, lowTight: abar - penTight, lowWorst: abar - penWorst, penTight, penWorst };
  }

  /** old = N(0,1), new = N(mu, s): TV(수치 적분), KL 양방향, Pinsker bound √(KL/2) */
  function klTv(mu, s) {
    let tv = 0; const lo = Math.min(-8, mu - 8 * s), hi = Math.max(8, mu + 8 * s), n = 4000, h = (hi - lo) / n;
    for (let i = 0; i < n; i++) { const a = lo + (i + 0.5) * h; tv += Math.abs(Math.exp(gaussLogPdf(a, 0, 1)) - Math.exp(gaussLogPdf(a, mu, s))) * h; }
    const kl = gaussKL(0, 1, mu, s), rev = gaussKL(mu, s, 0, 1);
    return { tv: tv / 2, kl, rev, pinsker: Math.sqrt(kl / 2) };
  }
  /** old 샘플 N개로 KL(old‖new) 추정: 평균[log old − log new] */
  function klSample(mu, s, N, seed) {
    const rng = makeRng(seed), a = Array.from({ length: N }, () => randn(rng)), m = a.reduce((x, y) => x + y, 0) / N;
    const est = a.reduce((z, v) => z + gaussLogPdf(v, 0, 1) - gaussLogPdf(v, mu, s), 0) / N;
    return { a, est, nll: -a.reduce((z, v) => z + gaussLogPdf(v, mu, s), 0) / N, mean: m, sd: Math.sqrt(a.reduce((z, v) => z + (v - m) ** 2, 0) / N) };
  }

  /** PPO-KL의 바깥 반복 (슬라이드 19–22). 1-step bandit, r(a) = −c(a − goal)², 기댓값은 정확히 계산 */
  function ppoKlRun(o) {
    const { eps, K, beta0, alpha, adapt, iters, lr = 0.02, goal = 4, c = 0.25, mu0 = 0, s0 = 1, sMin = 0.15 } = o;
    let mu = mu0, s = s0, beta = beta0; const J = (m, q) => -c * ((m - goal) ** 2 + q * q);
    const rows = [{ it: 0, mu, s, beta, kl: null, J: J(mu, s) }];
    for (let it = 1; it <= iters; it++) {
      let m = mu, l = Math.log(s);
      for (let k = 0; k < K; k++) {
        const v = Math.exp(2 * l), gm = -2 * c * (m - goal) - (beta * (m - mu)) / v, gl = -2 * c * v - beta * (1 - (s * s + (m - mu) ** 2) / v);
        const st = lr / (1 + (lr * beta) / v + lr * beta * 2);
        m += st * gm; l = Math.max(Math.log(sMin), l + st * gl);
      }
      const kl = gaussKL(mu, s, m, Math.exp(l)), used = beta;
      if (adapt) beta = Math.max(0, beta + alpha * (kl - eps));
      mu = m; s = Math.exp(l); rows.push({ it, mu, s, beta: used, next: beta, kl, J: J(mu, s) });
    }
    return rows;
  }

  /** 2차원 natural gradient (슬라이드 26–28). 민감도 a, b와 회전각 phi로 F를 만든다 */
  function natural2d(a, b, phi, gAng, eps) {
    const cs = Math.cos(phi), sn = Math.sin(phi), F = [[a * cs * cs + b * sn * sn, (a - b) * cs * sn], [(a - b) * cs * sn, a * sn * sn + b * cs * cs]];
    const g = [Math.cos(gAng), Math.sin(gAng)], det = F[0][0] * F[1][1] - F[0][1] ** 2;
    const inv = [[F[1][1] / det, -F[0][1] / det], [-F[0][1] / det, F[0][0] / det]], mul = (M, v) => [M[0][0] * v[0] + M[0][1] * v[1], M[1][0] * v[0] + M[1][1] * v[1]];
    const Fg = mul(inv, g), gFig = dot(g, Fg), gFg = dot(g, mul(F, g)), kl = (d) => 0.5 * dot(d, mul(F, d));
    const al = Math.sqrt((2 * eps) / gFig), alSlide = Math.sqrt((2 * eps) / gFg), van = g.map((x) => x * Math.sqrt(eps)), nat = Fg.map((x) => x * al);
    const vk = kl(van), vs = van.map((x) => x * Math.sqrt(eps / vk));
    return { F, g, al, alSlide, van, nat, vanKL: vk, natKL: kl(nat), slideKL: kl(Fg.map((x) => x * alSlide)), vanScaled: vs, gainNat: dot(g, nat), gainVanScaled: dot(g, vs), gainVan: dot(g, van) };
  }

  /** 슬라이드 29의 1차원 문제: r = −s² − a², a ~ N(ks, σ²), s′ = s + a, discount γ, E[s₀²] = S0. 정확한 gradient와 Fisher */
  function lqr1(k, sg, S0, gamma) {
    const q = 1 - gamma * (1 + k) ** 2; if (q <= 0) return null;
    const P = (1 + k * k) / q, dP = (2 * k * q + (1 + k * k) * 2 * gamma * (1 + k)) / (q * q), n = sg * sg / (1 - gamma);
    const D = (S0 + gamma * n) / q, J = -(P * S0 + n * (1 + gamma * P));
    const g = [-dP * (S0 + gamma * n), (-2 * sg * (1 + gamma * P)) / (1 - gamma)];
    const F = [((1 - gamma) * D) / (sg * sg), 2 / (sg * sg)];
    return { J, P, g, F, nat: [g[0] / F[0], g[1] / F[1]] };
  }
  function lqrKstar(gamma) { let a = -1, b = 0; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (lqr1(m, 1, 1, gamma).g[0] > 0) a = m; else b = m; } return (a + b) / 2; }
  /** 같은 출발점에서 vanilla(파라미터 거리 고정)와 natural(KL 고정)을 n step */
  function lqrPath(k, sg, S0, gamma, n, mode, size) {
    const out = [[k, sg]], sMin = 0.01;
    for (let i = 0; i < n; i++) {
      const r = lqr1(k, sg, S0, gamma); if (!r) break; let d;
      if (mode === 'vanilla') { const L = Math.hypot(r.g[0], r.g[1]); if (L < 1e-12) break; d = r.g.map((x) => (x / L) * size); }
      else { const q = r.g[0] * r.nat[0] + r.g[1] * r.nat[1]; if (q < 1e-14) break; const a = Math.sqrt((2 * size) / q); d = r.nat.map((x) => x * a); }
      k = clamp(k + d[0], -1.95, -0.02); sg = clamp(sg + d[1], sMin, 1); out.push([k, sg]);
    }
    return out;
  }

  /** 같은 batch 하나로 PPO-clip, PPO-KL, 제약 없음(K step)과 TRPO(1 step) 비교 (슬라이드 30–33) */
  const CMP = { goal: 2, w: 0.8 };
  function cmpJ(m, s) { const v = CMP.w ** 2 + s * s; return Math.sqrt(CMP.w ** 2 / v) * Math.exp(-((m - CMP.goal) ** 2) / (2 * v)); }
  function cmpRun(o) {
    const { K, lr, clip, beta, eps, N, seed } = o, rng = makeRng(seed), a = Array.from({ length: N }, () => randn(rng));
    const r = a.map((x) => Math.exp(-((x - CMP.goal) ** 2) / (2 * CMP.w ** 2))), rm = r.reduce((x, y) => x + y, 0) / N, rs = Math.sqrt(r.reduce((z, x) => z + (x - rm) ** 2, 0) / N) || 1;
    const A = r.map((x) => (x - rm) / rs), lo = a.map((x) => gaussLogPdf(x, 0, 1)), rec = (m, l) => ({ mu: m, s: Math.exp(l), kl: gaussKL(0, 1, m, Math.exp(l)), J: cmpJ(m, Math.exp(l)) });
    const run = (kind) => {
      let m = 0, l = 0; const rows = [rec(m, l)];
      for (let k = 0; k < K; k++) {
        const s = Math.exp(l); let gm = 0, gl = 0;
        for (let i = 0; i < N; i++) {
          const z = (a[i] - m) / s, sm = z / s, sl = z * z - 1, rho = Math.exp(gaussLogPdf(a[i], m, s) - lo[i]);
          let w = rho * A[i]; if (kind === 'clip' && ((A[i] >= 0 && rho > 1 + clip) || (A[i] < 0 && rho < 1 - clip))) w = 0;
          if (kind === 'kl') w += beta;
          gm += (w * sm) / N; gl += (w * sl) / N;
        }
        const L = Math.hypot(gm, gl), f = L > 5 ? 5 / L : 1;
        m += lr * gm * f; l = Math.max(Math.log(0.05), l + lr * gl * f); rows.push(rec(m, l));
      }
      return rows;
    };
    const g = [0, 0]; a.forEach((x, i) => { g[0] += (A[i] * x) / N; g[1] += (A[i] * (x * x - 1)) / N; });
    const nat = [g[0], g[1] / 2], q = g[0] * nat[0] + g[1] * nat[1], al = q > 1e-14 ? Math.sqrt((2 * eps) / q) : 0;
    return { a, A, none: run('none'), clip: run('clip'), kl: run('kl'), trpo: rec(al * nat[0], al * nat[1]), J0: cmpJ(0, 1) };
  }

  /* ================================================================ Lecture 11: latent variable models, variational inference */
  function logSumExp(a) { const m = Math.max(...a); return m === -Infinity ? m : m + Math.log(a.reduce((s, v) => s + Math.exp(v - m), 0)); }
  function normPdf(x, m, s) { return Math.exp(gaussLogPdf(x, m, s)); }

  /** 나무를 왼쪽(z = L, 평균 −m) 또는 오른쪽(z = R, 평균 +m)으로 도는 로봇. y = 나무 옆을 지날 때의 좌우 위치 */
  function treeMixture(y, w, m, s) {
    const lL = w > 0 ? Math.log(w) + gaussLogPdf(y, -m, s) : -Infinity, lR = w < 1 ? Math.log(1 - w) + gaussLogPdf(y, m, s) : -Infinity;
    const lp = logSumExp([lL, lR]), mean = m * (1 - 2 * w), sd = Math.sqrt(s * s + m * m * 4 * w * (1 - w));
    return { joint: [Math.exp(lL), Math.exp(lR)], p: Math.exp(lp), logp: lp, post: [Math.exp(lL - lp), Math.exp(lR - lp)], single: { mean, sd } };
  }
  /** 구간 [−h, h] 안에 있을 확률: mixture와 단일 Gaussian (사다리꼴 적분) */
  function treeHitProb(w, m, s, h, n = 400) {
    const g = treeMixture(0, w, m, s).single; let a = 0, b = 0;
    for (let i = 0; i <= n; i++) { const y = -h + (2 * h * i) / n, k = (i === 0 || i === n ? 0.5 : 1) * (2 * h) / n; a += k * treeMixture(y, w, m, s).p; b += k * normPdf(y, g.mean, g.sd); }
    return { mixture: a, single: b };
  }

  /** z ~ N(0,1), x|z ~ N(μ(z), s²), μ(z) = 2·tanh(b·z) + c·z 의 p(x) (수치 적분) */
  function decoderMean(z, b, c) { return 2 * Math.tanh(b * z) + c * z; }
  function pushforward(b, c, s, xs, n = 600) {
    const Z = 6, h = (2 * Z) / n, mu = [], w = [];
    for (let i = 0; i <= n; i++) { const z = -Z + i * h; mu.push(decoderMean(z, b, c)); w.push((i === 0 || i === n ? 0.5 : 1) * h * normPdf(z, 0, 1)); }
    const p = xs.map((x) => mu.reduce((a, m, i) => a + w[i] * normPdf(x, m, s), 0));
    let peaks = 0; for (let i = 1; i < p.length - 1; i++) if (p[i] > p[i - 1] && p[i] >= p[i + 1] && p[i] > 1e-6) peaks++;
    return { p, peaks };
  }
  function pushforwardSamples(b, c, s, N, seed) { const r = makeRng(seed); return Array.from({ length: N }, () => { const z = randn(r), mu = decoderMean(z, b, c); return { z, mu, x: mu + s * randn(r) }; }); }

  /** z ~ N(0,1), x|z ~ N(z, s²). p(x) = N(0, 1 + s²)가 정답. prior sample N개로 p(x)를 추정한 뒤 log를 씌우는 실험을 M번 */
  function logEstimate(x, s, N, M, seed) {
    const r = makeRng(seed), logs = []; let sp = 0;
    for (let k = 0; k < M; k++) { const a = []; for (let j = 0; j < N; j++) a.push(gaussLogPdf(x, randn(r), s)); const l = logSumExp(a) - Math.log(N); logs.push(l); sp += Math.exp(l); }
    const truth = gaussLogPdf(x, 0, Math.sqrt(1 + s * s)), mean = logs.reduce((a, b) => a + b, 0) / M;
    return { logs, truth, pTruth: Math.exp(truth), pMean: sp / M, mean, bias: mean - truth };
  }

  function jensen(y1, y2, w) { const Ey = w * y1 + (1 - w) * y2, logE = Math.log(Ey), Elog = w * Math.log(y1) + (1 - w) * Math.log(y2); return { Ey, logE, Elog, gap: logE - Elog }; }

  /** 링크 길이 1인 2-link 팔. z = 팔꿈치 각도(rad), 손까지의 거리 = |1 + e^{iz}| = 2cos(z/2). z ~ N(0,1), x|z ~ N(2cos(z/2), s²) */
  const ARM = { s: 0.2, Z: 8, n: 1600 };
  function armReach(z) { return 2 * Math.cos(z / 2); }
  function armLogJoint(x, z, s = ARM.s) { return gaussLogPdf(z, 0, 1) + gaussLogPdf(x, armReach(z), s); }
  function armLogJointGrad(x, z, s = ARM.s) { return -z + ((x - armReach(z)) / (s * s)) * -Math.sin(z / 2); }
  function armPosterior(x, s = ARM.s) {
    const h = (2 * ARM.Z) / ARM.n, z = [], lj = [];
    for (let i = 0; i <= ARM.n; i++) { const v = -ARM.Z + i * h; z.push(v); lj.push(armLogJoint(x, v, s)); }
    const logp = logSumExp(lj) + Math.log(h);
    return { z, logp, post: lj.map((l) => Math.exp(l - logp)) };
  }
  const EPS_NODES = (() => { const a = []; for (let i = 0; i <= 480; i++) { const e = -6 + i / 40; a.push([e, normPdf(e, 0, 1) / 40]); } const t = a.reduce((s, v) => s + v[1], 0); return a.map(([e, w]) => [e, w / t]); })();
  /** q = N(mu, sd²)일 때 ℒ = E_q[log p(x,z)] + ℋ(q), KL = log p(x) − ℒ 와 직접 적분한 KL, μ·log σ에 대한 gradient */
  function armElbo(x, mu, sd, s = ARM.s, logp = armPosterior(x, s).logp) {
    let first = 0, gm = 0, gl = 0, klDirect = 0;
    EPS_NODES.forEach(([e, w]) => { const z = mu + sd * e, lj = armLogJoint(x, z, s), g = armLogJointGrad(x, z, s); first += w * lj; gm += w * g; gl += w * g * sd * e; klDirect += w * (gaussLogPdf(z, mu, sd) - (lj - logp)); });
    const H = entropyGauss(sd);
    return { first, H, elbo: first + H, logp, kl: logp - first - H, klDirect, gMu: gm, gLsFirst: gl, gLs: gl + 1 };
  }
  /** entropy 계수 c(0 또는 1)로 E_q[log p(x,z)] + c·ℋ(q)를 gradient ascent. sd 하한 floor */
  function armFitQ(x, mu0, sd0, c, steps, { lr = 0.02, clip = 5, floor = 0.02, s = ARM.s } = {}) {
    const logp = armPosterior(x, s).logp, out = []; let mu = mu0, sd = sd0;
    const cl = (v) => Math.max(-clip, Math.min(clip, v));
    for (let k = 0; k <= steps; k++) { const r = armElbo(x, mu, sd, s, logp); out.push({ k, mu, sd, ...r }); mu += lr * cl(r.gMu); sd = Math.max(floor, sd * Math.exp(lr * cl(r.gLsFirst + c))); }
    return out;
  }

  /** 두 Gaussian(비중 0.5씩, 분산 s² 고정)의 평균 θ = [θL, θR]를 q와 번갈아 학습. q[i] = q_i(z = L) */
  function altEval(data, th, q, s) {
    let logp = 0, L = 0;
    const post = data.map((x, i) => {
      const a = Math.log(0.5) + gaussLogPdf(x, th[0], s), b = Math.log(0.5) + gaussLogPdf(x, th[1], s), lp = logSumExp([a, b]), qi = q[i];
      logp += lp; L += (qi > 0 ? qi * (a - Math.log(qi)) : 0) + (qi < 1 ? (1 - qi) * (b - Math.log(1 - qi)) : 0); return Math.exp(a - lp);
    });
    return { logp, L, kl: logp - L, post };
  }
  function altQStep(data, th, q, s, eta) { const p = altEval(data, th, q, s).post; return q.map((v, i) => (1 - eta) * v + eta * p[i]); }
  function altThetaStep(data, th, q) {
    const wL = q.reduce((a, b) => a + b, 0), wR = q.length - wL, mL = data.reduce((a, x, i) => a + q[i] * x, 0), mR = data.reduce((a, x, i) => a + (1 - q[i]) * x, 0);
    return [wL > 1e-9 ? mL / wL : th[0], wR > 1e-9 ? mR / wR : th[1]];
  }

  /* ================================================================ Lecture 12: amortized VI, VAE, diffusion, control as inference */
  /** z ~ N(0,1), x|z ~ N(z, s²): posterior와 log p(x)를 정확히 아는 모델 */
  function lgPosterior(x, s) { const c = 1 / (s * s) + 1; return { mean: x / (s * s) / c, sd: Math.sqrt(1 / c), logp: gaussLogPdf(x, 0, Math.sqrt(1 + s * s)) }; }
  function lgElbo(x, mu, sd, s) {
    const rec = -0.5 * Math.log(2 * Math.PI * s * s) - ((x - mu) ** 2 + sd * sd) / (2 * s * s), prior = -0.5 * Math.log(2 * Math.PI) - (mu * mu + sd * sd) / 2, H = entropyGauss(sd), logp = lgPosterior(x, s).logp;
    return { rec, prior, H, klPrior: gaussKL(mu, sd, 0, 1), elbo: rec + prior + H, logp, gap: logp - rec - prior - H };
  }
  /** q를 저장하는 세 방법. each: 데이터마다 (μ_i, σ_i), shared: 하나, encoder: μ = w·x + b, σ 공통 (gradient ascent K step) */
  function amortFit(data, s, method, K) {
    const n = data.length, c = 1 / (s * s) + 1; let q, phi = null, params;
    if (method === 'each') { q = (x) => { const p = lgPosterior(x, s); return { mu: p.mean, sd: p.sd }; }; params = 2 * n; }
    else if (method === 'shared') { const m = data.reduce((a, x) => a + lgPosterior(x, s).mean, 0) / n; q = () => ({ mu: m, sd: Math.sqrt(1 / c) }); params = 2; }
    else {
      let w = 0, b = 0, l = 0; const lr = 0.5 / (c * Math.max(1, data.reduce((a, x) => a + x * x, 0) / n));
      for (let k = 0; k < K; k++) { let gw = 0, gb = 0; data.forEach((x) => { const g = (x - (w * x + b)) / (s * s) - (w * x + b); gw += (g * x) / n; gb += g / n; }); const gl = 1 - Math.exp(2 * l) * c; w += lr * gw; b += lr * gb; l += lr * gl; }
      phi = { w, b, sd: Math.exp(l) }; q = (x) => ({ mu: w * x + b, sd: Math.exp(l) }); params = 3;
    }
    const rows = data.map((x) => { const v = q(x); return { x, ...v, ...lgElbo(x, v.mu, v.sd, s), post: lgPosterior(x, s) }; }), avg = (k) => rows.reduce((a, r) => a + r[k], 0) / n;
    return { rows, q, phi, params, elbo: avg('elbo'), logp: avg('logp'), gap: avg('gap') };
  }

  /** J(μ) = E_{z~N(μ,σ²)}[r(z)], r(z) = log p(x|z) + log p(z) 의 μ-gradient를 M개 샘플로 추정하는 실험을 R번 */
  function gradCompare({ x, s, mu, sd, M, R, seed, baseline }) {
    const rng = makeRng(seed), r = (z) => gaussLogPdf(x, z, s) + gaussLogPdf(z, 0, 1), dr = (z) => (x - z) / (s * s) - z, e = lgElbo(x, mu, sd, s), b = baseline ? e.rec + e.prior : 0, pg = [], rp = [];
    for (let k = 0; k < R; k++) { let a = 0, c = 0; for (let j = 0; j < M; j++) { const z = mu + sd * randn(rng); a += ((z - mu) / (sd * sd)) * (r(z) - b); c += dr(z); } pg.push(a / M); rp.push(c / M); }
    const st = (v) => { const t = meanVar(v); return { mean: t.mean, sd: Math.sqrt(t.var) }; }, c = 1 / (s * s) + 1;
    // r(μ+σε) = r0 + g·σε − cσ²ε²/2 이므로 PG 한 샘플 (ε/σ)(r − b)의 분산은 정확히 계산된다
    const g = dr(mu), r0 = r(mu) - b, A = -(c * sd * sd) / 2, varPg = (r0 * r0 + 6 * r0 * A + 15 * A * A + 3 * g * g * sd * sd) / (sd * sd) - g * g;
    return { pg, rp, truth: g, pgS: st(pg), rpS: st(rp), sdPg: Math.sqrt(varPg / M), sdRp: Math.sqrt((c * c * sd * sd) / M) };
  }

  /** VAE 계산 그래프 한 번: encoder μ = w·x, σ → z = μ + εσ → decoder 평균 a·z, 표준편차 s. forward와 backward */
  function vaeGraph({ x, w, sd, eps, a, s }) {
    const mu = w * x, z = mu + eps * sd, xhat = a * z, rec = gaussLogPdf(x, xhat, s), kl = gaussKL(mu, sd, 0, 1);
    const dz = (a * (x - xhat)) / (s * s), dMuRec = dz, dSdRec = eps * dz, dMuKl = -mu, dSdKl = -(sd - 1 / sd);
    const recExact = -0.5 * Math.log(2 * Math.PI * s * s) - ((x - a * mu) ** 2 + a * a * sd * sd) / (2 * s * s), logp = gaussLogPdf(x, 0, Math.sqrt(a * a + s * s));
    return { mu, sd, eps, z, xhat, rec, kl, elbo: rec - kl, elboExact: recExact - kl, logp, dz, dMuRec, dSdRec, dMuKl, dSdKl, dMu: dMuRec + dMuKl, dSd: dSdRec + dSdKl, dW: (dMuRec + dMuKl) * x, dA: (z * (x - xhat)) / (s * s) };
  }

  /** 데이터 5개짜리 작은 VAE. q_i = N(μ_i, σ_i²), decoder 평균은 그때그때 최적값 m(z) = Σ q_j x_j / Σ q_j, 출력 표준편차 s 고정.
   *  목적함수: 평균_i [E_q log N(x_i; m(z), s²) − w·KL(q_i ‖ N(0,1))] (w = 1이 강의의 ℒ) */
  const VAE5 = { x: [-2, -1, 0, 1, 2], s: 0.5, lo: -8, hi: 8, n: 400 };
  function vae5Eval(mu, sd, w) {
    const { x, s, lo, hi, n } = VAE5, h = (hi - lo) / n, K = x.length, z = [], m = [], agg = [], Q = x.map(() => []);
    for (let i = 0; i <= n; i++) { const zz = lo + i * h, lq = x.map((_, k) => gaussLogPdf(zz, mu[k], sd[k])), t = logSumExp(lq); let mm = 0; lq.forEach((l, k) => { Q[k].push(Math.exp(l)); mm += Math.exp(l - t) * x[k]; }); z.push(zz); m.push(mm); agg.push(Math.exp(t) / K); }
    let rec = 0, mse = 0, kl = 0, hole = 0; const gMu = [], gLs = [];
    for (let k = 0; k < K; k++) {
      let gm = 0, gl = 0;
      for (let i = 0; i <= n; i++) {
        const q = Q[k][i] * h, d = x[k] - m[i], f = -(d * d) / (2 * s * s), u = (z[i] - mu[k]) / sd[k]; mse += (q * d * d) / K; rec += (q * (f - 0.5 * Math.log(2 * Math.PI * s * s))) / K;
        gm += (q * f * u) / sd[k]; gl += q * f * (u * u - 1);
      }
      kl += gaussKL(mu[k], sd[k], 0, 1) / K; gMu.push(gm - w * mu[k]); gLs.push(gl - w * (sd[k] * sd[k] - 1));
    }
    z.forEach((v, i) => { const p = normPdf(v, 0, 1); if (agg[i] < 0.1 * p) hole += p * h; });
    return { z, m, agg, rec, rmse: Math.sqrt(mse), kl, elbo: rec - kl, obj: rec - w * kl, hole, gMu, gLs };
  }
  function vae5Train(w, steps = 1200, lr = 0.02) {
    let mu = VAE5.x.map((x) => 0.4 * x), sd = VAE5.x.map(() => 0.5);
    for (let t = 0; t < steps; t++) { const r = vae5Eval(mu, sd, w), c = (g) => clamp(g, -3, 3); mu = mu.map((v, k) => v + lr * c(r.gMu[k])); sd = sd.map((v, k) => clamp(v * Math.exp(lr * c(r.gLs[k])), 0.05, 3)); }
    return { mu, sd, ...vae5Eval(mu, sd, w) };
  }

  /** Conditional VAE policy. 상태 tree: decoder 평균 tanh(k·z), 상태 open: 평균 0. 행동 = 옆으로 비키는 거리 y */
  const CV = { k: 4, s: 0.4, sOpen: 0.2 };
  function cvMean(state, z) { return state === 'tree' ? Math.tanh(CV.k * z) : 0; }
  function cvSd(state) { return state === 'tree' ? CV.s : CV.sOpen; }
  function cvElbo(state, y, mu, sd) { let rec = 0; EPS_NODES.forEach(([e, w]) => { rec += w * gaussLogPdf(y, cvMean(state, mu + sd * e), cvSd(state)); }); const kl = gaussKL(mu, sd, 0, 1); return { rec, kl, elbo: rec - kl }; }
  function cvLogp(state, y) { const v = []; EPS_NODES.forEach(([e, w]) => v.push(Math.log(w) + gaussLogPdf(y, cvMean(state, e), cvSd(state)))); return logSumExp(v); }
  /** 가장 좋은 Gaussian q(z|state, y): 좁혀 가는 격자 탐색 */
  function cvEncode(state, y) {
    let best = null, cm = 0, cs = 0.8, rm = 2, rs = 0.75;
    for (let it = 0; it < 6; it++) { const m0 = cm, s0 = cs; for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) { const m = m0 + (rm * i) / 10, sd = s0 + (rs * j) / 10; if (sd < 0.03) continue; const r = cvElbo(state, y, m, sd); if (!best || r.elbo > best.elbo + 1e-12) best = { mu: m, sd, ...r }; } cm = best.mu; cs = best.sd; rm /= 4; rs /= 4; }
    return { ...best, logp: cvLogp(state, y) };
  }
  function cvHit(state, h = 0.3) { let p = 0; const n = 200; for (let i = 0; i <= n; i++) p += ((i === 0 || i === n ? 0.5 : 1) * 2 * h / n) * Math.exp(cvLogp(state, -h + (2 * h * i) / n)); return p; }
  /** 전체 행동 분포와 평균·분산이 같은 Gaussian 하나 */
  function cvSingle(state, h = 0.3) { let v = 0; EPS_NODES.forEach(([e, w]) => { v += w * cvMean(state, e) ** 2; }); const sd = Math.sqrt(v + cvSd(state) ** 2); let p = 0; const n = 200; for (let i = 0; i <= n; i++) p += ((i === 0 || i === n ? 0.5 : 1) * 2 * h / n) * normPdf(-h + (2 * h * i) / n, 0, sd); return { sd, hit: p }; }
  function cvSamples(state, N, seed) { const r = makeRng(seed); return Array.from({ length: N }, () => { const z = randn(r), m = cvMean(state, z); return { z, m, y: m + cvSd(state) * randn(r) }; }); }

  /** 1차원 diffusion. 행동 a0 ~ ½N(−1, d²) + ½N(1, d²), a_τ = √ᾱ a0 + √(1−ᾱ) ε. 정확한 E[a0|a_τ]로 N번 거꾸로 걷는다 (DDPM, 분산은 q의 posterior) */
  const DIFF = { d: 0.15 };
  function diffAbar(tau) { return Math.cos((Math.PI / 2) * 0.99 * tau) ** 2; }
  function diffDenoise(a, ab) {
    const v = ab * DIFF.d ** 2 + 1 - ab, r = Math.sqrt(ab), l = [-1, 1].map((c) => gaussLogPdf(a, r * c, Math.sqrt(v))), t = logSumExp(l);
    return [-1, 1].reduce((s, c, i) => s + Math.exp(l[i] - t) * (c + ((r * DIFF.d ** 2) / v) * (a - r * c)), 0);
  }
  function diffRun(N, S, seed) {
    const rng = makeRng(seed), paths = Array.from({ length: S }, () => [randn(rng)]);
    for (let i = N; i >= 1; i--) {
      const ab = diffAbar(i / N), abp = diffAbar((i - 1) / N), al = ab / abp, be = 1 - al, va = ((1 - abp) / (1 - ab)) * be;
      paths.forEach((p) => { const a = p[p.length - 1], a0 = diffDenoise(a, ab); p.push(((Math.sqrt(abp) * be) / (1 - ab)) * a0 + ((Math.sqrt(al) * (1 - abp)) / (1 - ab)) * a + Math.sqrt(va) * randn(rng)); });
    }
    const end = paths.map((p) => p[p.length - 1]);
    return { paths, end, hit: end.filter((a) => Math.abs(a) < 0.3).length / S, left: end.filter((a) => a < -0.3).length / S, right: end.filter((a) => a > 0.3).length / S };
  }

  /** 나무를 도는 로봇의 차선 세계. 시점 t = 1..T, 좌우 위치 o = −m..m, 행동 −1/0/+1 (다음 위치 o + a), 마지막 시점에는 행동이 없다.
   *  보상: −move·|a|, 나무(시점 tt, 위치 0) −tree, 마지막 −goal·|o|. 벽을 넘는 행동은 할 수 없다. k는 보상 전체의 배율 */
  const LANE = { m: 2, T: 7, tt: 4, tree: 10, move: 1, goal: 4, start: 0, k: 1 };
  const LANE_A = [-1, 0, 1];
  function laneR(w, t, o, a) { return -w.k * ((t < w.T ? w.move * Math.abs(a) : 0) + (t === w.tt && o === 0 ? w.tree : 0) + (t === w.T ? w.goal * Math.abs(o) : 0)); }
  /** backward: V[t][o+m], Q[t][o+m][a]. soft면 V = log Σ exp Q, hard면 max Q */
  function laneBackward(w, soft) {
    const V = [], Q = [], n = 2 * w.m + 1;
    V[w.T] = Array.from({ length: n }, (_, i) => laneR(w, w.T, i - w.m, 0));
    for (let t = w.T - 1; t >= 1; t--) {
      Q[t] = Array.from({ length: n }, (_, i) => LANE_A.map((a) => (i + a < 0 || i + a >= n ? -Infinity : laneR(w, t, i - w.m, a) + V[t + 1][i + a])));
      V[t] = Q[t].map((q) => (soft ? logSumExp(q) : Math.max(...q)));
    }
    return { V, Q };
  }
  function lanePolicy(q, soft) { if (soft) { const v = logSumExp(q); return q.map((x) => Math.exp(x - v)); } const m = Math.max(...q), c = q.filter((x) => x > m - 1e-9).length; return q.map((x) => (x > m - 1e-9 ? 1 / c : 0)); }
  /** forward: α_t(o) = p(s_t | O_{1:t−1}). 시점마다 합이 1이 되게 나눈다 */
  function laneForward(w) {
    const n = 2 * w.m + 1, A = []; A[1] = Array(n).fill(0); A[1][w.start + w.m] = 1;
    for (let t = 1; t < w.T; t++) { const q = Array(n).fill(0); A[t].forEach((p, i) => LANE_A.forEach((a) => { if (i + a >= 0 && i + a < n) q[i + a] += p * Math.exp(laneR(w, t, i - w.m, a)); })); const z = q.reduce((x, y) => x + y, 0); A[t + 1] = q.map((x) => x / z); }
    return A;
  }
  function laneMarginal(w) {
    const { V } = laneBackward(w, true), A = laneForward(w), P = [], sd = [];
    for (let t = 1; t <= w.T; t++) { const l = A[t].map((a, i) => (a > 0 ? Math.log(a) : -Infinity) + V[t][i]), z = logSumExp(l); P[t] = l.map((x) => Math.exp(x - z)); sd[t] = distSd(P[t], w.m); }
    return { A, V, P, sd };
  }
  function distSd(p, m) { const e = p.reduce((s, x, i) => s + x * (i - m), 0); return Math.sqrt(p.reduce((s, x, i) => s + x * (i - m - e) ** 2, 0)); }
  /** 가능한 경로를 모두 나열하고 p(τ|O) = exp(Σr)/Z */
  function laneTrajs(w) {
    const out = []; (function go(p, R) { const t = p.length, o = p[t - 1]; if (t === w.T) { out.push({ p: p.slice(), R: R + laneR(w, t, o, 0) }); return; } LANE_A.forEach((a) => { if (Math.abs(o + a) <= w.m) { p.push(o + a); go(p, R + laneR(w, t, o, a)); p.pop(); } }); })([w.start], 0);
    const Z = logSumExp(out.map((x) => x.R)); out.forEach((x) => { x.prob = Math.exp(x.R - Z); }); out.sort((a, b) => b.R - a.R);
    const sum = (f) => out.filter(f).reduce((s, x) => s + x.prob, 0);
    return { trajs: out, logZ: Z, crash: sum((x) => x.p[w.tt - 1] === 0), left: sum((x) => x.p[w.tt - 1] < 0), right: sum((x) => x.p[w.tt - 1] > 0), goal: sum((x) => x.p[w.T - 1] === 0) };
  }

  /** soft max: V = α log Σ exp(Q/α), π = exp((Q − V)/α) */
  function softValue(q, al) { const V = al * logSumExp(q.map((x) => x / al)), mx = Math.max(...q); return { V, max: mx, mean: q.reduce((a, b) => a + b, 0) / q.length, pi: q.map((x) => Math.exp((x - V) / al)), naiveOverflow: !Number.isFinite(q.reduce((a, x) => a + Math.exp(x / al), 0)) }; }

  /** 확률적 전이의 backup: 평균 E[V]와 낙관적 log E[exp V]. 우회로는 확정 가치 safe */
  function optimistic(p, vOk, vBad, safe) {
    const opt = logSumExp([p > 0 ? Math.log(p) + vOk : -Infinity, p < 1 ? Math.log(1 - p) + vBad : -Infinity]), mean = p * vOk + (1 - p) * vBad, pick = (q) => Math.exp(q - logSumExp([q, safe]));
    return { opt, mean, piOpt: pick(opt), piMean: pick(mean), postOk: p > 0 ? Math.exp(Math.log(p) + vOk - opt) : 0 };
  }

  /** action prior: prior를 따로 둔 policy ∝ p(a) exp Q(a) 와, reward에 log p(a)를 더하고 prior를 없앤 policy */
  function actionPrior(q, width) {
    const c = (q.length - 1) / 2, raw = q.map((_, i) => (width === Infinity ? 0 : -((i - c) ** 2) / (2 * width * width))), z = logSumExp(raw), lp = raw.map((x) => x - z);
    const V = logSumExp(q.map((x, i) => x + lp[i])), pA = q.map((x, i) => Math.exp(lp[i]) * Math.exp(x - V)), qt = q.map((x, i) => x + lp[i]), Vt = logSumExp(qt), pB = qt.map((x) => Math.exp(x - Vt)), V0 = logSumExp(q);
    return { prior: lp.map(Math.exp), logPrior: lp, V, piPrior: pA, qTilde: qt, Vt, piFold: pB, piNone: q.map((x) => Math.exp(x - V0)), V0 };
  }

  // ── Lecture 10 (4): TV, maximal coupling, bound 증명, trust region ──
  /** 확률 벡터의 i번째 값을 v로 두고, 나머지를 비율대로 줄이거나 늘려 합을 1로 유지 */
  function setProb(P, i, v) {
    v = clamp(v, 0, 1); const rest = P.reduce((s, x, j) => (j === i ? s : s + x), 0), n = P.length;
    return P.map((x, j) => (j === i ? v : rest > EPS ? (x * (1 - v)) / rest : (1 - v) / (n - 1)));
  }
  /** maximal coupling: 대각선 = min(p, q), 나머지 질량은 잔여분 곱 / TV로 비대각선에 배치 */
  function maximalJoint(P, Q) {
    const n = P.length, mn = P.map((p, i) => Math.min(p, Q[i])), rp = P.map((p, i) => p - mn[i]), rq = Q.map((q, i) => q - mn[i]);
    const tv = tvDistance(P, Q), J = P.map(() => Array(n).fill(0));
    for (let i = 0; i < n; i++) { J[i][i] = mn[i]; if (tv > EPS) for (let j = 0; j < n; j++) if (j !== i) J[i][j] += (rp[i] * rq[j]) / tv; }
    return jointStats(J, tv);
  }
  function independentJoint(P, Q) { return jointStats(P.map((p) => Q.map((q) => p * q)), tvDistance(P, Q)); }
  function jointStats(J, tv) {
    const n = J.length, rows = J.map((r) => r.reduce((a, b) => a + b, 0)), cols = J[0].map((_, j) => J.reduce((a, r) => a + r[j], 0));
    let agree = 0; for (let i = 0; i < n; i++) agree += J[i][i];
    return { J, rows, cols, agree, disagree: 1 - agree, tv };
  }
  /** p_new = (1−ε)^t p_old + c p_mistake, c = 1 − (1−ε)^t → TV(p_new, p_old) = c · TV(p_mistake, p_old) */
  function boundSteps(eps, t, D) {
    const pow = Math.pow(1 - eps, t), c = 1 - pow, pOld = [0.5, 0.5, 0], pMis = [0.5 * (1 - D), 0.5 * (1 - D), D];
    const pNew = pOld.map((o, i) => pow * o + c * pMis[i]);
    return { pow, c, actual: tvDistance(pNew, pOld), D: tvDistance(pMis, pOld), exp: c, lin: eps * t, bern: 1 - eps * t, pOld, pMis, pNew };
  }
  /** 차선 위 경로: 기준 policy는 중앙 유지, 다른 policy는 매 step ε로 실수하고, 한 번 벗어나면 돌아오지 못하고 50%로 더 멀어진다 */
  function driftPaths(eps, T, N, seed) {
    const rng = makeRng(seed), paths = [], off = Array(T + 1).fill(0);
    for (let k = 0; k < N; k++) {
      let x = 0, dir = 0, first = -1; const xs = [0];
      for (let t = 1; t <= T; t++) {
        if (dir === 0) { if (rng() < eps) { dir = rng() < 0.5 ? -1 : 1; x = dir; first = t; } }
        else if (rng() < 0.5) x += dir;
        xs.push(x);
      }
      paths.push({ xs, first }); for (let t = 0; t <= T; t++) if (first >= 0 && first <= t) off[t]++;
    }
    return { paths, frac: off.map((c) => c / N), exact: off.map((_, t) => 1 - Math.pow(1 - eps, t)) };
  }
  /** 같은 seed u로 매 step 행동을 뽑는 결합 rollout: 한 번이라도 다른 행동을 한 비율 (매 step 불일치 확률 d) */
  function coupledRollouts(d, T, N, seed) {
    const rng = makeRng(seed), split = Array(T + 1).fill(0);
    for (let k = 0; k < N; k++) { let f = T + 1; for (let t = 1; t <= T; t++) if (rng() < d) { f = t; break; } for (let t = f; t <= T; t++) split[t]++; }
    return split.map((c, t) => ({ t, frac: c / N, exact: 1 - Math.pow(1 - d, t), lin: d * t }));
  }
  /** 1차원 trust region 예시: J(x) = 1 + 1.2x − 0.9x², L(x) = 1 + 1.2x − 0.2x² (x = 0에서 값·기울기 일치) */
  const TR = { lo: -0.5, hi: 3, J: (x) => 1 + 1.2 * x - 0.9 * x * x, L: (x) => 1 + 1.2 * x - 0.2 * x * x, C: 1 };
  function trustRegion(delta) {
    const argL = (a, b) => clamp(3, a, b), xc = argL(-delta, delta), xu = argL(TR.lo, TR.hi);
    const lbArg = clamp(1.2 / (2 * (0.2 + TR.C)), -delta, delta), xBest = clamp(1.2 / 1.8, -delta, delta);
    return { xc, xu, Jc: TR.J(xc), Lc: TR.L(xc), Ju: TR.J(xu), Lu: TR.L(xu), J0: TR.J(0), lbArg, xBest, errC: TR.L(xc) - TR.J(xc), errU: TR.L(xu) - TR.J(xu) };
  }

  // ── Lecture 10 (5): 두 행동(L/R) policy의 독립 샘플링 vs maximal coupling ──
  /** p, q = 각 policy가 L을 고를 확률. 독립: p(1−q)+(1−p)q, 공유 u (maximal): |p−q| */
  function bernoulliCouplings(p, q) { return { ind: p * (1 - q) + (1 - p) * q, max: Math.abs(p - q), tv: Math.abs(p - q) }; }
  /** n쌍을 뽑아 다른 행동 비율 비교. 독립은 u, v 따로, coupling은 같은 u */
  function bernoulliPairs(p, q, n, seed) {
    const rng = makeRng(seed), ind = [], sh = [];
    for (let k = 0; k < n; k++) { const u = rng(), v = rng(); ind.push([u < p, v < q]); sh.push([u < p, u < q]); }
    const mis = (a) => a.filter(([x, y]) => x !== y).length / n;
    return { ind, sh, indRate: mis(ind), shRate: mis(sh) };
  }

  // ── Lecture 10 (6): Bounding the objective value ──
  /** 기댓값 차이와 절댓값 상한: E_q[f] ≥ E_p[f] − Σ|p − q||f| ≥ E_p[f] − C Σ|p − q| */
  function expBound(P, Q, F) {
    const Ep = P.reduce((s, p, i) => s + p * F[i], 0), Eq = Q.reduce((s, q, i) => s + q * F[i], 0), l1 = P.reduce((s, p, i) => s + Math.abs(p - Q[i]), 0);
    const C = Math.max(...F.map(Math.abs)), term = P.reduce((s, p, i) => s + Math.abs(p - Q[i]) * Math.abs(F[i]), 0);
    return { Ep, Eq, diff: Eq - Ep, tv: l1 / 2, l1, C, term, bound: C * l1, lbTerm: Ep - term, lbC: Ep - C * l1 };
  }
  /** 표준정규 CDF (Abramowitz–Stegun 7.1.26, 오차 < 1.5e-7) */
  function normCdf(z) {
    const x = Math.abs(z) / Math.SQRT2, t = 1 / (1 + 0.3275911 * x);
    const e = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return z >= 0 ? 0.5 * (1 + e) : 0.5 * (1 - e);
  }
  /** 같은 분산 σ²의 두 정규분포 사이 TV = 2Φ(|Δμ| / 2σ) − 1 */
  function gaussTVsame(dmu, sd) { return sd <= 0 ? (Math.abs(dmu) > 0 ? 1 : 0) : 2 * normCdf(Math.abs(dmu) / (2 * sd)) - 1; }
  /** 속도 a ~ N(v, s²)로 1초씩 움직이는 로봇: x_t ~ N(vt, ts²). 행동 TV ε, 위치 TV, worst-case εt */
  function speedTV(v0, v1, s, t) {
    const eps = gaussTVsame(v1 - v0, s);
    return { eps, posDiff: (v1 - v0) * t, posTV: t === 0 ? 0 : gaussTVsame((v1 - v0) * t, s * Math.sqrt(t)), bound: Math.min(1, eps * t), detTV: t > 0 && v1 !== v0 ? 1 : 0 };
  }
  /** C의 상한: |r| ≤ r_max이면 |A| ≤ 2·(최대 누적 보상), r ≥ 0이면 |A| ≤ 최대 누적 보상 */
  function cBound(rmax, H, g, infinite) { const R = infinite ? rmax / (1 - g) : H * rmax; return { R, signed: 2 * R, nonneg: R }; }
  /** 유한 horizon: B = Σ_{t=0}^{H−1} 2εtC = εCH(H − 1) */
  function horizonBound(eps, H, C) { let s = 0; for (let t = 0; t < H; t++) s += 2 * eps * t * C; return { sum: s, closed: eps * C * H * (H - 1) }; }
  /** 할인: Σ γ^t = 1/(1−γ), Σ tγ^t = γ/(1−γ)², B = 2εCγ/(1−γ)² */
  function discSums(g, T) {
    let a = 0, b = 0, c = 0; const rows = [];
    for (let t = 0; t <= T; t++) { a += Math.pow(g, t); b += t; c += t * Math.pow(g, t); rows.push({ t, w: Math.pow(g, t), tw: t * Math.pow(g, t), sumW: a, sumT: b, sumTW: c }); }
    return { rows, geo: 1 / (1 - g), tgeo: g / ((1 - g) * (1 - g)), dgeo: 1 / ((1 - g) * (1 - g)) };
  }
  function discBound(eps, C, g) { return (2 * eps * C * g) / ((1 - g) * (1 - g)); }
  /** Surrogate(x) = 6x − 2x², Error(x) = kx, x ∈ [0, 1] */
  function tradeoff(k) { const S = (x) => 6 * x - 2 * x * x, E = (x) => k * x, L = (x) => S(x) - E(x), xs = 1, xl = clamp((6 - k) / 4, 0, 1); return { S, E, L, xs, xl, Lmax: L(xl), Smax: S(xs) }; }
  /** 접근·파지 로봇 (old 0.5, 0.5, 성공 보상 10, γ = 1, C = 5) */
  function robotBound(p, q) {
    const dJ = 10 * p * q - 2.5, A = 5 * (p - 0.5) + 5 * (q - 0.5), eps = Math.max(Math.abs(p - 0.5), Math.abs(q - 0.5)), B = 10 * eps;
    return { dJ, A, err: Math.abs(dJ - A), eps, B, L: A - B };
  }
  /** 두 행동(잡기, 포기)에서 E_{π_new}[A]와 importance sampling 형태 */
  function advIS(g, piOld, A) {
    const pn = [g, 1 - g], po = [piOld, 1 - piOld], ratio = pn.map((x, i) => (po[i] > 0 ? x / po[i] : Infinity));
    return { direct: pn[0] * A[0] + pn[1] * A[1], is: po[0] * ratio[0] * A[0] + po[1] * ratio[1] * A[1], ratio, contrib: [po[0] * ratio[0] * A[0], po[1] * ratio[1] * A[1]] };
  }

  // ── Lecture 10 (7): constrained policy optimization, ε² bound, clipping ──
  /** 단일 상태 LP: max Σ π(a)A(a) s.t. TV(π, π_old) ≤ ε. 가장 좋은 행동에 질량을 더하고 가장 나쁜 행동부터 뺀다 */
  function tvConstrainedOpt(P, A, eps) {
    const n = P.length, best = A.indexOf(Math.max(...A)), Q = P.slice(), m = Math.min(Math.max(eps, 0), 1 - P[best]);
    Q[best] += m; let rest = m;
    const order = [...Array(n).keys()].filter((i) => i !== best).sort((a, b) => A[a] - A[b]);
    for (const i of order) { const take = Math.min(Q[i], rest); Q[i] -= take; rest -= take; if (rest <= 1e-15) break; }
    const greedy = P.map((_, i) => (i === best ? 1 : 0)), ev = (X) => X.reduce((t, x, i) => t + x * A[i], 0);
    return { Q, tv: tvDistance(P, Q), gain: ev(Q) - ev(P), value: ev(Q), old: ev(P), greedy, greedyValue: ev(greedy), tvToGreedy: tvDistance(Q, greedy), tvOldGreedy: tvDistance(P, greedy), best };
  }
  /** f(s) = Σ(π_new − π_old)A이므로 |f| ≤ Σ|Δπ||A| ≤ 2ε A_max. B ≤ 4ε²A_max Σ tγ^t = 4γε²A_max/(1−γ)² */
  function quadBound(eps, Amax, g) { return { fmax: 2 * eps * Amax, B: (4 * g * eps * eps * Amax) / ((1 - g) * (1 - g)) }; }
  /** 설명용: S = aε, E = kε², L = S − E. L > 0 ⇔ 0 < ε < a/k, 최대 ε* = a/(2k) */
  function quadTradeoff(a, k) { return { zero: k > 0 ? a / k : Infinity, xmax: k > 0 ? a / (2 * k) : Infinity, Lmax: k > 0 ? (a * a) / (4 * k) : Infinity }; }
  /** 두 행동 Bernoulli(p), Bernoulli(q)의 TV, 양방향 KL, Pinsker 상한 */
  function binaryDiv(p, q) {
    const P = [p, 1 - p], Q = [q, 1 - q], kpq = klDivergence(P, Q), kqp = klDivergence(Q, P);
    return { tv: Math.abs(p - q), kpq, kqp, pinPQ: Math.sqrt(kpq / 2), pinQP: Math.sqrt(kqp / 2) };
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
    fitSharedTheta, fitTabular,
    approxError, approxBellmanPath, approxBellmanAnalysis,
    greedyFromQ,
    makeRng, sampleIndex, greedyProbs, epsGreedyProbs, softmaxProbs, epsGreedyAct,
    bellmanTarget, tdUpdate, bellmanErrorPerformance,
    sequenceProbLog10, atLeastOneSuccess, randomSequenceTrial,
    createReplayBuffer, replayPush, replaySetCapacity, replaySample,
    fittedScalarRun, targetNetworkRun, chainTargets, chainRegress, chainCopy, dqnLoopPosition,
    synthTheta, hardTargetRun, softTargetRun, polyakWeights, polyakResidual,
    utdStats, nStepTarget, chainNStepTargets, dqnKnnStats, linearSgdStep, dot,
    discountedReturn, expectationOfMaxPM, maximizationBias, pongIntercept, pongQ,
    trueQCurve, noisyQ, chainBackupValues, doubleDqnTargets,
    randn, correlatedErrors, doubleEstimate, doubleEstimatorBias, doubleQStep, syncTimeline,
    genQCurves, generalizedDoubleQ, clippedDoubleQTarget, expectedMinError, clippedMonteCarlo,
    epsilonSchedule, epsilonAverage,
    policyTarget, oneHot, sampleWithoutReplacement, ensembleTrial, ensembleBias, bufferKept, regionOf, distinctRegions,
    expectedBatchRegions, slLossCurve, rlReturnCurve, squaredLoss, huberLoss, huberGrad, clipGradNorm, clipGradValue,
    seedCurves, summaryStats, chainRegression,
    gaeAnalysis, gaeRollouts, histogram, meanVar, pgSchedule, binomialSample, stateVisitation, tvDistance, klDivergence,
    gaussLogPdf, gaussPolicyGrad, gaussPolicyStep, isAnalysis, isSampleEstimates, isRepeated,
    trajectoryProbs, causalTerms, weightMoments, sampleTrajWeights, gridPolicy, gridMarginals, gridApproxJ, l1, gridRollouts,
    banditJ, banditR, gaussKL, surrogate, banditSamples, stateActionRatio,
    chol2FromAxes, cov2, axes2, gauss2Grad, gauss2LogPdf, reward2, reward2J, gauss2Sample, gauss2KL, gauss2Batch, surrogate2, surrogate2Step, mahal2,
    twoActionIS, twoActionBatch, twoActionRepeat, BUF, bufP, bufLogP, bufRollout, bufFreeze, bufEval, ppoClipTerm, surrogateClip, ratioStats, trainBandit,
    clipRatio, objTerms, objGrads, clippedISAnalysis, clippedISRepeat, anchoring, gaeTargets, entropyDiscrete, entropyGauss, softmaxTemp, gauss2Entropy, surrogate2Mode, surrogate2ModeStep,
    dataCost, MDP2, mdp2Trajs, mdp2J, mdp2GradExact, mdp2GradOff, ROBOT, robotV, robotSurrogate, mixGreedy, telescope, pdlRobot,
    q2d, gridMax2d, q1d, globalMax1d, randomSearch1d, randomSearchMeanErr, samplesForHit, cemRun, criticQ, actorStep,
    vecNorms, gridBackup, gridVStar, supDist, solveLinear, polyFit, projectedBellmanStep, projectedBellmanRun, approxErr, sampleStates,
    distBound, couplings, couplingSegments, couplingAct, LB, lowerBound, klTv, klSample, ppoKlRun, natural2d, lqr1, lqrKstar, lqrPath, cmpRun, cmpJ,
    logSumExp, normPdf, treeMixture, treeHitProb, decoderMean, pushforward, pushforwardSamples, logEstimate, jensen,
    ARM, armReach, armLogJoint, armLogJointGrad, armPosterior, armElbo, armFitQ, altEval, altQStep, altThetaStep,
    lgPosterior, lgElbo, amortFit, gradCompare, vaeGraph, VAE5, vae5Eval, vae5Train, CV, cvMean, cvSd, cvElbo, cvLogp, cvEncode, cvHit, cvSingle, cvSamples,
    DIFF, diffAbar, diffDenoise, diffRun, LANE, LANE_A, laneR, laneBackward, lanePolicy, laneForward, laneMarginal, laneTrajs, distSd, softValue, optimistic, actionPrior,
    tvConstrainedOpt, quadBound, quadTradeoff, binaryDiv, expBound, normCdf, gaussTVsame, speedTV, cBound, horizonBound, discSums, discBound, tradeoff, robotBound, advIS, bernoulliCouplings, bernoulliPairs, setProb, maximalJoint, independentJoint, boundSteps, driftPaths, coupledRollouts, TR, trustRegion,
  };
});
