# CS185/285 Interactive Learning Hub

UC Berkeley **CS185/285: Deep Reinforcement Learning** 학습용 interactive widget 모음입니다.
각 위젯은 독립적인 정적 HTML 페이지이며, GitHub Pages로 배포한 뒤 Notion의 Embed 블록으로 삽입해 사용합니다.

- 프레임워크, 서버, 데이터베이스, API Key 없음 — HTML5 · CSS3 · Vanilla JavaScript · SVG
- Standalone Mode / Embed Mode(`?embed=true`) 지원
- Light / Dark Mode (OS 설정 자동 반영, `?theme=light|dark`로 강제 가능)
- 조작판 고정(control dock): `Controls` 패널이 하나인 위젯은 조작판을 화면 아래에 고정해, 슬라이더·버튼을 조작하면서 위쪽 그래프를 바로 볼 수 있습니다. 자주 누르는 버튼 줄이 맨 위에 오고, “▾ 접기”로 접을 수 있으며(브라우저에 기억), `?dock=off`로 끌 수 있습니다. 2열 안에 조작판이 있던 위젯은 페이지가 한 화면보다 길 때만 아래로 옮깁니다.
- Desktop · Mobile · Notion iframe 대응

## 위젯 목록

| Lecture | Widget | 경로 |
|---|---|---|
| 7 | Bellman Optimality: Max Operator | `lectures/lecture-07/bellman-max.html` |
| 7 | Bellman Expectation | `lectures/lecture-07/bellman-expectation.html` |
| 7 | Discount Factor and Convergence | `lectures/lecture-07/discount-convergence.html` |
| 7 | Bootstrapping and Reward Propagation | `lectures/lecture-07/bootstrapping.html` |
| 7 | Mathematical Meaning of Max and Argmax | `lectures/lecture-07/max-argmax-function.html` |
| 7 | Max vs Argmax in Reinforcement Learning | `lectures/lecture-07/max-argmax-actions.html` |
| 7 | GridWorld Value Iteration Simulator | `lectures/lecture-07/value-iteration.html` |
| 7 | Curse of Dimensionality Simulator | `lectures/lecture-07/curse-of-dimensionality.html` |
| 7 | Function Approximation and Generalization | `lectures/lecture-07/function-approximation.html` |
| 7 | Bellman Target and Supervised Regression | `lectures/lecture-07/bellman-target-regression.html` |
| 7 | Shared Parameters and Function Approximation | `lectures/lecture-07/shared-parameters.html` |
| 7 | Exact vs Approximate Bellman Update | `lectures/lecture-07/approximate-bellman-convergence.html` |
| 7 | Q-Network Architecture Comparison | `lectures/lecture-07/q-network-architecture.html` |
| 7 | Bellman Target Update vs Gradient Steps (35:30–36:44) | `lectures/lecture-07/target-update-vs-gradient-steps.html` |
| 7 | Behavior Policy vs Target Policy (38:01–39:25) | `lectures/lecture-07/off-policy-bellman-target.html` |
| 7 | Bellman Error vs Policy Performance (39:33–42:05) | `lectures/lecture-07/bellman-error-policy-performance.html` |
| 7 | Watkins Q-learning Update (42:05–43:25) | `lectures/lecture-07/watkins-q-learning-update.html` |
| 7 | Greedy vs Exploratory Learning (43:25–45:09) | `lectures/lecture-07/exploration-greedy-trap.html` |
| 7 | Exploration Strategy Comparison (45:09–48:39) | `lectures/lecture-07/exploration-strategies.html` |
| 7 | Long-horizon Exploration Probability (48:49–49:33) | `lectures/lecture-07/long-horizon-exploration.html` |
| 7 | Experience Replay Simulator (49:38–50:26) | `lectures/lecture-07/experience-replay.html` |
| 8 | Q-learning vs Full Fitted Q-Iteration | `lectures/lecture-08/q-learning-vs-fitted-q-iteration.html` |
| 8 | Target Network Simulator | `lectures/lecture-08/target-network-simulator.html` |
| 8 | Reward Propagation with a Target Network | `lectures/lecture-08/target-network-reward-propagation.html` |
| 8 | DQN Architecture | `lectures/lecture-08/dqn-architecture.html` |
| 8 | Generalized DQN Loop (K, N) | `lectures/lecture-08/generalized-dqn-loop.html` |
| 8 | Hard Update Timeline | `lectures/lecture-08/hard-update-timeline.html` |
| 8 | Hard Update vs Soft Update | `lectures/lecture-08/hard-vs-soft-update.html` |
| 8 | Polyak Averaging as an Exponential Moving Average | `lectures/lecture-08/polyak-ema-weights.html` |
| 8 | Target Parameter Decay | `lectures/lecture-08/target-parameter-decay.html` |
| 8 | Replay Buffer and Target Network Independence | `lectures/lecture-08/replay-buffer-target-independence.html` |
| 8 | Ring Buffer Simulator | `lectures/lecture-08/ring-buffer-target-update.html` |
| 8 | Three Processes of Q-learning | `lectures/lecture-08/three-processes.html` |
| 8 | Algorithm Timeline Comparison | `lectures/lecture-08/algorithm-timeline-comparison.html` |
| 8 | Update-to-Data Ratio Simulator | `lectures/lecture-08/utd-ratio-simulator.html` |
| 8 | Value Propagation Simulator | `lectures/lecture-08/value-propagation-simulator.html` |
| 8 | Neural Network Generalization | `lectures/lecture-08/neural-network-generalization.html` |
| 8 | n-step Return | `lectures/lecture-08/n-step-return.html` |
| 8 | K, N, n Hyperparameter Simulator | `lectures/lecture-08/dqn-hyperparameters-knn.html` |
| 8 | Predicted Q-value vs Actual Return | `lectures/lecture-08/predicted-q-vs-return.html` |
| 8 | Pong Action-value Visualization | `lectures/lecture-08/pong-action-values.html` |
| 8 | Maximization Bias Simulator | `lectures/lecture-08/maximization-bias.html` |
| 8 | Expectation of Max | `lectures/lecture-08/expectation-of-max.html` |
| 8 | True Q-function vs Noisy Q-function | `lectures/lecture-08/noisy-q-function.html` |
| 8 | Overestimation Error Propagation | `lectures/lecture-08/overestimation-propagation.html` |
| 8 | Double Q-learning Noise Decorrelation | `lectures/lecture-08/double-q-noise-decorrelation.html` |
| 8 | Original Double Q-learning Architecture | `lectures/lecture-08/original-double-q-learning.html` |
| 8 | DQN vs Double DQN | `lectures/lecture-08/double-dqn.html` |
| 8 | Target Network Synchronization and Double DQN | `lectures/lecture-08/target-sync-double-dqn.html` |
| 8 | Generalized Double Q-learning: from argmax to an Actor | `lectures/lecture-08/generalized-double-q.html` |
| 8 | Generalized Double Q-learning Architecture: Greedy Policy → Policy | `lectures/lecture-08/generalized-double-q-architecture.html` |
| 8 | Clipped Double Q-learning Simulator | `lectures/lecture-08/clipped-double-q.html` |
| 8 | Q-function Ensemble Simulator | `lectures/lecture-08/q-ensemble.html` |
| 8 | Epsilon Decay Simulator | `lectures/lecture-08/epsilon-decay.html` |
| 8 | Replay Buffer Capacity Simulator | `lectures/lecture-08/replay-buffer-capacity.html` |
| 8 | Supervised Learning vs RL Learning Curve | `lectures/lecture-08/sl-vs-rl-learning-curve.html` |
| 8 | Huber Loss vs Squared Error | `lectures/lecture-08/huber-loss.html` |
| 8 | Gradient Norm Clipping Simulator | `lectures/lecture-08/gradient-norm-clipping.html` |
| 8 | Multiple Random Seeds Evaluation | `lectures/lecture-08/multiple-seeds-evaluation.html` |
| 8 | Value Propagation Review: Regression and Target Copy | `lectures/lecture-08/value-propagation-review.html` |
| 8 | Discrete vs Continuous Action Space | `lectures/lecture-08/discrete-vs-continuous-actions.html` |
| 8 | Continuous Action Random Search | `lectures/lecture-08/continuous-action-random-search.html` |
| 8 | CEM Optimization Simulator | `lectures/lecture-08/cem-optimization.html` |
| 8 | Deterministic Actor Training | `lectures/lecture-08/deterministic-actor-training.html` |
| 8 | DDPG Architecture | `lectures/lecture-08/ddpg-architecture.html` |
| 8 | L2 Norm vs Infinity Norm | `lectures/lecture-08/l2-vs-infinity-norm.html` |
| 8 | Tabular Value Iteration and Contraction | `lectures/lecture-08/value-iteration-contraction.html` |
| 8 | Function Approximation and Projection | `lectures/lecture-08/function-approximation-projection.html` |
| 8 | Projected Bellman Iteration: Convergence and Divergence | `lectures/lecture-08/projected-bellman-divergence.html` |
| 8 | Infinity Norm and Missing Samples | `lectures/lecture-08/infinity-norm-missing-samples.html` |
| 8 | RL Algorithm Relationship Map | `lectures/lecture-08/rl-algorithm-map.html` |
| 9 | GAE — Bias and Variance | `lectures/lecture-09/gae-bias-variance.html` |
| 9 | Policy Gradient Sample Efficiency: Vanilla vs Multi-step | `lectures/lecture-09/pg-sample-efficiency.html` |
| 9 | Data Distribution Mismatch | `lectures/lecture-09/data-distribution-mismatch.html` |
| 9 | Gaussian Policy Divergence | `lectures/lecture-09/gaussian-policy-divergence.html` |
| 9 | Importance Sampling | `lectures/lecture-09/importance-sampling.html` |
| 9 | Trajectory Probability and Cancellation of Dynamics | `lectures/lecture-09/trajectory-ratio-dynamics.html` |
| 9 | Causality and Importance Weights | `lectures/lecture-09/causality-importance-weights.html` |
| 9 | Importance Weight Explosion and Vanishing | `lectures/lecture-09/importance-weight-explosion.html` |
| 9 | State Distribution vs Action Distribution | `lectures/lecture-09/state-vs-action-distribution.html` |
| 9 | State Distribution Mismatch in a 2D Robot World | `lectures/lecture-09/state-distribution-mismatch-2d.html` |
| 9 | Multi-step Policy Gradient and the Surrogate Objective | `lectures/lecture-09/surrogate-objective.html` |
| 9 | Vanilla vs Multi-step vs PPO: Step-by-step Execution | `lectures/lecture-09/pg-update-pipeline.html` |
| 9 | 2D Gaussian Policy: Surrogate Objective vs True Expected Reward | `lectures/lecture-09/gaussian-policy-2d.html` |
| 9 | Importance Ratio and High Variance | `lectures/lecture-09/importance-ratio-variance.html` |
| 9 | Old Policy and New Policy Data in the Rollout Buffer | `lectures/lecture-09/rollout-buffer.html` |
| 9 | Data Reuse and Overfitting to a Fixed Batch | `lectures/lecture-09/data-reuse-overfitting.html` |
| 9 | PPO Clipping: Limiting the Gain from Large Probability Changes | `lectures/lecture-09/ppo-clipping.html` |
| 9 | Importance Ratio Clipping | `lectures/lecture-09/ratio-clipping.html` |
| 9 | Old Policy Anchoring: Why the Old Log Probability Stays Fixed | `lectures/lecture-09/old-policy-anchoring.html` |
| 9 | Clipping: Bias-Variance Trade-off of the Clipped IS Estimator | `lectures/lecture-09/clipped-is-bias-variance.html` |
| 9 | The Bad Trade Problem of Simple Clipping | `lectures/lecture-09/simple-clip-bad-trade.html` |
| 9 | PPO Clipped Objective: Positive and Negative Advantage | `lectures/lecture-09/ppo-objective-graph.html` |
| 9 | 2D Gaussian Policy: IS vs Simple Clipping vs PPO | `lectures/lecture-09/gaussian-policy-ppo.html` |
| 9 | GAE for the Critic Target | `lectures/lecture-09/gae-critic-target.html` |
| 9 | Entropy Regularization: Discrete and Gaussian Policies | `lectures/lecture-09/entropy-regularization.html` |
| 9 | From Vanilla Policy Gradient to PPO: Concept Map | `lectures/lecture-09/pg-to-importance-sampling-map.html` |
| 10 | From Lecture 9 to Lecture 10: Derivation and Justification | `lectures/lecture-10/lecture-flow.html` |
| 10 | Data Collection Cost: On-policy vs Importance-Sampling Reuse | `lectures/lecture-10/data-collection-cost.html` |
| 10 | Decomposing the Trajectory Importance Weight | `lectures/lecture-10/trajectory-weight-decomposition.html` |
| 10 | Accumulation of the Importance Weight: r^H | `lectures/lecture-10/weight-accumulation.html` |
| 10 | Temporal Separation of the Importance Weight | `lectures/lecture-10/temporal-weight-separation.html` |
| 10 | State-Action Marginal Distribution | `lectures/lecture-10/state-action-marginal.html` |
| 10 | The Structure of the Two Approximations | `lectures/lecture-10/two-approximations.html` |
| 10 | Wrong Advantage: Same Action, Different Future | `lectures/lecture-10/wrong-advantage.html` |
| 10 | Wrong State Distribution: A Mobile Robot at an Obstacle | `lectures/lecture-10/wrong-state-distribution.html` |
| 10 | True Objective vs Surrogate Objective | `lectures/lecture-10/true-vs-surrogate.html` |
| 10 | Policy Gradient vs Policy Iteration | `lectures/lecture-10/pg-vs-policy-iteration.html` |
| 10 | Greedy Improvement vs Gradual Improvement | `lectures/lecture-10/greedy-vs-gradual.html` |
| 10 | Changing the View of the Objective: J(θ′) vs J(θ′) − J(θ) | `lectures/lecture-10/objective-shift.html` |
| 10 | Same Initial State Distribution, Different Trajectories | `lectures/lecture-10/initial-state-distribution.html` |
| 10 | Telescoping Sum and Index Shifting | `lectures/lecture-10/telescoping-sum.html` |
| 10 | Deriving the Performance Difference Lemma | `lectures/lecture-10/pdl-derivation.html` |
| 10 | Performance Difference Lemma: A Two-step Robot Experiment | `lectures/lecture-10/pdl-experiment.html` |
| 10 | Justifying the "Wrong" Advantage and the Remaining Problem | `lectures/lecture-10/pdl-wrong-advantage.html` |
| 10 | Deterministic vs Stochastic Policy: 행동 불일치 확률 ε | `lectures/lecture-10/deterministic-vs-stochastic.html` |
| 10 | Bounding the State Distribution Change: εt vs Reality | `lectures/lecture-10/state-distribution-bound.html` |
| 10 | Total Variation Distance 계산기 | `lectures/lecture-10/tv-distance-calculator.html` |
| 10 | State Distribution Bound의 단계별 증명 | `lectures/lecture-10/bound-proof-steps.html` |
| 10 | Behavioral Cloning과 Policy Gradient의 연결 | `lectures/lecture-10/bc-vs-pg-mismatch.html` |
| 10 | Aligning Two Stochastic Policies with a Shared Seed | `lectures/lecture-10/policy-coupling.html` |
| 10 | Independent Sampling vs Maximal Coupling | `lectures/lecture-10/independent-vs-maximal-coupling.html` |
| 10 | Maximal Coupling의 Joint Distribution | `lectures/lecture-10/maximal-coupling-joint.html` |
| 10 | Deterministic Policy에서 Stochastic Policy로의 일반화 | `lectures/lecture-10/deterministic-to-stochastic.html` |
| 10 | Policy Distribution에서 Objective Value까지 | `lectures/lecture-10/objective-bound-flow.html` |
| 10 | 동일한 State Distribution 차이와 서로 다른 Objective 오차 | `lectures/lecture-10/same-tv-different-error.html` |
| 10 | 기댓값 Lower Bound의 단계별 유도 | `lectures/lecture-10/expectation-bound-steps.html` |
| 10 | 절대값과 Lower Bound | `lectures/lecture-10/abs-value-lower-bound.html` |
| 10 | 함수값의 최대 크기 C | `lectures/lecture-10/max-magnitude-c.html` |
| 10 | 실제 기댓값과 Lower Bound 비교 | `lectures/lecture-10/expectation-vs-lower-bound.html` |
| 10 | 강화학습에서 f(s)의 의미 | `lectures/lecture-10/f-as-advantage.html` |
| 10 | C의 Reward 및 Horizon 기반 상한 | `lectures/lecture-10/c-reward-horizon.html` |
| 10 | Discount Factor와 Effective Horizon | `lectures/lecture-10/effective-horizon.html` |
| 10 | 정책 개선을 보장하는 Lower Bound | `lectures/lecture-10/guaranteed-improvement.html` |
| 10 | Horizon에 따른 Error Bound 증가 | `lectures/lecture-10/horizon-error-growth.html` |
| 10 | Infinite Horizon과 Discounted Error Bound | `lectures/lecture-10/discounted-error-bound.html` |
| 10 | Surrogate Objective와 Error Bound의 Trade-off | `lectures/lecture-10/surrogate-error-tradeoff.html` |
| 10 | 두 단계 로봇 환경에서 실제 근사 오차와 이론적 오차 비교 | `lectures/lecture-10/two-step-bound-check.html` |
| 10 | A Lower Bound on the True Improvement | `lectures/lecture-10/objective-lower-bound.html` |
| 10 | Worst-case Bound와 실제 로봇 움직임의 비교 | `lectures/lecture-10/worst-case-vs-real-motion.html` |
| 10 | Trajectory Importance Weight 누적 문제 | `lectures/lecture-10/trajectory-weight-recap.html` |
| 10 | 두 가지 근사의 정당화 과정 | `lectures/lecture-10/two-approx-justification.html` |
| 10 | Trust Region의 기본 아이디어 | `lectures/lecture-10/trust-region-idea.html` |
| 10 | TV Distance 제약 아래에서의 Policy Optimization | `lectures/lecture-10/tv-constrained-optimization.html` |
| 10 | 작은 Policy 변화와 이차 Error Bound | `lectures/lecture-10/small-change-quadratic-bound.html` |
| 10 | TV Distance와 KL Divergence 비교 (L/R 두 행동) | `lectures/lecture-10/tv-vs-kl-discrete.html` |
| 10 | From TV to KL: Pinsker and Maximum Likelihood | `lectures/lecture-10/kl-vs-tv.html` |
| 10 | Importance Ratio와 Positive Advantage | `lectures/lecture-10/ratio-positive-advantage.html` |
| 10 | PPO Importance Ratio Clipping 시뮬레이션 | `lectures/lecture-10/ppo-clip-simulation.html` |
| 10 | PPO with a KL Penalty: How β Adjusts Itself | `lectures/lecture-10/ppo-kl-dual-descent.html` |
| 10 | Constrained Policy Optimization의 학습 사이클 | `lectures/lecture-10/cpo-training-cycle.html` |
| 10 | Gradient vs Natural Gradient: Ball vs Ellipse | `lectures/lecture-10/natural-gradient-geometry.html` |
| 10 | Is This a Problem in Practice? A Two-Parameter Robot | `lectures/lecture-10/vanilla-vs-natural-field.html` |
| 10 | PPO-clip vs PPO-KL vs TRPO on the Same Batch | `lectures/lecture-10/clip-kl-trpo-comparison.html` |
| 10 | TRPO와 PPO의 등장 배경 총정리 | `lectures/lecture-10/trpo-ppo-roadmap.html` |
| 10 | Lecture 9~10 전체 학습 흐름도 | `lectures/lecture-10/lecture-9-10-flow.html` |
| 10 | Index Shifting: From Two Sums to Consecutive Value Differences | `lectures/lecture-10/index-shifting-modes.html` |
| 10 | Action Probability vs State Probability | `lectures/lecture-10/action-vs-state-probability.html` |
| 10 | State Distribution Mismatch: Where the Data Is vs Where the New Policy Goes | `lectures/lecture-10/state-mismatch-regions.html` |
| 10 | Building the Surrogate Objective from the PDL | `lectures/lecture-10/surrogate-components.html` |
| 10 | Small Policy Changes Accumulate over Time | `lectures/lecture-10/small-change-accumulation.html` |
| 10 | True Improvement vs Surrogate Objective: When the Approximation Fails | `lectures/lecture-10/surrogate-vs-true-presets.html` |
| 10 | Why TRPO and PPO: From Policy Gradient to Constrained Policy Updates | `lectures/lecture-10/trpo-ppo-motivation.html` |
| 11 | Mixture and Posterior: Which Way Did the Robot Go? | `lectures/lecture-11/mixture-posterior.html` |
| 11 | From a Simple z to a Complex p(x) | `lectures/lecture-11/latent-to-complex.html` |
| 11 | Why Sampling Inside the Log Is Biased | `lectures/lecture-11/log-outside-integral.html` |
| 11 | Jensen's Inequality: log E[y] ≥ E[log y] | `lectures/lecture-11/jensen-inequality.html` |
| 11 | What Happens to q Without the Entropy Term? | `lectures/lecture-11/entropy-term.html` |
| 11 | ELBO + KL = log p(x) | `lectures/lecture-11/elbo-kl-gap.html` |
| 11 | Alternating Updates of q and θ | `lectures/lecture-11/alternating-optimization.html` |
| 12 | Three Ways to Store q | `lectures/lecture-12/amortized-q.html` |
| 12 | Policy Gradient vs the Reparameterization Trick | `lectures/lecture-12/pg-vs-reparameterization.html` |
| 12 | Walking Through the VAE Computation Graph | `lectures/lecture-12/vae-computation-graph.html` |
| 12 | Why Can We Sample z from the Prior? | `lectures/lecture-12/kl-prior-sampling.html` |
| 12 | A Conditional VAE Policy Around the Tree | `lectures/lecture-12/conditional-vae-policy.html` |
| 12 | Diffusion as a Many-Layer VAE | `lectures/lecture-12/diffusion-as-vae.html` |
| 12 | Trajectory Probability Is exp(Total Reward) | `lectures/lecture-12/trajectory-probability.html` |
| 12 | Backward Messages: Hard vs Soft Value Iteration | `lectures/lecture-12/soft-value-iteration.html` |
| 12 | Soft Max, Advantage, and Temperature | `lectures/lecture-12/soft-max-temperature.html` |
| 12 | The Optimistic Transition Problem | `lectures/lecture-12/optimistic-transition.html` |
| 12 | Folding the Action Prior into the Reward | `lectures/lecture-12/action-prior.html` |
| 12 | Forward × Backward: Where Will the Hand Be? | `lectures/lecture-12/forward-backward-messages.html` |

