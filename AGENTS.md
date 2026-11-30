# AGENTS.md — 개발 지침

이 저장소를 수정하는 coding agent(및 사람)를 위한 규칙입니다. 기존 아키텍처·디자인·URL을 유지하면서 위젯을 추가하는 것이 목표입니다.

## 1. 프로젝트 목적

UC Berkeley CS185/285 Deep RL 학습용 interactive widget 모음. 사용자가 변수를 조절하며 수식이 결과에 어떻게 작용하는지 확인하는 **학습 자료**이며, GitHub Pages로 배포해 Notion Embed 블록으로 삽입한다. 일회성 사이트가 아니라 강의가 진행될 때마다 위젯을 계속 추가하는 장기 인프라다.

- 사용 언어: 설명은 한국어, 기술 용어는 영어 (Q-value, bootstrapping, discount factor …)
- 메인 페이지는 교재가 아니라 위젯 **목록/탐색** 페이지다.

## 2. Directory Structure

```text
index.html                    Dashboard — data/widgets.json을 fetch해서 렌더링
assets/css/common.css         디자인 토큰 + 공통 컴포넌트 + embed mode
assets/js/common.js           window.RLW — 모드/테마, control(), Player, barChart, lineChart, xyChart, copy
assets/js/math-utils.js       window.RLMath — 순수 계산 함수 (UMD, Node에서 require 가능)
data/widgets.json             위젯 메타데이터 (단일 출처)
lectures/lecture-XX/<slug>.html   위젯 페이지 (lecture 번호는 두 자리)
templates/widget-template.html    새 위젯의 시작점
tests/                        math.test.mjs, check-registry.mjs, e2e.mjs
.github/workflows/deploy.yml  test → GitHub Pages deploy
```

- 아직 구현하지 않은 위젯을 빈 파일로 만들지 않는다.
- 새 위젯 추가를 위해 기존 구조를 재구성하지 않는다.

## 3. 기술 스택

- HTML5, CSS3, Vanilla JavaScript, SVG. 빌드 단계 없음.
- React/Vue/Next.js 등 프레임워크, 번들러, 서버, DB, API Key, 로그인 도입 금지.
- 외부 CDN 의존을 피한다. 라이브러리가 꼭 필요하면 `assets/vendor/`에 파일로 포함한다.
- 모든 경로는 **상대 경로**. 루트 절대 경로(`/assets/...`)는 `https://USER.github.io/rl_learning_widgets/` 하위 경로에서 깨진다. (`check-registry.mjs`가 검사)

## 4. 디자인 시스템

`common.css`의 CSS custom property만 사용한다. 새 색상을 하드코딩하지 않는다.

| 토큰 | 의미 |
|---|---|
| `--c-blue` | 일반 변수, state, Q-value |
| `--c-green` | 선택된 action, 개선된 결과, 최댓값 |
| `--c-orange` | reward, Bellman target, 주요 계산 과정 |
| `--c-red` | error, divergence, 제한사항 |
| `--c-gray` | 보조 정보, 비활성 요소 |

- 색만으로 의미를 전달하지 않는다. 항상 텍스트(“Greedy action: A”, “발산”)나 수치를 함께 표시한다.
- 흰색/중립 배경, 얇은 테두리, radius 4–6px, 그림자·그라데이션 없음.
- Light/Dark 모두 토큰으로 처리된다. SVG는 `fill-*`, `stroke-*` 클래스를 사용한다. (`fill="#..."` 금지)
- 375px 폭에서 페이지 가로 스크롤이 없어야 한다. 넓은 표/수식은 작은 화면에서 줄바꿈·축약한다.
- 공통 컴포넌트: `.widget`, `.panel`, `.grid-2`, `.control`(+ `.accent-*`), `.btn`, `.eq`, `.stats/.stat`, `.badge`, `.callout`, `table.data`, `.viz`, `.legend`.
- 수식 안의 Ṽ, V̂처럼 accent가 붙은 기호는 결합 문자 대신 `<var class="acc-tilde">V</var>`, `<var class="acc-hat">V</var>`를 쓴다. (수식 글꼴에서 결합 accent가 사라짐)
- `text-transform: uppercase`를 쓰지 않는다. γ → Γ, ε → Ε처럼 그리스 문자의 의미가 바뀐다.
- 확률적 실험은 `RLMath.makeRng(seed)`로 seed를 받아 재현 가능하게 만들고, 미리 정한 결과를 보여주지 않는다.
- 위젯 전용 스타일은 해당 HTML의 `<style>`에 둔다. 여러 위젯에서 쓰이면 `common.css`로 옮긴다.

## 5. 위젯 개발 규칙

1. `templates/widget-template.html`을 복사해서 시작한다.
2. `<head>`에서 `math-utils.js` → `common.js` 순서로 defer 없이 로드한다. (embed/theme 클래스를 첫 렌더 전에 적용)
3. 상태 → 계산 → 렌더 흐름을 지킨다:
   - 입력값은 `RLW.control(id, onChange)`로만 읽는다. (range + `input[type=number][data-for=id]` 동기화, 범위 밖 입력은 `aria-invalid` 처리 후 무시)
   - `compute()`는 순수하게 결과 객체를 만든다.
   - `render(result)`는 **같은 결과 객체**로 수식·차트·표·수치를 모두 그린다. 수식과 시각화가 서로 다른 값을 보이면 버그다.
