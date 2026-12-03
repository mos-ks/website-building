# website-building

제품 랜딩 페이지를 만드는 Claude Code 스킬입니다. 첫 화면은 제품이 무엇을 하는지 한 문장으로 말합니다. 히어로는 방문자가 직접 움직여 볼 수 있는 제품의 실제 출력이며, 가격과 가입 후 일어나는 일은 가입 버튼 옆에 둡니다. `ui-ux-pro-max`, Anthropic의 `frontend-design`, 아무 스킬 없는 Claude와 비교한 블라인드 순위에서, 튜닝하지 않은 브리프에 대해 이 스킬로 만든 페이지가 1위였습니다.

[English](README.md) | [中文](README.zh.md) | [日本語](README.ja.md) | 한국어

![스킬로 만든 페이지: 방문자가 허용 오차를 드래그하면 청구 합계와 모든 송장 항목이 따라 움직입니다](docs/demo.gif)

*벤치마크에서 Claude Code가 이 스킬로 만든 페이지입니다. 수정하지 않았습니다. 더 많은 예시는 [갤러리](https://mos-ks.github.io/website-building/gallery/)에 있습니다.*

## 설치

Claude Code에서 플러그인으로 설치합니다.

```
/plugin marketplace add mos-ks/website-building
/plugin install website-building@website-building
```

Claude Code, Codex, Cursor 등 스킬을 읽는 다른 에이전트에서는 [skills CLI](https://github.com/vercel-labs/skills)로 설치합니다.

```
npx skills add mos-ks/website-building
```

또는 스킬 폴더에 직접 클론합니다.

```
git clone https://github.com/mos-ks/website-building ~/.claude/skills/website-building
```

Windows PowerShell에서 클론 대상은 `$HOME\.claude\skills\website-building`입니다. 한 프로젝트에만 설치하려면 해당 저장소 안의 `.claude/skills/website-building`을 사용합니다. 설치 후에는 새 세션을 시작하세요. 대화가 제품 사이트, 런치 페이지, 사이트의 모션에 관한 내용이면 Claude가 스킬을 로드합니다. `/website-building`으로 직접 호출할 수도 있습니다.

## 효과가 있을까?

![스킬을 쓴 경우와 쓰지 않은 경우](docs/with-and-without.png)

모든 실행은 기본 설정(Claude Opus 5.5)의 새 Claude Code 설치에서 했습니다. 설정 폴더에는 로그인 정보만 있고, CLAUDE.md도 다른 스킬도 MCP 서버도 없으며, 모든 조건에서 같은 프롬프트와 도구를 썼습니다. 과제는 둘입니다. 각각 짧은 브리프와 페이지가 사용해야 할 가상의 데이터 파일로 이루어지며, "질문하며 기다리지 말 것"이라는 지시가 붙습니다.

- **재고 예측:** 소규모 상점을 위한 재주문 예측 앱의 랜딩 페이지입니다. 스킬은 이 과제로 튜닝했습니다.
- **송장 검사기(튜닝 후 작성):** 식당 송장을 납품서와 대조하는 앱의 랜딩 페이지입니다. 스킬을 확정한 뒤에 작성했고, 아래의 재실행 전까지는 스킬을 고치는 데 쓰지 않았습니다.

네 가지 조건을 각각 3회 실행했습니다. 이 스킬, 스킬 없음, Anthropic의 `frontend-design`, `ui-ux-pro-max`입니다.

| | 통과한 검사 | 블라인드 순위, 재고 예측 | 블라인드 순위, 송장 검사기(튜닝 후 작성) | 폰트 CDN 로드 | 휴대폰에서 가로 스크롤 | 스크립트 없이 보이는 텍스트 |
|---|---|---|---|---|---|---|
| **website-building** | **100%** (48/48) | **1.4** (9회 중 6회 1위) | 2.3 (9회 중 3회 1위) | 6회 중 0회 | 6회 중 0회 | 99~100% |
| `ui-ux-pro-max` | 73% (35/48) | 2.0 | **1.6** (9회 중 4회 1위) | 6회 중 1회 | 6회 중 3회 | 55~73% |
| `frontend-design` | 69% (33/48) | 3.3 | 2.3 | 6회 중 6회 | 6회 중 2회 | 55~95% |
| 스킬 없음 | 71% (34/48) | 3.2 | 3.8 | 6회 중 0회 | 6회 중 1회 | 63~73% |

**결과 읽는 법.** 과제마다 8개인 검사는 이 스킬 자체의 규칙에서 나왔습니다(히어로가 제품의 출력일 것, 방문자가 움직일 수 있을 것, 스크립트 없이 동작할 것, 폰트 CDN 없음, 쉬운 말, 지어낸 주장 없음, 가입 후 일어나는 일). 그래서 여기서 점수가 높은 것은 예상된 결과입니다. 더 공정한 시험은 블라인드 순위입니다. 각 실행마다 한 명의 심사자가 네 페이지를 데스크톱과 휴대폰 스크린샷, 그리고 텍스트로 무작위 글자를 붙여 보고, 제품 소유자가 게시할 하나를 고른다는 관점에서 순위를 매겼습니다. 한 번의 판정은 잡음이 크기 때문에 각 실행을 글자를 다시 섞어 3번 심사했습니다. 표에는 4개 중 평균 순위가 나옵니다(1이 최고). 마지막 세 열은 심사가 아니라 브라우저에서 측정한 값입니다.

**다른 조건이 근접한 부분.** 송장 브리프에서는 `ui-ux-pro-max`의 평균 순위가 더 좋았습니다(1.6 대 2.3, 1위는 9회 중 4회 대 3회). 스킬이 없으면 Opus는 제품 출력을 고정된 요약으로 보여 주는 깔끔한 페이지를 씁니다. 거의 모든 실행에서 빠지는 것은 방문자가 움직일 수 있는 히어로와, 스크립트 없이 보이는 텍스트입니다. `frontend-design`의 모든 페이지는 Google Fonts를 로드했고, 이는 모든 방문자의 주소를 Google에 보냅니다.

**비용.** 이 스킬을 쓰면 일반 실행보다 토큰을 5~10배 썼고(과제별 중앙값), 4~12분 대신 10~20분이 걸렸습니다. 인터랙티브 히어로를 만든 뒤 브라우저에서 검증하기 때문입니다.

**재실행, 2026년 12월 3일.** 갤러리 페이지를 디자인 검사한 결과 제목 수준 건너뛰기, 크림색 페이지 배경, 카드 한쪽의 색 띠, 그리고 첫 화면을 크게 넘는 히어로 패널이 발견되었습니다. 스킬에 이 네 가지를 막는 규칙을 넣었고, `kit/check-page.mjs`가 이를 잡아냅니다. 이 스킬 쪽만 다시 실행했고, 다른 조건의 바뀌지 않은 페이지는 새 페이지와 함께 다시 순위를 매겼습니다. 문제가 나온 페이지 중 두 개는 송장 브리프의 것이므로, 이제 엄밀한 홀드아웃은 아닙니다. 첫 화면 규칙의 첫 버전은 조치가 필요한 행을 "외 3개" 뒤에 숨기고 패널의 그룹을 없앤 페이지를 만들었습니다. 이 버전이 꼴찌였기 때문에, 규칙은 행을 촘촘하게 해서 맞추는 방식으로 다시 썼습니다. 또한 실행에서 스킬의 갤러리(같은 브리프로 만든 페이지)는 더 이상 보이지 않습니다. 스킬의 버전끼리 블라인드로 순위를 매기면(5개 중 평균 순위), 재고 예측에서는 비슷했고(현재 버전 2.1, 이전 최고 버전 2.0), 송장 검사기에서는 히어로가 더 길었던 이전 버전이 앞섰습니다(2.0~2.8 대 3.3). 브리프마다 실행 3회와 심사 3회이므로, 0.5위 미만의 차이는 잡음으로 읽으세요.

직접 다시 실행할 수 있습니다. [`evals/`](evals/)에는 두 과제와 브리프, 데이터 파일, 검사가 있습니다. [`evals/bench/`](evals/bench/)에는 러너, 블라인드 채점기, 브라우저 측정, 순위 스크립트가 있습니다. 이들은 `claude -p`를 호출하므로 요금제나 API 키에 과금됩니다. `--fresh`는 위와 같은 깨끗한 설치로 실행합니다. `CLAUDE_CONFIG_DIR=~/.claude-fresh claude`로 한 번 로그인하고, 그 폴더를 `BENCH_CONFIG_DIR`로 넘기세요.

```bash
BENCH_CONFIG_DIR=~/.claude-fresh python evals/bench/run.py . --cases landing-from-brief invoice-check-from-brief --runs 3 --out bench-runs --invoke --fresh --compare ~/.claude/skills/frontend-design   # --compare is optional: other skills as extra sides
python evals/bench/grade.py . bench-runs && python evals/bench/summarize.py bench-runs
node evals/bench/measure.mjs bench-runs/landing-from-brief && node evals/bench/measure.mjs bench-runs/invoice-check-from-brief
python evals/bench/rank.py . bench-runs/landing-from-brief && python evals/bench/rank.py . bench-runs/invoice-check-from-brief
```

## 갤러리

[갤러리](https://mos-ks.github.io/website-building/gallery/)에는 벤치마크에서 이 스킬이 만든 여섯 페이지가 브리프당 세 개씩, 수정 없이 그대로 라이브로 올라 있습니다. 어느 페이지든 히어로를 드래그해 보세요.

| Shelfwise (재고 예측) | Tallymatch (송장 검사기, 튜닝 후 작성) |
|---|---|
| [![Shelfwise, run 2](docs/gallery/shelfwise-2.jpg)](https://mos-ks.github.io/website-building/gallery/shelfwise-2/) | [![Tallymatch, run 2](docs/gallery/tallymatch-2.jpg)](https://mos-ks.github.io/website-building/gallery/tallymatch-2/) |

## 구성

| 경로 | 내용 |
|---|---|
| `SKILL.md` | 작업 순서, 규칙, 리뷰에서 나온 규칙, 결정 표, 헤더, 검증, 런치 점검 |
| `kit/` | 사이트에 복사해 쓰는 부품: `system.md`(사이트 시스템과 브리프 템플릿), `tokens.css`, `motion.css`, `ScrubHero.tsx`, `scrub-model.ts`, `field.ts`, `scene.ts`, `theme.js`, `check-page.mjs`(가로 스크롤, 스크립트 없음, reduced-motion, 흐려진 텍스트, 제목 수준, 첫 화면 히어로, 12px 미만 글자, 크림색 배경, 한쪽 색 띠 검사와 스크린샷), 그리고 카운터(`visits.py`, `geo.py`, `visits.sql`) |
| `references/sign-in.md` | 로그인과 ID 공급자(Keycloak, Microsoft, 2단계 인증, 메일, 업그레이드) |
| `references/performance-3d.md` | 3D나 무거운 모션이 있는 페이지를 부드럽게 유지하는 방법 |
| `references/tracking.md` | 쿠키 없는 카운터, 그 한계와 대안 |
| `references/hosting-azure.md` | Azure 호스팅 옵션, 실측 비용과 함정 |
| `references/security-pass.md` | 사이트를 공개하기 전의 공격 목록 |
| `references/skills.md` | 이 스킬과 함께 쓰는 다른 스킬을 단계별로 정리하고 구하는 곳을 안내 |
| `evals/` | 두 벤치마크 과제, 그 검사, 실행, 채점, 측정, 순위 스크립트 |
| `gallery/` | 벤치마크에서 스킬이 만든 여섯 페이지, 위 갤러리 링크로 제공 |
| `.claude-plugin/` | 플러그인과 마켓플레이스 매니페스트 |

## 함께 쓰면 더 좋은 스킬

`references/skills.md`에 나온 스킬입니다(디자인 방향, 카피, GSAP, 스크롤, 성능, 접근성, SEO). 필수는 아닙니다. 원하는 것을 같은 방식으로 설치하세요.

## 키트 요구 사항

| 부품 | 필요한 것 |
|---|---|
| `motion.css` | Tailwind v4 |
| `ScrubHero.tsx`, `scene.ts` | React 19. `scene.ts`는 `gsap`와 `@gsap/react`도 필요 |
| `field.ts`, `theme.js` | 없음 |
| `visits.py`, `geo.py` | FastAPI, SQLite, 로컬 DB-IP 국가 데이터베이스 |
| `check-page.mjs` | Node 18+와 Chromium이 설치된 Playwright (`npm i -D playwright && npx playwright install chromium`) |

## 라이선스

MIT. [LICENSE](LICENSE)를 참조하세요.