전체 목록과 검색은 메인 페이지(`index.html`)에서 확인할 수 있으며, 목록은 `data/widgets.json`에서 관리합니다.

## URL

```text
메인:          https://YUNWOO01.github.io/rl_learning_widgets/
Standalone:    https://YUNWOO01.github.io/rl_learning_widgets/lectures/lecture-07/bellman-max.html
Notion Embed:  https://YUNWOO01.github.io/rl_learning_widgets/lectures/lecture-07/bellman-max.html?embed=true
다크 테마 강제: ...bellman-max.html?embed=true&theme=dark
조작판 고정 끄기: ...bellman-max.html?embed=true&dock=off
```

### Notion에 넣는 방법

1. 메인 페이지에서 위젯의 **Notion Embed URL 복사**를 누릅니다.
2. Notion에서 `/embed` 블록을 만들고 URL을 붙여 넣습니다.
3. 블록 모서리를 드래그해 높이를 조절합니다.
4. Notion 테마와 OS 테마가 다르면 URL 끝에 `&theme=dark` 또는 `&theme=light`를 붙입니다.
   (iframe 안에서는 Notion의 테마를 알 수 없어 기본적으로 OS/브라우저 설정을 따릅니다)

## 구조

```text
rl_learning_widgets/
├── index.html                  # Dashboard (widgets.json을 읽어 목록/검색/URL 복사)
├── README.md
├── AGENTS.md                   # Coding agent용 개발 지침
├── .nojekyll
├── .github/workflows/deploy.yml
├── assets/
│   ├── css/common.css          # 디자인 토큰, 레이아웃, 컨트롤, embed mode
│   └── js/
│       ├── common.js           # RLW: 모드 처리, control 바인딩, Player, 차트, 복사
│       └── math-utils.js       # RLMath: 순수 계산 함수 (Node 테스트 가능)
├── data/widgets.json           # 위젯 메타데이터 (단일 출처)
├── lectures/lecture-XX/*.html  # 위젯 페이지 (lecture-07, lecture-08)
├── templates/widget-template.html
└── tests/
    ├── math.test.mjs           # 수치 검증 (node:test)
    ├── check-registry.mjs      # widgets.json · 상대 경로 검증
    └── e2e.mjs                 # Playwright 브라우저 검증 (로컬)
```