4. 모든 입력 변경은 즉시 반영한다. Reset 버튼은 모든 입력과 애니메이션 상태를 초기값으로 되돌린다.
5. 애니메이션은 `RLW.Player`를 사용하고, 사용자가 다른 입력을 바꾸면 정지한다.
6. NaN, Infinity, 0으로 나누기를 화면에 그대로 노출하지 않는다. `RLMath.fmt()`를 사용하고 정의되지 않는 경우는 문장으로 설명한다.
7. 위젯과 직접 관련 없는 긴 설명·가정은 `.standalone-only` 안에 둔다.
8. 페이지에는 header(메인 링크 + 테마 버튼), `.breadcrumb`의 “← 위젯 목록” 링크, footer(URL / Embed URL 복사)를 유지한다.

## 6. 수학적 정확성

이 프로젝트는 UI 데모가 아니라 RL 학습 자료다. 정확성이 디자인보다 우선이다.

- V-function과 Q-function, max와 argmax, 현재 action과 다음 action, reward와 return, 추정 value와 참 value(V^π, V*), transition probability와 policy probability를 구분해서 표기한다.
- terminal state 처리, γ의 범위와 조건(γ = 1 등)을 명시한다.
- 단순화한 가정(deterministic transition, 단일 action, r(s,a) 가정 등)은 `.standalone-only` 해설에 적는다.
- 한 번의 backup 결과를 V*로 표기하지 않는다.
- 강의 슬라이드/전사가 제공되지 않았다면 “강의에서 이렇게 설명했다”고 단정하지 않는다. 설명용 수치임을 밝힌다.
- 강의 수식에 의문점이나 오류가 있으면 조용히 고치지 말고 README의 “교육적 정확성 관련 메모”와 위젯 해설에 적는다.
- 계산 로직을 추가하면 `tests/math.test.mjs`에 초기값·극값·예외 케이스 테스트를 추가한다.

## 7. Standalone / Embed Mode

- Standalone: 기본. 헤더, breadcrumb, 해설, footer 표시.
- Embed: `?embed=true` (`1`, `yes`도 허용). `<html class="is-embed">`가 붙고 `.site-header`, `.site-footer`, `.breadcrumb`, `.standalone-only`가 숨겨지며 여백과 위젯 테두리가 줄어든다.
- `?theme=light|dark`: 테마 강제. Standalone에서는 헤더 버튼으로 자동/라이트/다크를 바꿀 수 있고 localStorage에 저장된다. (Embed에서는 저장값을 쓰지 않음)
- Notion은 iframe 높이를 자동 조절하지 않는다. Embed 화면은 세로로 너무 길어지지 않게 설계한다.

## 8. 신규 위젯 등록

`data/widgets.json`의 `widgets` 배열에 추가한다. 새 lecture면 `lectures` 배열에도 추가한다.

```json
{
  "id": "l08-example",            // 고유, 변경 금지
  "lecture": 8,
  "order": 1,                     // lecture 내 표시 순서
  "title": "Example Widget",
  "description": "한 문장 설명",
  "path": "lectures/lecture-08/example.html",   // 상대 경로
  "concepts": ["policy gradient"],
  "tags": ["REINFORCE"],
  "added": "YYYY-MM-DD",
  "timestamp": "35:30–36:44"   // 선택: 강의 영상 구간 (대시보드 표시·검색)
}
```

대시보드는 이 파일만 읽으므로 `index.html`은 수정하지 않는다. Standalone/Embed URL은 `path`에서 자동으로 만들어지므로 JSON에 저장하지 않는다.

## 9. 테스트 및 검증

```bash
node --test tests/*.test.mjs     # 수치 (CI)
node tests/check-registry.mjs    # 메타데이터·경로 (CI)
node tests/e2e.mjs               # 브라우저 (로컬, Playwright + Chrome)
```

- 새 위젯은 `e2e.mjs`의 `WIDGETS` 배열에 추가하면 공통 검사(콘솔 에러, 375px 가로 스크롤, NaN 표시, embed 숨김, dark 배경)가 자동으로 적용된다. 위젯별 상호작용 검사도 추가한다.
- 스크린샷(`tests/screenshots/`)을 직접 확인한다.
- 실제로 실행·확인하지 못한 항목은 “검증 완료”로 보고하지 않는다.

## 10. GitHub Pages 배포

- `main`에 push → `deploy.yml`이 테스트 후 `index.html`, `.nojekyll`, `assets/`, `data/`, `lectures/`, `templates/`만 `_site`로 모아 배포한다. 새 최상위 폴더를 배포해야 하면 workflow의 `cp` 줄을 수정한다.
- Repository Settings → Pages → Source = **GitHub Actions**.
- GitHub Pages는 `X-Frame-Options`를 보내지 않으므로 Notion iframe 삽입이 가능하다. 배포 후 실제 Notion 페이지에서 한 번 확인한다.

## 11. URL 호환성

Notion 페이지에 이미 삽입된 URL이 깨지면 안 된다.

- 기존 위젯의 파일 경로, 파일명, `?embed=true` 동작, `widgets.json`의 `id`를 바꾸지 않는다.
- 불가피하게 옮겨야 하면 기존 경로에 새 위치로 안내하는 페이지(`<meta http-equiv="refresh">` + 링크)를 남긴다.
- 기존 위젯의 기능을 불필요하게 변경하지 않는다. 변경 시 기본값과 초기 화면을 유지한다.