## 로컬 실행

```bash
# GitHub Pages와 같은 하위 경로로 확인하려면 상위 폴더에서 서버를 띄운다
cd ..
python3 -m http.server 8000
# → http://localhost:8000/rl_learning_widgets/
```

`index.html`을 파일로 직접 열면(`file://`) 브라우저 보안 정책 때문에 `widgets.json`을 읽지 못합니다. 위젯 페이지 자체는 파일로 열어도 동작합니다.

## 테스트

```bash
node --test tests/*.test.mjs     # 수치 검증 (CI에서도 실행)
node tests/check-registry.mjs    # widgets.json, 파일 존재, 상대 경로 검사 (CI에서도 실행)
node tests/e2e.mjs               # 브라우저 검증: Playwright + Chrome 필요 (로컬 전용)
```

`e2e.mjs`는 `/rl_learning_widgets/` 하위 경로로 서버를 띄워 모든 위젯 × Standalone/Embed × 1000px/375px × Light/Dark 조합과 위젯별 상호작용(초기값, 극값, Reset, γ = 1, Play/Pause, 확률 정규화, 대시보드 검색·URL 복사)을 검사하고 `tests/screenshots/`에 스크린샷을 남깁니다.

## 배포

`main` 브랜치에 push하면 `.github/workflows/deploy.yml`이 테스트 후 GitHub Pages에 배포합니다.
처음 한 번은 Repository **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정해야 합니다.
무료 플랜에서는 public repository여야 GitHub Pages를 사용할 수 있습니다.

## 새 위젯 추가

1. `templates/widget-template.html`을 `lectures/lecture-XX/<slug>.html`로 복사
2. 계산은 순수 함수(`math-utils.js` 또는 위젯 내부)로, 화면은 `compute() → render()` 한 흐름으로 작성
3. 위젯과 무관한 설명은 `.standalone-only` 안에
4. `data/widgets.json`에 항목 추가 (새 lecture면 `lectures` 배열에도 추가)
5. `math.test.mjs`에 수치 테스트 추가, `e2e.mjs`의 `WIDGETS`에 경로 추가 후 테스트 실행

자세한 규칙은 [AGENTS.md](AGENTS.md)를 참고하세요.

## 교육적 정확성 관련 메모

- 위젯의 예시 수치(예: Widget 01의 reward 1·4, γ = 0.9)는 프로젝트 명세에서 정한 **설명용 값**입니다. 강의 슬라이드·전사를 대조하지 않았으므로 강의에서 같은 수치를 사용했다고 단정하지 않습니다.
- **Widget 01 — Tie가 슬라이더로는 나타나지 않음.** Q(A) = Q(B) ⇔ x − y = 10/3이고, 0.5 간격 슬라이더로는 이 값을 만들 수 없습니다. 숫자 입력란에 x = 10, y = 6.666666666666667처럼 입력하면 Tie 표시를 확인할 수 있습니다. (명세의 step 0.5는 유지했습니다)
- **Widget 01** 의 max 결과는 주어진 추정치에 대한 한 번의 Bellman optimality backup이며 V*로 표기하지 않습니다.
- **Widget 02** 는 reward가 다음 state와 무관한 r(s,a)라고 가정합니다.
- **Widget 03** 은 reward r을 받고 자기 자신으로 돌아오는 단일 state를 가정합니다. γ = 1이면 r/(1−γ)를 정의하지 않고, r ≠ 0이면 발산, r = 0이면 V₀에 머무른다고 표시합니다.
- **Widget 04** 는 고정 policy에 대한 synchronous policy evaluation입니다. action이 하나뿐이므로 value iteration의 max backup과 결과가 같습니다.
- **Widget 07 (GridWorld)** 은 iteration k에서 V_k와, 같은 V_k로 계산한 Q_k의 argmax(π_k)를 함께 표시합니다. 그래서 k = 0에서는 대부분 state가 4방향 동률입니다. γ = 1이어도 이 환경은 유한하게 수렴합니다(모든 state가 1).
- **Widget 08** 의 state 수는 각 차원 값을 독립적으로 조합한 상한이며, 실제 도달 가능한 state 수와 다릅니다. 256^120000 같은 값은 log10으로 계산합니다.
- **Widget 09·10** 은 neural network가 아니라 선형 회귀(파라미터 2개)와 파라미터 1개 모델로 원리를 보여주는 단순화된 예시입니다.
- **Widget 03 확장 (2026-11-30)**: 요청된 `bellman-fixed-point.html`은 내용이 거의 같아 새 파일 대신 기존 `discount-convergence.html`에 초기값 비교 모드, 예상 경로, Step ◀▶, contraction ratio, fixed point 존재 ≠ 수렴 설명을 추가했습니다. URL과 기본 화면은 그대로입니다. reward 범위는 −2–2에서 −2–3으로 넓혔습니다.
- **Widget 11** 은 1차 선형 모델 V_θ(s) = θs로 파라미터 공유를 보여줍니다. gradient descent의 learning rate는 한 state 반복 학습이 안정적인 α s² < 2를 만족하도록 0.2 이하로 제한했습니다. 파라미터 공유 자체가 발산을 일으킨다고 설명하지 않습니다.
- **Widget 12** 는 근사 오차를 직접 주입하는 수학 모델이며, 실제 fitted Q-iteration의 발산을 증명하지 않습니다. 상태 분류(Convergent/Biased/Oscillating/Divergent)는 r = 1, 0 ≤ γ < 1, ε ≥ 0 기준입니다.
- **Widget 13** 의 Q 값은 예시 표이며 실제 network 실행 결과가 아닙니다. 동률일 때 deterministic policy는 첫 번째 index를 고릅니다(numpy.argmax와 같은 규칙).
- **Widget 14–21의 강의 시간** 은 사용자가 준 명세의 timestamp를 `widgets.json`의 `timestamp` 필드로 옮긴 것이며, 강의 영상과 직접 대조하지 않았습니다.
- **확률적 위젯(18–21)** 은 seed가 있는 난수 생성기(mulberry32)로 실제 sampling을 수행합니다. 같은 seed·설정이면 결과가 재현됩니다.
- **Widget 18·19의 ε-greedy** 기본값은 탐색 시 greedy action을 제외하는 강의 방식이며, 전체 action에서 고르는 흔한 구현으로 전환할 수 있습니다. 동률일 때 greedy는 첫 번째 action입니다.
- **Widget 19** 의 Q 슬라이더 범위는 preset 3(Q = −100)을 담기 위해 −100–15입니다(명세의 −15–15보다 넓음).
- **Widget 20** 의 count-based 탐색은 알려진 deterministic transition을 쓰는 설명용 heuristic이며, exploration bonus를 학습하는 알고리즘이 아닙니다.
- **Widget 21** 은 5-state chain에서 tabular Q-learning을 실제로 수행합니다(γ = 0.9, behavior policy는 무작위).
- 패널 제목에 `text-transform: uppercase`를 쓰지 않습니다. γ → Γ, ε → Ε로 바뀌어 기호의 의미가 달라졌기 때문입니다(2026-11-30 수정, 모든 위젯의 패널 제목이 대문자 대신 원래 표기로 보입니다).
- 결합 문자(Ṽ, V̂)는 수식 글꼴에서 accent가 사라질 수 있어 `.acc-tilde`, `.acc-hat` 클래스로 그립니다.
- 수식 렌더링에는 KaTeX를 쓰지 않고 HTML/CSS로 표기했습니다. 외부 CDN 의존 없이 오프라인·Notion iframe에서 동일하게 보이게 하기 위함입니다. 복잡한 수식이 필요한 위젯이 생기면 KaTeX를 `assets/vendor/`에 넣어 도입할 수 있습니다.
- **Lecture 8 (2026-12-01 추가)**: 5개 위젯은 상단의 흐름 표시(`.flow`, standalone 전용)로 Q-learning → moving target → fitted Q-iteration → target network → DQN 순서를 잇습니다. 명세의 색 지정에 따라 Lecture 8에서는 **Bellman target = 초록**, **target network = 주황**, online network = 파랑을 씁니다(Lecture 7의 “Bellman target = 주황”과 다름).
- **L08 Widget 01·02** 는 단일 state self-loop(r = 1)에서 Q를 숫자 하나로 학습하는 스칼라 모델입니다. moving target으로 인한 실제 불안정성(function approximation에서의 발산)은 이 1차원 모델로 재현되지 않으며, 위젯 해설에도 그렇게 적었습니다. Widget 02에서 N = 1의 경로가 online Q-learning(Widget 01)과 같다는 것은 `math.test.mjs`로 확인합니다.
- **L08 Widget 03** 의 regression은 tabular 모델이 target을 정확히 맞추는 것으로 단순화했습니다. “Bellman backup” 버튼 = regression 후 즉시 복사이며, 결과 [0,0,10] → [0,9,10] → [8.1,9,10]은 명세와 같습니다.
- **L08 Widget 05** 의 K(수집 후 gradient update 수), N(복사 전 반복 수) 정의는 사용자 명세를 따른 것입니다. 강의 슬라이드와 문자 이름·정의가 다를 수 있으며 대조하지 않았습니다. 학습 결과는 시뮬레이션하지 않고 일정만 보여줍니다.
- **수식 렌더링**: Lecture 8 명세는 LaTeX 렌더링을 요청했지만, 저장소 원칙(외부 CDN 금지)과 작업 환경에서 KaTeX를 받을 수 없었던 사정으로 기존 위젯과 같은 HTML/CSS 수식 표기를 유지했습니다. KaTeX를 `assets/vendor/`에 넣으면 교체할 수 있습니다.
- **Lecture 8 Chapter 5 (2026-12-02 추가, Widget 06–11)**: 색은 명세에 따라 online = 파랑, hard update target = 주황, soft update target = 초록입니다. τ는 강의 정의 `θ̄ ← τθ̄ + (1−τ)θ`(τ = 기존 target의 가중치)를 쓰며, 위젯에 “Stable-Baselines3 등 여러 라이브러리는 τ를 online 쪽 가중치로 정의한다”고 적었습니다. online 파라미터 궤적 `θ_k = 5(1 − 0.97^k) + 0.6 sin(0.25k)`(`RLMath.synthTheta`)는 설명용 가상 값이며, target이 online 학습에 다시 주는 영향은 모델링하지 않았습니다. hard와 soft 중 어느 쪽이 우월하다고 쓰지 않았습니다.
- **L08 Widget 08** 의 “가중 평균 나이 ≈ τ/(1−τ)”는 t가 충분히 클 때의 기하분포 평균입니다. 파라미터 평균이 출력 평균과 같지 않다는 점(neural network는 비선형)도 해설에 적었습니다.
- **L08 Widget 09**: τ = 0.999에서 1,000 step 후 잔존 0.999^1000 ≈ 36.77%, 10,000 step 후 ≈ 0.0045%를 테스트로 확인합니다. 시간 척도 1/(1−τ)가 지나도 약 e⁻¹ ≈ 36.8%가 남는다는 점을 명시했습니다.
- **L08 Widget 10·11** 의 max Q 값과 transition 내용은 설명용 숫자입니다. Widget 11의 ring buffer는 기존 `createReplayBuffer`/`replayPush`(FIFO)를 그대로 쓰고, 칸 번호는 (k − 1) mod 6으로 계산합니다.
- **θ̄ 표기**: 수식 글꼴에서 결합 macron이 사라지는 문제를 피하려고 `common.css`에 `.acc-bar`(`<var class="acc-bar">θ</var>`)를 추가했습니다.
- **Lecture 8 Chapter 6–7 (2026-12-02 추가, Widget 12–18)**: 색은 명세에 따라 online/데이터 수집 = 파랑, target 갱신 = 주황, Q-function regression = 초록, overfitting·불안정 경고만 제한적으로 빨강입니다. 원본 슬라이드의 DQN “N = 1”은 오타이며 강의에서 N = 10,000으로 정정되었다는 사용자 명세를 Widget 13·18에 반영했습니다(슬라이드 원문은 대조하지 않음). UTD 5~10, target 갱신 주기 1,000~10,000은 경험적 시작점으로만 표기했습니다.
- **L08 Widget 12** 는 실행 횟수와 데이터 흐름만 세는 시뮬레이션이며 network 값은 계산하지 않습니다. 한 tick 안의 실행 순서는 ① 수집 → ③ regression → ② target 갱신으로 정했습니다. **Widget 13** 의 칸 수·반복 수는 구조를 보이기 위한 예시입니다.
- **L08 Widget 14** 는 수집 시간 자체를 0으로, update 시간을 일정하게 두고 수집 간격 안에 순차로 학습한다고 가정합니다. 데이터 로딩·통신 비용은 별도라고 명시했습니다.
- **L08 Widget 15·18** 은 tabular·exact regression 가정입니다. n-step target은 Goal에 닿으면 bootstrap을 제거합니다(`RLMath.nStepTarget`). Widget 15의 Step 버튼은 regression N번마다 복사하며, 시작 상태가 양수가 되기까지 필요한 regression 수를 (⌈L/n⌉ − 1)·N + 1로 표시합니다.
- **L08 Widget 16** 은 neural network 대신 선형 Q = w·φ로 파라미터 공유를 흉내 낸 개념 모델입니다. feature와 참값(용암 상태 −1 등)은 설명용입니다.
- **L08 Widget 17** 의 reward와 max Q_target 값은 설명용 숫자입니다. n > 1의 off-policy bias를 별도 callout으로 설명했습니다.
- **Lecture 8 Overestimation & Double DQN (2026-12-03 추가, Widget 19–25)**: 색은 명세에 따라 true Q = 초록, online network = 파랑, target network = 주황입니다(Widget 23은 명세대로 추정 Q = 주황). 모든 Lecture 8 페이지의 흐름 nav에 새 그룹을 추가했습니다(standalone 전용, 기능 변경 없음). 수식은 기존과 같이 HTML/CSS로 표기했습니다.
- **L08 Widget 19** 의 학습 곡선은 실제 Atari 데이터가 아닌 가상 곡선(Q = 1.35·G + 0.5)이며 화면에 그렇게 표시합니다. 한 episode의 return은 표본이고 Q는 기댓값이라는 점을 명시했습니다.
- **L08 Widget 20** 의 Q-value는 학습된 DQN 출력이 아니라 “남은 시간에 도달할 수 없는 거리”로 만든 가상 함수입니다(`RLMath.pongQ`). 공의 벽 반사 궤적은 정확히 계산합니다.
- **L08 Widget 22** 의 E[max] = μ + d(1 − 2^(1−m))은 독립 ±d 오차 모델에서만 성립하며, 2^m 경우 열거로 계산하고 closed form과 테스트로 대조합니다. 일반적으로 성립하는 것은 부등식 E[max] ≥ max E(Jensen)입니다.
- **L08 Widget 24** 는 마지막 state 한 곳의 오차만 전파시킵니다. 실제 DQN에서 매 backup마다 새 maximization bias가 더해지는 효과는 해설로만 설명합니다.
- **L08 Widget 25**: 같은 target network로 평가하므로 Double DQN target ≤ DQN target이 항상 성립함을 무작위 200개 사례로 테스트합니다. 기본 예시에서 Double DQN은 과소평가(−0.9)하며, Double DQN이 정확성을 보장하지 않는다는 점을 그대로 보여줍니다.
- **Lecture 8 Double Q-learning (2026-12-04 추가, Widget 25–31)**: 학습 흐름(Overestimation → Noise Decorrelation → Double Q-learning → Double DQN → Generalized → Clipped)에 맞추려고 기존 “DQN vs Double DQN”의 표시 번호를 25 → 27로 바꿨습니다. 파일 경로·id·기본값은 그대로라 이미 삽입된 Notion URL은 영향이 없습니다. 명세의 Widget 3(Target Calculator)은 이 위젯을 확장(“Target network 복사” 버튼 이름·설명, online만 gradient update 대상이라는 해설)하는 것으로 대신했고, 명세의 action 이름 A/B/C는 Network A/B와 헷갈리지 않도록 a<sub>1</sub>–a<sub>3</sub>로 유지했습니다. 흐름 nav는 “Overestimation bias / Double Q-learning / Exploration schedule” 세 그룹으로 나눴습니다. 수식은 LaTeX 대신 기존과 같은 HTML/CSS 표기입니다(외부 CDN 금지 규칙).
- **L08 Widget 25 (오차 상관)**: 명세대로 εA = σZ1, εB = σ(ρZ1 + √(1−ρ²)Z2)로 만듭니다. ρ = 0이면 E[Q_B(â)] = E[Q_true(â)] ≤ max Q_true(평균적으로 과소평가), ρ = 1이면 A의 평가와 같아짐을 테스트합니다. 같은 seed는 ρ와 무관하게 같은 Z1, Z2를 쓰므로 ρ만의 효과가 보입니다.
- **L08 Widget 26 (Original Double Q-learning)**: 한 transition 반복, Q(s′,·) 고정의 단순화 모델입니다. 실제 알고리즘은 매 step 동전을 던져 Q_A 또는 Q_B 하나만 업데이트합니다(van Hasselt, 2010).
- **L08 Widget 28 (Target 동기화)**: online 오차를 AR(1)(지속성 κ)로 둔 개념 모델이며 실제 학습 결과가 아닙니다. lag k에서 오차 상관이 κ^k라는 것은 이 모델의 성질입니다. 복사 시점과 N = 1, κ = 1에서 DQN = Double DQN임을 테스트합니다.
- **L08 Widget 29 (일반화)**: “선택과 평가의 분리” 관점의 연결만 보여주며, DDPG처럼 target actor를 쓰는 등 실제 알고리즘의 세부는 다르다고 명시했습니다.
- **L08 Widget 30 (Clipped Double Q)**: 같은 분산·상관 ρ의 정규 오차에서 E[min(Q1,Q2)] − Q = b − σ√((1−ρ)/π)를 Monte Carlo와 비교 테스트합니다. TD3(Fujimoto et al., 2018)에서 제안된 방법으로 소개했습니다.
- **L08 Widget 31 (ε decay)**: exponential decay는 T에서 정확히 ε_final이 되도록 기하 보간으로 정의했습니다(라이브러리마다 정의가 다름). Nature DQN의 1.0 → 0.1(100만 frame) 선형 감소는 논문 설정을 예시로 든 것입니다.
- **Lecture 8 Chapter 12–13 (2026-12-04 추가, Widget 30, 32, 34–39)**: 흐름(Double Q → 일반화 → Clipped → Ensemble → Practical tips → 평가·복습)에 맞추려고 표시 번호를 Clipped Double Q 30 → 31, ε decay 31 → 33으로 바꿨습니다(경로·id·기본값은 그대로). 위 “L08 Widget 30/31” 메모는 각각 현재 ㉛, ㉝입니다. 명세 Widget 2(Clipped)는 새 위젯 대신 ㉛에 online critic 2 + target critic 2 + actor 구조도와 Double DQN 비교표를 추가했습니다. 명세 Widget 1은 ㉙와 겹치지만 사용자 요청으로 “greedy → 일반 policy 수식 과정”에 초점을 둔 ㉚을 따로 만들었고, Widget 9도 ③과 겹치지만 사용자 요청으로 복습용 ㊴를 따로 만들었습니다. 수식은 이번에도 HTML/CSS 표기입니다.
- **㉚ Greedy → Policy**: max<sub>a′</sub>Q = Σπ<sub>greedy</sub>Q로 쓰고 π를 일반 policy로 바꾼 expected target r + γE<sub>π</sub>[Q<sub>φ′</sub>]를 보여줍니다. 비교를 위해 π<sub>θ</sub>를 online Q의 softmax로 두었으며 실제 actor 학습은 아닙니다. entropy 항 등 알고리즘별 세부는 생략했습니다.
- **㉛ 구조도**: TD3 원 논문 구성을 단순화했습니다(target policy smoothing noise, critic 1 기준의 지연된 actor 업데이트는 문장으로만 언급). Clipped Double Q가 왜 효과적인지 완전히 증명된 것은 아니라고 명시했습니다.
- **㉜ Ensemble**: 오차를 Q<sub>true</sub> + b + σ(√ρZ0 + √(1−ρ)Zi)로 둔 개념 모델. M = 2, ρ = 0에서 E[min] − (Q + b) = −σ/√π를 테스트합니다. REDQ 전체(높은 UTD, actor 학습 등)를 구현한 것이 아니라고 명시했습니다.
- **㉞ Buffer 용량**: 4개 지역 × 6개의 고정 예시이며 mini-batch는 비복원 균등 추출입니다. “지역 수”는 다양성의 단순 지표이지 실제 통계적 상관이 아니라고 명시했습니다.
- **㉟ 학습 곡선**: 보상 발견 확률 = p × ε, 이후 전파·개선 구간 모양은 설명용 모델입니다(실제 데이터 아님).
- **㊱ Huber / ㊲ Gradient clipping**: gradient는 δ에 대한 미분입니다. 두 방법은 적용 위치(sample별 loss vs 전체 parameter gradient)가 다르고 수학적으로 같은 방법이 아니라고 명시했습니다. κ = 1, c = 10 같은 값은 흔한 설정일 뿐 최적값이 아니라고 적었습니다.
- **㊳ 여러 seed**: 개념적 곡선임을 페이지 상단에 표시했습니다. 표준편차는 표본 표준편차(n − 1)입니다.
- **Lecture 8 Chapter 14–15 (2026-12-04 추가, Widget 40–50)**: 명세 Widget 6(Bellman Fixed Point)은 7강 ③ Discount Factor and Convergence와 같은 내용이라 만들지 않고 ㊻의 배경 설명에서 링크했습니다. 명세 Widget 8·9는 7강 ⑦·⑨와 겹치지만 각각 contraction 상한, projection Π·Ω에 초점을 둔 새 위젯(㊻, ㊼)으로 만들었습니다. 수식은 HTML/CSS 표기입니다.
- **㊶·㊷**: Q 함수는 설명용 1D 함수(복잡도가 클수록 global 봉우리가 좁아짐)입니다. 고차원 표는 좋은 영역이 차원마다 같은 비율로 독립이라는 단순화입니다. CEM은 σ 하한 10⁻³, action은 [−2, 2]로 clip합니다.
- **㊸**: μθ(s) = θ·s, s = 1.5 고정의 1-파라미터 개념 모델이며 critic은 고정입니다. dQ/da는 해석적 미분이고 테스트에서 수치 미분과 비교합니다.
- **㊹**: DDPG(Lillicrap et al.) 구성을 단순화한 구조도입니다. critic loss는 buffer의 action, actor objective는 현재 actor의 출력을 쓴다는 점을 단계별로 구분했습니다.
- **㊻**: reward는 goal로 들어가는 전이에서 1, goal은 terminal(V = 0), 장애물은 상태가 아님. 매 backup에서 ‖BV − V*‖∞ ≤ γ‖V − V*‖∞를 테스트합니다.
- **㊼·㊽**: ㊽은 명세의 정확한 반례(V(w) = (w, 0.5w), BV = (γw, γw), w′ = 1.2γw)이며 강의 슬라이드가 아닌 보충 반례라고 페이지에 표시했습니다. L2 투영의 비확장성은 닫힌 볼록집합에 대한 정확한 직교 투영일 때 성립한다고 명시했고, fitted VI가 “항상 발산”이 아니라 “일반적인 수렴 보장이 없다”고 표현했습니다.
- **㊾**: 오차 함수 e(s)는 설명용이며 실제 최대는 2001점 격자로 계산합니다.
- **㊿**: 노드 설명은 강의 내용을 정리한 요약입니다. Off-policy actor-critic의 예로 SAC(entropy 항)를 들었습니다.
- `tests/e2e.mjs` 의 대시보드 위젯 수 검사는 이제 `widgets.json`에서 개수를 읽습니다(이전에는 21로 고정되어 Lecture 8 추가 후 맞지 않았음).
- **Lecture 9 (2026-12-22 추가, Widget 1–6)**: 수식은 기존과 같은 HTML/CSS 표기입니다(외부 CDN 금지). 강의 슬라이드가 제공되지 않아 모든 수치는 설명용 개념 예시입니다.
- **L09 ① GAE**: 설명용 MDP(s₀에서 good/bad 확률 0.5, 첫 reward ±1, 이후 9 step 평균 0, reward noise σ = 1, critic 오차 V̂(s₀) = V + ε, good branch +ε, bad branch −ε). advantage 추정의 bias·분산과 PG(θ = logit)의 bias·분산은 정확한 식으로 계산하고, λ = 1에서 advantage bias = −ε(상태 baseline 오차)이지만 PG bias = 0임을 테스트합니다. 히스토그램만 seed 시뮬레이션입니다.
- **L09 ② 학습 효율**: “multi-step PG”는 보정 없이 같은 batch를 K번 쓰는 가상의 알고리즘이며, 블록 길이(수집 3, critic 1.2, actor 0.6)는 상대 비용을 보이기 위한 임의 값입니다.
- **L09 ③ 분포 불일치**: 모든 상태에서 같은 행동 확률을 쓰는 단순화 환경입니다. 상태 분포는 T step 후 위치(오른쪽 − 왼쪽 이동 수)의 이항분포입니다.
- **L09 ④ Gaussian 발산**: θ = (μ, log σ), surrogate Σ A log 𝒩(a; μ, σ²)의 정확한 gradient로 업데이트합니다(수치 미분과 비교 테스트). negative advantage가 있으면 surrogate가 위로 유계가 아니라 유한 step 안에 σ → 0, |μ| → ∞로 발산하므로 σ < 10⁻³ 또는 |μ| > 50에서 정지합니다.
- **L09 ⑤ Importance sampling**: 행동 2개, f는 고정 숫자. IS 추정의 per-sample 분산은 정확한 식, 히스토그램은 1000 batch 시뮬레이션입니다. π_old = 0인 행동은 ratio를 “정의 안 됨”으로 표시하고 기댓값이 참값과 달라짐을 보여줍니다.
- **L09 ⑥ 개념도**: 마지막 노드의 “다음 방향”(policy 변화 제한, ratio clipping 등)은 일반적으로 알려진 방향의 소개이며 특정 강의 내용을 단정하지 않습니다.
- **Lecture 9 Importance Sampling & Off-policy PG (2026-12-22 추가)**: 명세 Widget 1은 ⑤를 확장(행동 분포·보상 기여 막대, batch 추정 오차)했고, 마지막 개념도는 기존 개념도를 확장해 TRPO/PPO까지 잇고 표시 번호를 6 → 11로 옮겼습니다(경로·id 유지). Widget 2–6은 새 위젯 ⑥–⑩입니다.
- **Lecture 9 State vs Action Distribution (2026-12-23 추가)**: 2D 위젯 앞에 보는 기초 예제로 새 ⑨를 넣고, 기존 ⑨ 2D·⑩ surrogate·⑪ 개념도의 표시 번호를 ⑩·⑪·⑫로 옮겼습니다(경로·id 유지). 상태 하나·행동 하나만 보는 설명용 예시이며, 데이터 100개 횟수는 기댓값입니다.
- **Lecture 9 Developing PPO (2026-12-23 추가)**: 명세의 Widget 1, 4, 5, 6과 PPO Clipping은 새 위젯 ⑫, ⑭, ⑮, ⑯, ⑰이고, 연동이 필요한 Widget 2·3은 한 페이지 ⑬에 넣었습니다. 최종 개념도는 기존 개념도를 명세의 12단계 흐름(… → 고정 데이터 과적합 → 과도한 policy 변화 → policy 변화 제한 → PPO)으로 바꾸고 표시 번호를 ⑱로 옮겼습니다(경로·id 유지). 수식은 KaTeX/MathJax 대신 HTML/CSS 표기입니다(외부 CDN 금지). ⑫ 위쪽 단계 진행은 개념 애니메이션이고, ⑫ 아래 학습·⑬·⑭·⑯·⑰은 실제 계산입니다. ⑬·⑯·⑰은 한 step이 폭주하지 않도록 gradient norm을 1로 자르며(PPO clipping과 별개), ⑬의 “수동 예시”는 최적화 결과가 아닌 설명용 policy로 표시합니다. ⑮의 advantage는 critic 대신 reward-to-go − 평균입니다. 1-step bandit 예시라 실제 PPO의 상태 분포·minibatch·value loss는 다루지 않습니다.
- **Lecture 9 PPO Clipping Lab (2026-12-24 추가)**: 명세의 Widget 1–6, 8, 9는 새 위젯 ⑱–㉕이고, Widget 7(실행 흐름)은 ⑫를 vanilla / multi-step IS / PPO 3열 12단계로 확장했습니다. 최종 개념도는 명세의 12단계 흐름(… → Clipping → Bad trade → min → PPO → GAE critic target·entropy)으로 바꾸고 표시 번호를 ㉖으로 옮겼습니다(경로·id 유지). 수식은 KaTeX/MathJax 대신 HTML/CSS 표기입니다. ⑲는 “gradient가 0이 아니면 확률 (1 + c)배” 규칙의 설명용 시뮬레이션이고, ⑳·㉑·㉒·㉔·㉕는 정확한 식, ㉓은 실제 gradient 최적화입니다(세 알고리즘 모두 gradient norm ≤ 1). ㉓의 기본 환경에서는 여러 batch 후 IS의 실제 J가 PPO보다 높게 나오며, PPO가 항상 더 높은 성능을 보장하지 않는다는 점을 위젯에 적었습니다. ㉔는 결정적 예시라 target의 분산은 보이지 않습니다.
- **Lecture 10 (2026-12-26 추가)**: 명세의 Widget 1–10을 `lectures/lecture-10/` ①–⑩으로 만들었습니다. 9강과 겹치는 개념(③ ≈ 9강 ⑥, ④ ≈ ⑧, ⑤ ≈ ⑦, ⑥·⑨ ≈ ⑨·⑩, ② ≈ ②·⑫, ⑩ ≈ ⑪)은 10강의 “이론적 정당화” 관점으로 다시 구성하고 관련 9강 위젯을 링크했습니다. 색은 9강과 같게 old policy = 주황, new policy = 파랑, 오차·위험 = 빨강입니다(명세의 old 파랑 / new 주황 대신, 사용자 결정). 수식은 HTML/CSS 표기입니다. ④는 시점별 비율이 일정하다고 가정하고, ⑤는 seed로 만든 예시 비율, ⑦은 2-step MDP를 열거한 정확한 gradient, ⑧·⑨는 정확한 식, ⑩은 명세의 예시 함수(PPO 목적함수나 보장식 아님)입니다. ①의 policy improvement 식과 TRPO / KL penalty 식은 표준 결과를 요약한 것입니다.
- **Lecture 10 (2) Policy gradient as policy iteration · PDL (2026-12-26 추가)**: 명세의 Widget 1–8을 10강 ⑪–⑱로 만들었습니다. ⑫·⑰·⑱은 명세의 숫자(π = [0.3, 0.4, 0.3], Q = [10, 4, 0] / 접근·파지 로봇, 기존 V(s₀) = 2.5, V(s₁) = 5)를 그대로 쓰는 정확한 계산입니다. ⑯의 각 줄 값은 ⑰ 환경의 trajectory를 열거해 줄마다 따로 계산하므로 유도의 등식을 숫자로 확인할 수 있습니다. ⑪은 개념도, ⑬은 2차 함수 예시입니다. 확률적 환경에서 TD error는 조건부 기댓값으로만 advantage와 같다는 점을 ⑯에 명시했습니다.
- **L09 ⑥**: 1D 복도, 미끄러짐 dynamics. dynamics·초기 확률을 바꿔도 ratio가 불변임을 테스트합니다.
- **L09 ⑦**: 각 ratio가 한 번씩만 곱해지도록 미래 보정을 Π_{t″=t+1}^{k}로 썼습니다(현재까지의 곱 Π_{1..t}에 w_t 포함). 자료에 따라 t부터 쓰는 표기도 있어 위젯 해설에 적었습니다.
- **L09 ⑧**: E[W] = 1, Var[W] = (E[w²])^H − 1, 중앙값 ≈ exp(−H·KL(π_old‖π_new))는 정확한 식이며 샘플은 seed 시뮬레이션입니다. ESS = (ΣW)²/ΣW².
- **L09 ⑨**: 6×6 grid, 상태와 무관한 policy, 목표 진입 reward 1, γ = 1, H step. 시점별 상태 분포 L1 ≤ 2(1 − (1 − ε)^t) ≤ 2εt (ε = 행동 분포 TV)를 테스트합니다. 근사 J̃는 old 상태 분포 × new 행동 확률입니다.
- **L09 ⑩**: 1-step Gaussian bandit(R(a) = exp(−(a − a*)²/0.5)), J(θ)와 KL(π_old‖π_θ)은 닫힌 식. surrogate는 ratio·advantage의 샘플 평균(baseline = 평균 보상)이며 clipping을 쓰지 않습니다. θ = θ_old에서 surrogate gradient = vanilla PG 추정임을 테스트합니다.
- **Lecture 10 (3) 상태 분포 bound · KL · natural gradient (2026-12-27 추가)**: 슬라이드 10–33과 강의 자막을 바탕으로 10강 ⑳, ㉔, ㊷–57번을 만들었습니다(처음에는 ⑲–㉖이었고, 아래 Lecture 10 (4)를 끼워 넣으며 번호가 바뀌었습니다). 슬라이드와 다르게 쓴 곳: 상태 분포 TV는 εt(슬라이드 17은 2εt), 일치 확률은 1 − ε(슬라이드 12의 오타, 강의에서 정정), 목적함수 하한은 max|f|(슬라이드 13은 max f), natural gradient의 step size 분모는 ∇JᵀF⁻¹∇J(슬라이드 28·30은 ∇JᵀF∇J). 55번에서 두 분모의 결과를 비교합니다.
- **L10 ㊷**: C를 H·r_max 상수로 두면 Ā와 오차 항이 모두 ε에 비례해 하한이 양수가 되지 않습니다. E_{a~old}[A^old] = 0이라 f도 0으로 가는 것까지 써야 “작은 ε이면 개선 보장”이 성립합니다.
- **L10 53번·57번**: 1-step Gaussian bandit입니다. 53번은 기댓값을 정확히 계산하고 내부 step size를 β/σ²에 맞춰 줄이며, 57번은 seed가 있는 샘플을 씁니다. TRPO에 line search는 넣지 않았습니다.
- **L10 56번**: s′ = s + a, γ = 0.95, 정상 분포 대신 discounted 상태 분포로 Fisher를 계산합니다. Peters & Schaal(2008) 그림의 재현이 아니라 같은 현상을 보이는 설명용 계산입니다.
- **Lecture 11 Variational Inference (2026-12-27 추가)**: 슬라이드 lec-11과 강의 영상의 자동 자막을 바탕으로 11강 ①–⑦을 만들었습니다. Entropy·KL의 일반 설명은 9강 ㉕, 10강 ㊿를 링크하고 11강에서는 q를 고르는 관점만 다룹니다. 모든 수치 예시는 설명용이며 강의의 수치가 아닙니다.
- **L11 슬라이드 메모**: 슬라이드 15의 KL 첫 인자 q_i(x_i)는 q_i(z)의 오타입니다(교수가 강의에서 정정). 슬라이드 12의 “maximizing this maximizes log p(x_i)”는 엄밀하게는 lower bound를 올린다는 뜻입니다. ⑦에서 간격이 클 때 ℒ은 오르고 log p(x)는 내려가는 예를 보이고 테스트합니다.
- **L11 ⑤·⑥**: 링크 길이 1인 2-link 팔에서 손까지의 거리는 |1 + e^{iz}| = 2cos(z/2)입니다. z ~ N(0, 1), 측정 noise 0.2이며 기댓값·gradient·KL은 수치 적분합니다. ⑥은 ℒ + (직접 적분한 KL) = log p(x)를 테스트합니다. Gaussian q의 ℒ에는 지역 최적값이 여럿 있어 최적화 버튼은 두 출발점 중 나은 쪽을 고릅니다.
- **L11 ⑦**: 비중 0.5, σ = 0.5 고정, 평균 두 개만 학습합니다. 슬라이드 17의 gradient step 대신 θ를 닫힌 식으로 한 번에 최적화합니다(η = 1이면 EM).
- **Lecture 12 Variational Inference in RL (2026-12-27 추가)**: 슬라이드 lec-12와 강의 영상의 자동 자막을 바탕으로 12강 ①–⑫를 만들었습니다. ⑧은 7강 GridWorld Value Iteration, ⑨는 7강 Exploration Strategy와 9강 ㉕, ⑤는 11강 ①·②와 일부 겹치지만 각각 backward message, V = log Σ exp Q, 학습용 encoder에 초점을 둡니다(사용자 결정). 모든 수치 예시는 설명용이며 강의의 수치가 아닙니다.
- **L12 슬라이드 메모**: 슬라이드 9의 첫 식 J(φ) ≈ …는 ∇J(φ)입니다(교수가 강의에서 정정). 슬라이드 17의 conditional VAE bound에서 q(z|s)는 슬라이드 14처럼 행동도 보는 q(z|s, a)로 읽어야 하고, diffusion의 기댓값은 KL 항과 같은 q(·|a₀)입니다. 강의 음성은 noising을 prior, denoising을 posterior라고 말하지만 슬라이드 17의 표시(noising = q, denoising = p)가 맞습니다. 슬라이드 27·30의 β_t(s_{t+1}, a_{t+1})은 β_{t+1}입니다.
- **L12 상수**: β_t(s) = E_{a~p(a|s)}[β_t(s, a)]와 V = log ∫ exp Q는 균일한 prior의 상수(log |A|)만큼 다릅니다. π = exp(Q − V)의 합이 1이 되는 것은 뒤쪽 정의입니다. ⑧·⑨는 뒤쪽을 쓰고 ⑪은 prior를 그대로 둡니다.
- **L12 ①**: θ를 고정한 linear-Gaussian 모델이라 직선 encoder로 posterior를 정확히 맞출 수 있습니다. **②**의 baseline은 보충입니다. policy gradient 추정의 분산은 닫힌 식으로 구하고 시뮬레이션과 비교합니다.
- **L12 ④**: decoder 평균은 q가 주어졌을 때의 최적값 Σ q_j x_j / Σ q_j입니다. KL 무게 c는 강의에 없는 보충이며(c = 1이 강의의 ℒ), c = 0은 수렴하지 않으므로 1,200 step에서 멈춥니다. **⑤**의 decoder는 직접 정한 함수입니다.
- **L12 ⑥**: 신경망 대신 정확한 E[a₀|a_τ]를 쓰는 DDPM sampling입니다. 역방향 분산은 q(a_{τ−Δτ}|a_τ, a₀)의 분산이라 단계 수가 적으면 봉우리가 진짜보다 좁게 나옵니다.
- **L12 ⑦·⑧·⑫**: 같은 차선 세계를 씁니다. V₁ = log Z, policy의 곱 = 경로 확률, α·β = 시점별 주변분포를 모든 경로를 나열한 결과와 비교해 테스트합니다. 마지막 시점에는 행동이 없습니다.
- `ONLY=lecture-12 node tests/e2e.mjs`처럼 공통 검사를 한 강의만 돌릴 수 있습니다(전체 검사는 그대로 `node tests/e2e.mjs`).

- **Lecture 10 (3) State marginal과 surrogate objective (2026-12-27 추가)**: 명세의 Widget 1–7을 10강 60–66번으로 만들었습니다(사용자 요청으로 기존 ⑮·⑨·⑱·⑳·⑰·①과 겹치는 내용도 새 위젯으로). 61번은 1-step 예시(전진 80%, 도달 70%)로 action probability와 state probability를 분리합니다. 62번의 점은 기존 데이터 100개와 새 policy 기댓값 방문 수의 예시입니다. 64번의 (1 − ε)^H는 이탈 후 복귀하지 않는 단순화 환경에서만 정확하다는 점을 명시했습니다. 65번는 명세의 식(10pq − 2.5, 5(p − 0.5) + 5(q − 0.5))과 프리셋 4개, 2차원 contour를 정확히 계산합니다. 66번은 PPO-clip이 KL이나 policy 변화량을 엄밀히 제한하지 않는다고 적었습니다.
- **Lecture 10 (4) Distribution change bound · TV · maximal coupling · trust region (2026-12-27 추가, 12-28 보완)**: 명세의 Widget 1–11 중 이미 있던 내용(Widget 2·5 → ⑳, Widget 7 → ㉔)은 새로 만들지 않고 링크했고, 나머지 8개를 강의 설명 순서에 맞춰 ⑲, ㉑, ㉒, ㉓, ㉕, ㉖, ㉗, ㊻로 끼워 넣었습니다. Widget 9(독립 샘플링 vs maximal coupling)는 처음에 ㉔로 연결했지만 행동 3개 구성이라 명세와 달라 ㉕로 따로 만들었습니다. 그 뒤의 기존 위젯은 번호가 밀렸습니다(아래 Lecture 10 (5) 이후 번호는 ㊷, ㊻, ㊿–57번). 모든 수치 예시는 설명용 보충 예시입니다. ㉒는 p_mistake와 p_old의 TV가 정확히 D가 되도록 만든 3-상태 예시로 등호(1–4단계)와 부등호(5·7단계)를 구분합니다. ㉓의 경로 모델은 “한 번 벗어나면 돌아오지 못한다”는 가정이라 벗어난 비율의 기댓값이 정확히 1 − (1 − ε)^t입니다. ㉕는 독립 − maximal = 2q(1 − p) ≥ 0(p ≥ q)을 테스트합니다. ㉖의 비대각선은 잔여분의 곱 / TV로 만든 한 가지 maximal coupling이며(행동 3개 이상이면 유일하지 않음), 대각선 합 = 1 − TV를 테스트합니다. ㊻은 1차원 설명용 함수(J = 1 + 1.2x − 0.9x², L = 1 + 1.2x − 0.2x²)이고, 실제 제약은 상태별 행동 분포의 TV라는 점과 TRPO·PPO가 이후 주제라는 점을 명시했습니다.
- **SVG 글자 색**: `.viz text`의 기본색이 `.fill-*` 색 클래스보다 우선해 색을 지정한 SVG 글자가 검게 보이던 문제를 `common.css`에서 고쳤습니다(`.viz text.fill-blue` 등).
- **Lecture 10 (5) Bounding the objective value (2026-12-28 추가)**: 명세의 Widget 1–16을 모두 새로 만들어 coupling(㉗) 뒤에 강의 순서대로 넣었습니다(㉘–㊶, ㊸, 58번). 기존 “목적함수 하한(복도)”은 ㊷, “Trust region 아이디어”는 ㊻로 옮겨 같은 묶음에 넣었고, 그 뒤의 KL·natural gradient 묶음은 ㊿–57번, state marginal 묶음은 60–66번이 되었습니다. 원문자(①–57번)가 50까지만 있어 51 이상은 “60번”처럼 숫자로 표기합니다. 모든 수치 예시는 보충 예시입니다. ㉚은 1–3단계(등식)와 4·6·7·8단계(부등식)를 배지로 구분하고, εt를 실제 TV보다 작게 두면 7단계가 깨진다고 표시합니다. ㉟는 |r| ≤ r_max이면 |A| ≤ 2R, r ≥ 0이면 |A| ≤ R(R = H r_max 또는 r_max/(1 − γ))입니다. ㊳은 r ≥ 0, C = H r_max로 B = ε r_max H²(H − 1)을 계산하고, 성능 차이의 최대값 H r_max와 비교합니다(ε = 0.01이면 H ≤ 10에서만 B < H r_max). ㊴는 슬라이드가 생략한 γ^t를 넣어 B = 2εCγ/(1 − γ)²를 씁니다. ㊶은 C = 5, B = Σ_{t=0}^{1} 2εtC = 10ε로 두면 이 환경에서 Ā ≤ B, 즉 하한이 항상 0 이하라 개선을 한 번도 증명하지 못한다는 점을 그대로 보여줍니다. ㊸은 속도 a ~ N(v, σ²)로 움직이는 로봇의 위치 분포 TV(정규분포끼리의 정확한 식, Φ는 Abramowitz–Stegun 근사로 계산)를 worst-case bound와 비교하고, σ = 0이면 1 cm 차이도 TV = 1임을 보여 물리적 거리와 TV를 구분합니다. 58번는 TRPO·PPO가 이 bound를 그대로 최적화하지 않는다고 명시합니다.
- **Lecture 10 (6) Where are we at so far · constrained policy optimization · ratio clipping (2027-01-02 추가)**: 명세의 Widget 1–9를 모두 새로 만들어 강의 순서대로 넣었습니다: ㊹ trajectory weight 누적, ㊺ 두 근사의 정당화(“Where are we at so far?”), ㊼ TV 제약 최적화, ㊽ 작은 변화와 ε² bound, ㊾ TV vs KL(L/R)(constrained policy optimization 묶음, 기존 Trust region ㊻·Gaussian TV-KL ㊿과 함께), 51번 ratio와 positive advantage, 52번 PPO clipping, 54번 학습 사이클(ratio clipping 묶음, 기존 PPO-KL 53번과 함께), 59번 9–10강 전체 흐름도(기존 총정리 58번과 함께). 이 때문에 기존 위젯 번호가 바뀌었습니다(Trust region ㊹ → ㊻, 총정리 ㊺ → 58번, Gaussian TV-KL ㊻ → ㊿, PPO-KL ㊼ → 53번, natural gradient ㊽–㊿ → 55–57번, state marginal 51–57번 → 60–66번). ㊺는 접근·파지 로봇에서 PDL 값이 실제 개선량과 정확히 같고(등식) 상태 분포를 바꾼 surrogate만 10(p − 0.5)(q − 0.5)만큼 틀린다는 것(근사)을 계산으로 보입니다. ㊼은 선형계획의 해(가장 좋은 행동에 ε을 더하고 가장 나쁜 행동부터 빼기)를 무작위 방향 비교로 테스트합니다. ㊽은 |f| ≤ 2εA_max를 C에 넣어 B ≤ 4γε²A_max/(1 − γ)²를 유도하고, 개선 방향이 없으면(a = 0) 작은 ε도 개선을 보장하지 않음을 표시합니다. 52번은 clipping parameter를 명세대로 δ로 쓰고 TV의 ε, KL 한도 δ_KL과 다른 양임을 명시합니다. 54번의 순환도는 일반적인 PPO 구현 절차를 그린 보충 설명입니다.
